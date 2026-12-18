import { Router } from 'express';
import { z } from 'zod';
import { PayMethod, PurchaseOrderStatus, PurchaseRequestStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { canApprove, requireApprover } from '../../lib/approvals';
import { nextCode, purchaseOrderCode, purchaseRequestCode, receiptCode, withNextCode } from '../../lib/codes';
import { notify } from '../../lib/notify';
import { id, money, nullableDate, nullableText, positiveMoney, queryEnum, text } from '../../lib/validate';

/** Purchase requests → approval → purchase orders → goods received → supplier payment. */
const r = Router();
const guard = requireModule('procurement');
const qty = z.coerce.number().min(0.01, 'must be more than 0').max(100_000_000);
const n = (v: unknown) => Number(v ?? 0);

// ───── Purchase requests ─────

r.get('/requests', guard, ah(async (req, res) => {
  const status = queryEnum(PurchaseRequestStatus, req.query.status, 'status');
  const rows = await prisma.purchaseRequest.findMany({
    where: { status },
    include: { item: { include: { supplier: { select: { id: true, name: true } } } }, workOrder: { select: { code: true, title: true } }, purchaseOrder: { select: { code: true } } },
    orderBy: { createdAt: 'desc' }, take: 300,
  });
  res.json({ rows, canApprove: await canApprove(req, 'purchaseRequest') });
}));

r.post('/requests', guard, ah(async (req, res) => {
  const d = z.object({ itemId: id, quantity: qty, reason: z.string().max(300).default('') }).parse(req.body);
  const item = await prisma.inventoryItem.findUnique({ where: { id: d.itemId } });
  if (!item) throw new HttpError(400, 'Choose a material');
  const pr = await withNextCode(purchaseRequestCode(), (code) => prisma.purchaseRequest.create({ data: { ...d, code, requestedBy: req.user!.name, isDemo: item.isDemo } }));
  logActivity(req, `raised purchase request ${pr.code}`, 'purchaseRequest', pr.id);
  notify({ module: 'procurement' }, `Purchase request ${pr.code}: ${d.quantity} ${item.unit} ${item.name}`, { link: '/admin/procurement', isDemo: pr.isDemo });
  res.status(201).json(pr);
}));

r.post('/requests/:id/decision', guard, ah(async (req, res) => {
  await requireApprover(req, 'purchaseRequest');
  const { decision } = z.object({ decision: z.enum(['APPROVED', 'REJECTED']) }).parse(req.body);
  const done = await prisma.purchaseRequest.updateMany({ where: { id: req.params.id, status: 'PENDING' }, data: { status: decision, decidedBy: req.user!.name } });
  if (done.count === 0) throw new HttpError(400, 'This request was already decided');
  logActivity(req, `${decision === 'APPROVED' ? 'approved' : 'rejected'} a purchase request`, 'purchaseRequest', req.params.id);
  res.json({ ok: true });
}));

// ───── Purchase orders ─────

const poInclude = {
  supplier: true,
  lines: { include: { item: { select: { name: true, unit: true } } } },
  requests: { select: { code: true } },
  receipts: { orderBy: { createdAt: 'desc' as const } },
  payments: { orderBy: { date: 'desc' as const } },
};
const poTotals = <T extends { lines: { quantity: unknown; unitCost: unknown; received: unknown }[]; paid: unknown }>(po: T) => {
  const total = po.lines.reduce((s, l) => s + n(l.quantity) * n(l.unitCost), 0);
  const receivedValue = po.lines.reduce((s, l) => s + n(l.received) * n(l.unitCost), 0);
  return { ...po, total, receivedValue, balance: Math.max(0, receivedValue - n(po.paid)) };
};

r.get('/orders', guard, ah(async (req, res) => {
  const status = queryEnum(PurchaseOrderStatus, req.query.status, 'status');
  const rows = await prisma.purchaseOrder.findMany({ where: { status }, include: poInclude, orderBy: { createdAt: 'desc' }, take: 300 });
  res.json({ rows: rows.map(poTotals), canApprove: await canApprove(req, 'purchaseOrder') });
}));

/** A purchase order, either from approved purchase requests or typed in. */
r.post('/orders', guard, ah(async (req, res) => {
  const d = z.object({
    supplierId: id,
    expectedDate: nullableDate,
    notes: z.string().max(2000).default(''),
    requestIds: z.array(id).max(50).default([]),
    lines: z.array(z.object({ itemId: id, quantity: qty, unitCost: money })).max(50).default([]),
  }).parse(req.body);
  const po = await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findUnique({ where: { id: d.supplierId } });
    if (!supplier) throw new HttpError(400, 'Choose a supplier');
    const prs = d.requestIds.length ? await tx.purchaseRequest.findMany({ where: { id: { in: d.requestIds } }, include: { item: true } }) : [];
    if (prs.some((p) => p.status !== 'APPROVED')) throw new HttpError(400, 'Only approved purchase requests can go on a purchase order');
    const lines = [...d.lines, ...prs.map((p) => ({ itemId: p.itemId, quantity: n(p.quantity), unitCost: n(p.item.unitCost) }))];
    if (!lines.length) throw new HttpError(400, 'Add at least one line');
    const code = await nextCode(tx, purchaseOrderCode());
    const created = await tx.purchaseOrder.create({
      data: { code, supplierId: d.supplierId, expectedDate: d.expectedDate, notes: d.notes, createdBy: req.user!.name, isDemo: supplier.isDemo || prs.some((p) => p.isDemo), lines: { create: lines } },
    });
    if (prs.length) await tx.purchaseRequest.updateMany({ where: { id: { in: prs.map((p) => p.id) } }, data: { status: 'ORDERED', purchaseOrderId: created.id } });
    return created;
  });
  logActivity(req, `created purchase order ${po.code}`, 'purchaseOrder', po.id);
  if (!(await canApprove(req, 'purchaseOrder'))) notify({ module: 'procurement' }, `Purchase order ${po.code} is waiting for approval`, { link: '/admin/procurement', isDemo: po.isDemo });
  res.status(201).json(po);
}));

