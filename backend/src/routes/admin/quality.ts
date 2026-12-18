import { Router } from 'express';
import { z } from 'zod';
import { QcStage, ReworkStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { requireApprover } from '../../lib/approvals';
import { inspectionCode, nextCode } from '../../lib/codes';
import { notify } from '../../lib/notify';
import { recordInspection } from '../../lib/workflow';
import { id, int, nullableText, queryEnum } from '../../lib/validate';

/** Inspections at each stage. Only pieces accepted at the final inspection go on to packing and the warehouse. */
const r = Router();
const guard = requireModule('quality');

r.get('/', guard, ah(async (req, res) => {
  const stage = queryEnum(QcStage, req.query.stage, 'stage');
  const rework = queryEnum(ReworkStatus, req.query.rework, 'rework');
  const rows = await prisma.inspection.findMany({
    where: { stage, rework },
    include: { workOrder: { select: { id: true, code: true, title: true, order: { select: { code: true } } } } },
    orderBy: { createdAt: 'desc' }, take: 300,
  });
  const all = await prisma.inspection.findMany({ select: { stage: true, inspected: true, rejected: true, defectType: true } });
  const inspected = all.reduce((s, i) => s + i.inspected, 0);
  const rejected = all.reduce((s, i) => s + i.rejected, 0);
  const defects: Record<string, number> = {};
  for (const i of all) if (i.defectType && i.rejected) defects[i.defectType] = (defects[i.defectType] ?? 0) + i.rejected;
  const byStage = Object.values(QcStage).map((s) => {
    const rows = all.filter((i) => i.stage === s);
    const ins = rows.reduce((a, i) => a + i.inspected, 0);
    return { stage: s, inspected: ins, rejected: rows.reduce((a, i) => a + i.rejected, 0), rate: ins ? Math.round((rows.reduce((a, i) => a + i.rejected, 0) / ins) * 1000) / 10 : 0 };
  });
  res.json({
    rows,
    summary: { inspected, rejected, rate: inspected ? Math.round((rejected / inspected) * 1000) / 10 : 0, pendingRework: await prisma.inspection.count({ where: { rework: 'PENDING' } }) },
    defects: Object.entries(defects).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
    byStage,
    // Production orders with pieces waiting for an inspection.
    waiting: await prisma.workOrder.findMany({ where: { code: { not: null }, status: { not: 'DONE' }, materialStatus: 'ISSUED' }, select: { id: true, code: true, title: true, target: true, accepted: true, stage: true, stages: true }, orderBy: { dueDate: 'asc' } }),
  });
}));

r.post('/', guard, ah(async (req, res) => {
  const d = z.object({
    workOrderId: id,
    stage: z.nativeEnum(QcStage),
    inspected: int(1, 1_000_000),
    accepted: int(0, 1_000_000),
    rejected: int(0, 1_000_000).default(0),
    defectType: nullableText(80),
    notes: z.string().max(1000).default(''),
    correctiveAction: z.string().max(1000).default(''),
  }).parse(req.body);
  if (d.rejected && !d.defectType) throw new HttpError(400, 'Defect type: say what was wrong with the rejected pieces');
  if (d.stage === 'FINAL') await requireApprover(req, 'qualityRelease');
  const row = await prisma.$transaction(async (tx) => {
    const wo = await recordInspection(tx, d.workOrderId, d);
    const code = await nextCode(tx, inspectionCode());
    const created = await tx.inspection.create({ data: { ...d, code, inspector: req.user!.name, rework: d.rejected ? 'PENDING' : 'NONE', isDemo: wo.isDemo } });
    if (wo.orderId) await tx.orderEvent.create({ data: { orderId: wo.orderId, text: `${d.stage === 'FINAL' ? 'Final' : d.stage.charAt(0) + d.stage.slice(1).toLowerCase()} inspection ${code}: ${d.accepted} accepted, ${d.rejected} rejected` } });
    return { created, wo };
  });
  logActivity(req, `recorded inspection ${row.created.code}`, 'inspection', row.created.id);
  if (d.rejected) notify({ module: 'production' }, `${d.rejected} pieces of ${row.wo.code} need rework (${d.defectType})`, { link: '/admin/quality', isDemo: row.wo.isDemo });
  res.status(201).json(row.created);
}));

r.patch('/:id', guard, ah(async (req, res) => {
  const d = z.object({ rework: z.nativeEnum(ReworkStatus).optional(), correctiveAction: z.string().max(1000).optional(), notes: z.string().max(1000).optional() }).parse(req.body);
  const row = await prisma.inspection.update({ where: { id: req.params.id }, data: d });
  logActivity(req, `updated inspection ${row.code}`, 'inspection', row.id);
  res.json(row);
}));

export default r;
