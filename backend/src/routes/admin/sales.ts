import { Router } from 'express';
import { z } from 'zod';
import { QuoteStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { canApprove, requireApprover } from '../../lib/approvals';
import { quotationCode, withNextCode } from '../../lib/codes';
import { notify } from '../../lib/notify';
import { approveQuotation, orderCosting, quoteTotals } from '../../lib/workflow';
import { id, int, money, nullableDate, nullableId, queryEnum, text } from '../../lib/validate';

/** Quotations: prepared by sales, approved by a manager, sent to the customer, approved by the customer → sales order. */
const r = Router();
const guard = requireModule('orders');

const lineSchema = z.object({
  productId: nullableId,
  description: text(2, 200),
  quantity: int(1, 10_000_000),
  unitPrice: money,
});

const quoteSchema = z.object({
  customerId: id,
  requestId: nullableId,
  title: text(2, 160),
  validUntil: nullableDate,
  taxRate: z.coerce.number().min(0).max(50).default(15),
  discount: money.default(0),
  leadDays: int(1, 365).default(30),
  notes: z.string().max(3000).default(''),
  terms: z.string().max(3000).default('50% deposit on approval, balance before dispatch. Prices in Ethiopian birr, VAT included as shown.'),
  lines: z.array(lineSchema).min(1, 'Add at least one line').max(50),
});

const include = { customer: true, lines: { include: { product: { select: { name: true, imageUrl: true } } } }, request: { select: { code: true, name: true } }, order: { select: { code: true, stage: true } } };
const shape = <T extends Parameters<typeof quoteTotals>[0]>(q: T) => ({ ...q, ...quoteTotals(q) });

r.get('/', guard, ah(async (req, res) => {
  const status = queryEnum(QuoteStatus, req.query.status, 'status');
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  // Quotations past their date are shown as expired.
  await prisma.quotation.updateMany({ where: { status: 'SENT', validUntil: { lt: new Date(Date.now() - 86400000) } }, data: { status: 'EXPIRED' } });
  const rows = await prisma.quotation.findMany({
    where: { status, ...(q ? { OR: [{ code: { contains: q, mode: 'insensitive' } }, { title: { contains: q, mode: 'insensitive' } }, { customer: { name: { contains: q, mode: 'insensitive' } } }] } : {}) },
    include, orderBy: { createdAt: 'desc' }, take: 300,
  });
  res.json({ rows: rows.map(shape), canApprove: await canApprove(req, 'quotation') });
}));

r.get('/:id', guard, ah(async (req, res) => {
  res.json(shape(await prisma.quotation.findUniqueOrThrow({ where: { id: req.params.id }, include })));
}));

r.post('/', guard, ah(async (req, res) => {
  const { lines, ...data } = quoteSchema.parse(req.body);
  const customer = await prisma.customer.findUnique({ where: { id: data.customerId } });
  if (!customer) throw new HttpError(400, 'Choose a customer');
  const request = data.requestId ? await prisma.request.findUnique({ where: { id: data.requestId } }) : null;
  const q = await withNextCode(quotationCode(), (code) => prisma.quotation.create({
    data: {
      ...data, code, preparedBy: req.user!.name, isDemo: customer.isDemo || !!request?.isDemo,
      validUntil: data.validUntil ?? new Date(Date.now() + 30 * 86400000),
      lines: { create: lines },
    },
    include,
  }));
  if (request && request.status === 'NEW') await prisma.request.update({ where: { id: request.id }, data: { status: 'CONTACTED' } });
  logActivity(req, `prepared quotation ${q.code}`, 'quotation', q.id);
  if (!(await canApprove(req, 'quotation'))) notify({ module: 'orders' }, `Quotation ${q.code} is waiting for approval`, { link: `/admin/quotations&open=${q.id}`, isDemo: q.isDemo });
  res.status(201).json(shape(q));
}));

r.patch('/:id', guard, ah(async (req, res) => {
  const before = await prisma.quotation.findUniqueOrThrow({ where: { id: req.params.id } });
  if (before.status !== 'DRAFT') throw new HttpError(400, 'Only draft quotations can be changed. Make a new one instead.');
  const { lines, ...data } = quoteSchema.partial().parse(req.body);
  const q = await prisma.$transaction(async (tx) => {
    if (lines) {
      await tx.quotationLine.deleteMany({ where: { quotationId: before.id } });
      await tx.quotationLine.createMany({ data: lines.map((l) => ({ ...l, quotationId: before.id })) });
    }
    return tx.quotation.update({ where: { id: before.id }, data, include });
  });
  logActivity(req, `updated quotation ${q.code}`, 'quotation', q.id);
  res.json(shape(q));
}));

/** A manager approves the draft and it is sent: the customer can see it in the portal and on its link. */
r.post('/:id/send', guard, ah(async (req, res) => {
  await requireApprover(req, 'quotation');
  const before = await prisma.quotation.findUniqueOrThrow({ where: { id: req.params.id }, include });
  if (before.status !== 'DRAFT') throw new HttpError(400, 'This quotation was already sent');
  const q = await prisma.quotation.update({ where: { id: before.id }, data: { status: 'SENT', sentAt: new Date() }, include });
  logActivity(req, `approved and sent quotation ${q.code}`, 'quotation', q.id);
  notify({ customerId: q.customerId }, `Quotation ${q.code} is ready for you`, { body: `${q.title} · ETB ${quoteTotals(q).total.toLocaleString('en-US')}`, link: `/quote/${q.token}`, isDemo: q.isDemo });
  res.json(shape(q));
}));

/** Staff record the customer's answer (e.g. approved by phone or letter). */
r.post('/:id/decision', guard, ah(async (req, res) => {
  const { decision, by } = z.object({ decision: z.enum(['APPROVED', 'REJECTED']), by: text(2, 120) }).parse(req.body);
  const q = await prisma.quotation.findUniqueOrThrow({ where: { id: req.params.id } });
  if (decision === 'REJECTED') {
    if (q.status !== 'SENT') throw new HttpError(400, 'Only sent quotations can be declined');
    await prisma.quotation.update({ where: { id: q.id }, data: { status: 'REJECTED', decidedAt: new Date(), decidedBy: by } });
    logActivity(req, `recorded that ${by} declined ${q.code}`, 'quotation', q.id);
    return res.json({ ok: true });
  }
  const order = await prisma.$transaction((tx) => approveQuotation(tx, q.id, `${by} (recorded by ${req.user!.name})`));
  logActivity(req, `recorded approval of ${q.code}: order ${order.code}`, 'order', order.id);
  res.status(201).json(order);
}));

/** A draft copy of a quotation (for a revised offer). */
r.post('/:id/revise', guard, ah(async (req, res) => {
  const src = await prisma.quotation.findUniqueOrThrow({ where: { id: req.params.id }, include: { lines: true } });
  const q = await withNextCode(quotationCode(), (code) => prisma.quotation.create({
    data: {
      code, customerId: src.customerId, requestId: src.requestId, title: src.title, taxRate: src.taxRate, discount: src.discount, leadDays: src.leadDays,
      notes: src.notes ? `${src.notes}\nRevision of ${src.code}` : `Revision of ${src.code}`, terms: src.terms, preparedBy: req.user!.name, isDemo: src.isDemo,
      validUntil: new Date(Date.now() + 30 * 86400000),
      lines: { create: src.lines.map(({ productId, description, quantity, unitPrice }) => ({ productId, description, quantity, unitPrice })) },
    },
    include,
  }));
  logActivity(req, `revised ${src.code} as ${q.code}`, 'quotation', q.id);
  res.status(201).json(shape(q));
}));

r.delete('/:id', guard, ah(async (req, res) => {
  const q = await prisma.quotation.findUniqueOrThrow({ where: { id: req.params.id } });
  if (q.status !== 'DRAFT') throw new HttpError(400, 'Sent quotations are kept for the record');
  await prisma.quotation.delete({ where: { id: q.id } });
  logActivity(req, `deleted draft quotation ${q.code}`, 'quotation', q.id);
  res.status(204).end();
}));

export default r;

/** The full story of one order: lines, production, inspections, shipments, invoices, payments and costing. */
export const orderDetail = Router();
orderDetail.get('/:id/full', guard, ah(async (req, res) => {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: req.params.id },
    include: {
      customer: true, lines: { include: { product: { select: { name: true, imageUrl: true } } } },
      events: { orderBy: { createdAt: 'asc' } }, payments: { orderBy: { date: 'desc' } },
      quotation: { select: { id: true, code: true, status: true } }, request: { select: { code: true, details: true, attachmentUrl: true, attachments: true } },
      workOrders: { include: { stages: true, line: { select: { name: true } }, inspections: { orderBy: { createdAt: 'desc' } } } },
      shipments: { orderBy: { createdAt: 'desc' } }, invoices: { orderBy: { createdAt: 'desc' } },
    },
  });
  const costing = await prisma.$transaction((tx) => orderCosting(tx, order.id));
  res.json({ ...order, costing });
}));