r.post('/orders/:id/approve', guard, ah(async (req, res) => {
  await requireApprover(req, 'purchaseOrder');
  const done = await prisma.purchaseOrder.updateMany({ where: { id: req.params.id, status: 'DRAFT' }, data: { status: 'APPROVED', approvedBy: req.user!.name } });
  if (done.count === 0) throw new HttpError(400, 'Only draft purchase orders can be approved');
  logActivity(req, 'approved a purchase order', 'purchaseOrder', req.params.id);
  res.json({ ok: true });
}));

r.post('/orders/:id/send', guard, ah(async (req, res) => {
  const done = await prisma.purchaseOrder.updateMany({ where: { id: req.params.id, status: 'APPROVED' }, data: { status: 'SENT' } });
  if (done.count === 0) throw new HttpError(400, 'Approve the purchase order before sending it to the supplier');
  logActivity(req, 'sent a purchase order to the supplier', 'purchaseOrder', req.params.id);
  res.json({ ok: true });
}));

r.post('/orders/:id/cancel', guard, ah(async (req, res) => {
  const po = await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: req.params.id }, include: { lines: true } });
  if (po.lines.some((l) => n(l.received) > 0)) throw new HttpError(400, 'Goods were already received on this order');
  await prisma.$transaction([
    prisma.purchaseOrder.update({ where: { id: po.id }, data: { status: 'CANCELLED' } }),
    prisma.purchaseRequest.updateMany({ where: { purchaseOrderId: po.id }, data: { status: 'APPROVED', purchaseOrderId: null } }),
  ]);
  logActivity(req, `cancelled purchase order ${po.code}`, 'purchaseOrder', po.id);
  res.json({ ok: true });
}));

