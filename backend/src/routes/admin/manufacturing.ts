import { Router } from 'express';
import { z } from 'zod';
import { ProdStage } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { requireApprover } from '../../lib/approvals';
import { nextCode, purchaseRequestCode } from '../../lib/codes';
import { notify } from '../../lib/notify';
import {
  createProductionOrder, issueMaterials, materialPlan, productionProgress, recordStage, registerFinishedGoods, releaseMaterials, reserveMaterials,
} from '../../lib/workflow';
import { id, int, nullableDate, nullableId, nullableText, text } from '../../lib/validate';

/** Production orders: planning, materials, stage-by-stage progress and finished goods. */
const r = Router();
const guard = requireModule('production');

const listInclude = {
  stages: true,
  line: { select: { name: true } },
  product: { select: { name: true, imageUrl: true, sku: true } },
  order: { select: { id: true, code: true, title: true, customer: { select: { name: true } } } },
} as const;

function shape<T extends Parameters<typeof productionProgress>[0] & { dueDate: Date | null; status: string }>(w: T) {
  const late = !!w.dueDate && w.dueDate.getTime() < Date.now() && w.status !== 'DONE';
  return { ...w, progress: productionProgress(w), late };
}

r.get('/', guard, ah(async (req, res) => {
  const open = req.query.status !== 'all';
  const rows = await prisma.workOrder.findMany({
    where: { code: { not: null }, ...(open ? { status: { not: 'DONE' } } : {}) },
    include: listInclude,
    orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    take: 300,
  });
  res.json(rows.map(shape));
}));

r.get('/:id', guard, ah(async (req, res) => {
  const wo = await prisma.workOrder.findUniqueOrThrow({
    where: { id: req.params.id },
    include: {
      ...listInclude,
      entries: { orderBy: { createdAt: 'desc' }, take: 100 },
      inspections: { orderBy: { createdAt: 'desc' } },
      reservations: { include: { item: { select: { name: true, unit: true } } } },
      purchaseRequests: { select: { id: true, code: true, status: true, quantity: true, item: { select: { name: true, unit: true } } } },
    },
  });
  const plan = await prisma.$transaction((tx) => materialPlan(tx, wo.id));
  res.json({ ...shape(wo), plan });
}));

const createSchema = z.object({
  orderId: nullableId,
  productId: nullableId,
  lineId: id,
  title: text(2, 160),
  target: int(1, 1_000_000),
  color: nullableText(60),
  sizes: z.record(z.string().max(10), z.coerce.number().int().min(0)).nullable().optional(),
  supervisor: nullableText(120),
  plannedStart: nullableDate,
  dueDate: nullableDate,
});

r.post('/', guard, ah(async (req, res) => {
  if (req.user!.role === 'PRODUCTION_SUPERVISOR' || req.user!.role === 'QUALITY_CONTROLLER') throw new HttpError(403, 'Production orders are planned by the production manager');
  const data = createSchema.parse(req.body);
  const wo = await prisma.$transaction((tx) => createProductionOrder(tx, data, req.user!.name));
  logActivity(req, `planned production order ${wo.code}`, 'workOrder', wo.id);
  res.status(201).json(wo);
}));

r.patch('/:id', guard, ah(async (req, res) => {
  const data = createSchema.pick({ lineId: true, supervisor: true, plannedStart: true, dueDate: true, color: true }).partial().parse(req.body);
  const wo = await prisma.workOrder.update({ where: { id: req.params.id }, data });
  logActivity(req, `updated production order ${wo.code}`, 'workOrder', wo.id);
  res.json(wo);
}));

/** Reserves the bill of materials. If anything is short, the shortage list comes back (nothing is reserved). */
r.post('/:id/reserve', guard, ah(async (req, res) => {
  const result = await prisma.$transaction((tx) => reserveMaterials(tx, req.params.id, req.user!.name));
  const wo = await prisma.workOrder.findUniqueOrThrow({ where: { id: req.params.id } });
  if (!result.ok) {
    notify({ module: 'inventory' }, `Material shortage for ${wo.code}`, { body: result.short.map((s) => `${s.name}: ${s.shortage} ${s.unit} short`).join(' · '), link: `/admin/manufacturing?open=${wo.id}`, isDemo: wo.isDemo });
    logActivity(req, `found a material shortage for ${wo.code}`, 'workOrder', wo.id);
  } else logActivity(req, `reserved materials for ${wo.code}`, 'workOrder', wo.id);
  res.json(result);
}));

