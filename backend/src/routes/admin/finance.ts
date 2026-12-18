import { Router } from 'express';
import { z } from 'zod';
import { PayMethod, TxKind } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { id, int, optionalDate, positiveMoney, text } from '../../lib/validate';
import { logActivity } from '../../lib/activity';
import { createInvoice, orderCosting } from '../../lib/workflow';
import { requireModule } from '../../lib/auth';
import { crud } from '../../lib/crud';
import { etPeriod, etPeriodLabel, etPeriodRange } from '../../lib/ethiopian';

const r = Router();
const guard = requireModule('finance');

r.get('/summary', guard, ah(async (req, res) => {
  const months = Math.min(12, Math.max(1, Number(req.query.months) || 6));
  // Walk back through Ethiopian months from the current one (the short month Pagume is left out of the chart).
  const periods: string[] = [];
  let [y, m] = etPeriod().split('-').map(Number);
  if (m === 13) m = 12;
  for (let i = 0; i < months; i++) {
    periods.unshift(`${y}-${String(m).padStart(2, '0')}`);
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
  }
  const series = await Promise.all(periods.map(async (p) => {
    const { start, end } = etPeriodRange(p);
    const sums = await prisma.transaction.groupBy({ by: ['kind'], where: { date: { gte: start, lt: end } }, _sum: { amount: true } });
    const get = (k: TxKind) => Number(sums.find((s) => s.kind === k)?._sum.amount ?? 0);
    return { period: p, label: etPeriodLabel(p), income: get('INCOME'), expense: get('EXPENSE') };
  }));
  const { start, end } = etPeriodRange(etPeriod());
  const byCategory = await prisma.transaction.groupBy({ by: ['category'], where: { kind: 'EXPENSE', date: { gte: start, lt: end } }, _sum: { amount: true } });
  const byMethod = await prisma.transaction.groupBy({ by: ['method'], where: { kind: 'INCOME', date: { gte: start, lt: end } }, _sum: { amount: true } });

  const openOrders = await prisma.order.findMany({ where: { stage: { notIn: ['CANCELLED'] } }, include: { payments: true } });
  const owed = openOrders.reduce((s, o) => {
    const paid = o.payments.filter((p) => p.kind === 'INCOME').reduce((a, p) => a + Number(p.amount), 0);
    return s + Math.max(0, Number(o.total) - paid);
  }, 0);

  res.json({
    series,
    current: series[series.length - 1],
    expensesByCategory: byCategory.map((c) => ({ category: c.category, amount: Number(c._sum.amount ?? 0) })).sort((a, b) => b.amount - a.amount),
    incomeByMethod: byMethod.map((c) => ({ method: c.method, amount: Number(c._sum.amount ?? 0) })),
    owed,
  });
}));

const SOURCE_SCREEN = { ORDER: 'Orders', TRAINING: 'Training center', PAYROLL: 'Payroll', PROCUREMENT: 'Procurement' } as const;

/** Entries made by another screen (order payments, training fees, payroll) can't be edited or deleted here. */
r.use('/transactions/:id', guard, ah(async (req, _res, next) => {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return next();
  const tx = await prisma.transaction.findUniqueOrThrow({ where: { id: req.params.id }, select: { source: true } });
  if (tx.source !== 'MANUAL') throw new HttpError(400, `This entry was recorded in ${SOURCE_SCREEN[tx.source]}. Change it there.`);
  next();
}));

r.use('/transactions', crud({
  model: 'transaction', module: 'finance', orderBy: { date: 'desc' }, filters: ['kind', 'method', 'source'], search: ['description', 'category'],
  schema: z.object({
    kind: z.nativeEnum(TxKind),
    category: text(2, 80),
    amount: positiveMoney,
    method: z.nativeEnum(PayMethod).default('CASH'),
    description: z.string().max(300).default(''),
    date: optionalDate,
  }),
}));

// ───── Invoices, receivables and payables ─────

const n = (v: unknown) => Number(v ?? 0);