/** Goods received: stock goes up, the purchase order is marked partly or fully received, waiting production is told. */
r.post('/orders/:id/receive', guard, ah(async (req, res) => {
  const d = z.object({ lines: z.array(z.object({ lineId: id, quantity: z.coerce.number().min(0).max(100_000_000) })).min(1), note: z.string().max(300).default('') }).parse(req.body);
  const result = await prisma.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findUniqueOrThrow({ where: { id: req.params.id }, include: { lines: { include: { item: true } }, requests: true } });
    if (!['SENT', 'APPROVED', 'PARTIAL'].includes(po.status)) throw new HttpError(400, po.status === 'DRAFT' ? 'Approve the purchase order first' : `This purchase order is ${po.status.toLowerCase()}`);
    const code = await nextCode(tx, receiptCode());
    const received: { itemId: string; name: string; quantity: number; unit: string }[] = [];
    for (const l of d.lines.filter((x) => x.quantity > 0)) {
      const line = po.lines.find((x) => x.id === l.lineId);
      if (!line) throw new HttpError(400, 'A line is not on this purchase order');
      const left = n(line.quantity) - n(line.received);
      if (l.quantity > left + 0.001) throw new HttpError(400, `Only ${left} ${line.item.unit} of ${line.item.name} are still expected`);
      await tx.purchaseOrderLine.update({ where: { id: line.id }, data: { received: { increment: l.quantity } } });
      await tx.inventoryItem.update({ where: { id: line.itemId }, data: { quantity: { increment: l.quantity }, unitCost: line.unitCost } });
      await tx.stockMovement.create({ data: { itemId: line.itemId, direction: 'IN', kind: 'RECEIPT', quantity: l.quantity, reference: `${code} · ${po.code}`, isDemo: po.isDemo } });
      received.push({ itemId: line.itemId, name: line.item.name, quantity: l.quantity, unit: line.item.unit });
    }
    if (!received.length) throw new HttpError(400, 'Enter the quantities received');
    await tx.goodsReceipt.create({ data: { code, poId: po.id, lines: received, receivedBy: req.user!.name, note: d.note } });
    const after = await tx.purchaseOrderLine.findMany({ where: { poId: po.id } });
    const full = after.every((l) => n(l.received) + 0.001 >= n(l.quantity));
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: full ? 'RECEIVED' : 'PARTIAL' } });
    // Production orders that were waiting for this material can now be reserved again.
    const waiting = await tx.workOrder.findMany({ where: { materialStatus: 'SHORTAGE', purchaseRequests: { some: { purchaseOrderId: po.id } } }, select: { id: true, code: true } });
    return { code, full, po, waiting };
  });
  logActivity(req, `received goods ${result.code} on ${result.po.code}`, 'purchaseOrder', result.po.id);
  for (const w of result.waiting) notify({ module: 'production' }, `Materials for ${w.code} have arrived: reserve them now`, { link: `/admin/manufacturing?open=${w.id}`, isDemo: result.po.isDemo });
  notify({ module: 'finance' }, `Goods received on ${result.po.code}: supplier invoice to pay`, { link: '/admin/procurement', isDemo: result.po.isDemo });
  res.status(201).json({ code: result.code, full: result.full });
}));

/** A payment to the supplier: it appears in Finance as an expense (accounts payable goes down). */
r.post('/orders/:id/pay', guard, ah(async (req, res) => {
  await requireApprover(req, 'payment');
  const d = z.object({ amount: positiveMoney, method: z.nativeEnum(PayMethod), invoiceNo: nullableText(60) }).parse(req.body);
  const po = await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: req.params.id }, include: { lines: true, supplier: true } });
  const owed = po.lines.reduce((s, l) => s + n(l.received) * n(l.unitCost), 0) - n(po.paid);
  if (d.amount > owed + 0.001) throw new HttpError(400, `Only ETB ${Math.max(0, owed).toLocaleString('en-US')} is owed for the goods received`);
  await prisma.$transaction(async (tx) => {
    const done = await tx.purchaseOrder.updateMany({ where: { id: po.id, paid: po.paid }, data: { paid: { increment: d.amount }, invoiceNo: d.invoiceNo ?? po.invoiceNo } });
    if (done.count === 0) throw new HttpError(409, 'Someone just recorded a payment on this order. Try again.');
    await tx.transaction.create({ data: { kind: 'EXPENSE', source: 'PROCUREMENT', category: 'Materials', amount: d.amount, method: d.method, purchaseOrderId: po.id, isDemo: po.isDemo, description: `Supplier payment · ${po.code} · ${po.supplier.name}${d.invoiceNo ? ` · invoice ${d.invoiceNo}` : ''}` } });
  });
  logActivity(req, `paid ETB ${d.amount} on ${po.code}`, 'purchaseOrder', po.id);
  res.json({ ok: true });
}));

export default r;