/** Raises purchase requests for every short material (procurement then orders them). */
r.post('/:id/request-materials', guard, ah(async (req, res) => {
  const wo = await prisma.workOrder.findUniqueOrThrow({ where: { id: req.params.id }, include: { purchaseRequests: { where: { status: { in: ['PENDING', 'APPROVED', 'ORDERED'] } } } } });
  const plan = await prisma.$transaction((tx) => materialPlan(tx, wo.id));
  const short = plan.filter((p) => p.shortage > 0 && !wo.purchaseRequests.some((r) => r.itemId === p.itemId));
  if (!short.length) throw new HttpError(400, 'Nothing is short, or purchase requests already exist for the shortages');
  const created = await prisma.$transaction(async (tx) => {
    const out = [];
    for (const s of short) {
      const code = await nextCode(tx, purchaseRequestCode());
      out.push(await tx.purchaseRequest.create({ data: { code, itemId: s.itemId, quantity: s.shortage, workOrderId: wo.id, reason: `Shortage for production order ${wo.code}`, requestedBy: req.user!.name, isDemo: wo.isDemo } }));
    }
    await tx.workOrder.update({ where: { id: wo.id }, data: { materialStatus: 'SHORTAGE' } });
    return out;
  });
  notify({ module: 'procurement' }, `${created.length} purchase request${created.length > 1 ? 's' : ''} for ${wo.code}`, { link: '/admin/procurement', isDemo: wo.isDemo });
  logActivity(req, `requested ${created.length} materials for ${wo.code}`, 'workOrder', wo.id);
  res.status(201).json(created);
}));

r.post('/:id/issue', guard, ah(async (req, res) => {
  await prisma.$transaction((tx) => issueMaterials(tx, req.params.id, req.user!.name));
  logActivity(req, 'issued materials to cutting', 'workOrder', req.params.id);
  res.json({ ok: true });
}));

/** Daily progress at a stage. Supervisors can record only the orders assigned to them. */
r.post('/:id/stage', guard, ah(async (req, res) => {
  const d = z.object({ stage: z.nativeEnum(ProdStage), quantity: int(1, 1_000_000), rejected: int(0, 1_000_000).default(0), note: z.string().max(300).default('') }).parse(req.body);
  if (req.user!.role === 'PRODUCTION_SUPERVISOR') {
    const wo = await prisma.workOrder.findUniqueOrThrow({ where: { id: req.params.id } });
    if (wo.supervisor && wo.supervisor !== req.user!.name) throw new HttpError(403, `This order is assigned to ${wo.supervisor}`);
  }
  await prisma.$transaction((tx) => recordStage(tx, req.params.id, d.stage, d.quantity, d.rejected, d.note, req.user!.name));
  logActivity(req, `recorded ${d.quantity} pcs at ${d.stage.toLowerCase()}${d.rejected ? ` (${d.rejected} rejected)` : ''}`, 'workOrder', req.params.id);
  res.status(201).json({ ok: true });
}));

/** Production completion: packed, inspected pieces enter the finished-goods warehouse (needs approval rights). */
r.post('/:id/register', guard, ah(async (req, res) => {
  await requireApprover(req, 'productionCompletion');
  const { quantity } = z.object({ quantity: int(1, 1_000_000) }).parse(req.body);
  await prisma.$transaction((tx) => registerFinishedGoods(tx, req.params.id, quantity, req.user!.name));
  logActivity(req, `registered ${quantity} finished pieces`, 'workOrder', req.params.id);
  res.json({ ok: true });
}));

/** Stops a production order that has not started cutting; its reserved materials go back to stock. */
r.post('/:id/cancel', guard, ah(async (req, res) => {
  const wo = await prisma.workOrder.findUniqueOrThrow({ where: { id: req.params.id } });
  if (wo.materialStatus === 'ISSUED') throw new HttpError(400, 'Materials were already issued to cutting; finish or close the order instead');
  await prisma.$transaction(async (tx) => {
    await releaseMaterials(tx, wo.id);
    await tx.workOrder.update({ where: { id: wo.id }, data: { status: 'DONE', materialStatus: 'NOT_PLANNED' } });
    if (wo.orderId) await tx.orderEvent.create({ data: { orderId: wo.orderId, text: `Production order ${wo.code} cancelled by ${req.user!.name}` } });
  });
  logActivity(req, `cancelled production order ${wo.code}`, 'workOrder', wo.id);
  res.json({ ok: true });
}));

/** Confirmed sales orders that have no production order yet (the production manager's inbox). */
r.get('/queue/orders', guard, ah(async (_req, res) => {
  res.json(await prisma.order.findMany({
    where: { stage: { in: ['CONFIRMED', 'IN_PRODUCTION'] }, workOrders: { none: {} } },
    include: { customer: { select: { name: true } }, lines: { include: { product: { select: { id: true, name: true } } } } },
    orderBy: { dueDate: 'asc' },
  }));
}));

export default r;