r.get('/invoices', guard, ah(async (_req, res) => {
  const rows = await prisma.invoice.findMany({ include: { order: { select: { id: true, code: true, title: true, total: true } }, customer: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 300 });
  // Payments are recorded on the order; they cover its invoices oldest first (as settleInvoices does).
  const sums = await prisma.transaction.groupBy({ by: ['orderId'], where: { kind: 'INCOME', orderId: { in: [...new Set(rows.map((i) => i.orderId))] } }, _sum: { amount: true } });
  const left = new Map(sums.map((s) => [s.orderId, n(s._sum.amount)]));
  const paid = new Map<string, number>();
  for (const i of [...rows].sort((a, b) => +a.createdAt - +b.createdAt)) {
    if (i.status === 'VOID') { paid.set(i.id, 0); continue; }
    const avail = left.get(i.orderId) ?? 0;
    const p = Math.min(avail, n(i.total));
    paid.set(i.id, Math.round(p * 100) / 100);
    left.set(i.orderId, avail - p);
  }
  res.json(rows.map((i) => ({ ...i, paid: paid.get(i.id) ?? 0, overdue: i.status === 'ISSUED' && !!i.dueDate && i.dueDate.getTime() < Date.now() })));
}));

r.post('/invoices', guard, ah(async (req, res) => {
  const d = z.object({ orderId: id, amount: z.preprocess((v) => (v === '' || v === null ? undefined : v), positiveMoney.optional()), dueDays: int(0, 365).default(14), notes: z.string().max(500).default('') }).parse(req.body);
  const inv = await prisma.$transaction((tx) => createInvoice(tx, d.orderId, d.amount, d.dueDays, d.notes));
  logActivity(req, `issued invoice ${inv.code}`, 'invoice', inv.id);
  res.status(201).json(inv);
}));

r.post('/invoices/:id/void', guard, ah(async (req, res) => {
  const inv = await prisma.invoice.findUniqueOrThrow({ where: { id: req.params.id } });
  if (inv.status === 'PAID') throw new HttpError(400, 'Paid invoices can’t be voided');
  await prisma.invoice.update({ where: { id: inv.id }, data: { status: 'VOID' } });
  logActivity(req, `voided invoice ${inv.code}`, 'invoice', inv.id);
  res.json({ ok: true });
}));

/** Money customers owe (accounts receivable), by order, with ageing. */
r.get('/receivable', guard, ah(async (_req, res) => {
  const orders = await prisma.order.findMany({ where: { stage: { not: 'CANCELLED' } }, include: { customer: { select: { name: true } }, payments: true, invoices: { where: { status: { not: 'VOID' } } } }, orderBy: { createdAt: 'desc' } });
  const rows = orders.map((o) => {
    const paid = o.payments.filter((p) => p.kind === 'INCOME').reduce((s, p) => s + n(p.amount), 0);
    const invoiced = o.invoices.reduce((s, i) => s + n(i.total), 0);
    const oldest = o.invoices.filter((i) => i.status === 'ISSUED').sort((a, b) => +a.createdAt - +b.createdAt)[0];
    return { id: o.id, code: o.code, title: o.title, stage: o.stage, customer: o.customer?.name ?? '', total: n(o.total), invoiced, paid, balance: Math.max(0, n(o.total) - paid), days: oldest ? Math.floor((Date.now() - +oldest.createdAt) / 86400000) : 0, isDemo: o.isDemo };
  }).filter((o) => o.balance > 0.009);
  res.json({ rows, total: rows.reduce((s, r) => s + r.balance, 0) });
}));

/** Money owed to suppliers for goods received (accounts payable). */
r.get('/payable', guard, ah(async (_req, res) => {
  const pos = await prisma.purchaseOrder.findMany({ where: { status: { in: ['PARTIAL', 'RECEIVED'] } }, include: { supplier: { select: { name: true } }, lines: true }, orderBy: { createdAt: 'desc' } });
  const rows = pos.map((p) => {
    const received = p.lines.reduce((s, l) => s + n(l.received) * n(l.unitCost), 0);
    return { id: p.id, code: p.code, supplier: p.supplier.name, received, paid: n(p.paid), balance: Math.max(0, received - n(p.paid)), invoiceNo: p.invoiceNo, isDemo: p.isDemo };
  }).filter((p) => p.balance > 0.009);
  res.json({ rows, total: rows.reduce((s, r) => s + r.balance, 0) });
}));

/** Revenue, cost and margin per order (production costing). */
r.get('/costing', guard, ah(async (_req, res) => {
  const orders = await prisma.order.findMany({ where: { stage: { not: 'CANCELLED' }, workOrders: { some: {} } }, select: { id: true, code: true, title: true, stage: true, customer: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 50 });
  const rows = [];
  for (const o of orders) rows.push({ ...o, ...(await prisma.$transaction((tx) => orderCosting(tx, o.id))) });
  res.json(rows);
}));

export default r;
