import { Router } from 'express';
import { z } from 'zod';
import { AssetStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { crud } from '../../lib/crud';
import { logActivity } from '../../lib/activity';
import { assetCode, withNextCode } from '../../lib/codes';
import { money, nullableDate, nullableText, optionalDate, text } from '../../lib/validate';

/** Machines and equipment, their status, service schedule and repair history. */
const r = Router();
const guard = requireModule('assets');

const assetSchema = z.object({
  name: text(2, 120), kind: text(2, 60).default('Sewing machine'), location: z.string().max(120).default(''), serialNo: nullableText(80),
  status: z.nativeEnum(AssetStatus).default('OPERATIONAL'), purchaseDate: nullableDate, value: money.default(0), nextService: nullableDate, notes: z.string().max(2000).default(''),
});

r.post('/items', guard, ah(async (req, res) => {
  const d = assetSchema.parse(req.body);
  const a = await withNextCode(assetCode(), (code) => prisma.asset.create({ data: { ...d, code } }));
  logActivity(req, `added asset ${a.code} ${a.name}`, 'asset', a.id);
  res.status(201).json(a);
}));

r.use('/items', crud({
  model: 'asset', module: 'assets', orderBy: { code: 'asc' }, search: ['name', 'code', 'kind', 'location'], filters: ['status', 'kind'],
  include: { logs: { orderBy: { date: 'desc' }, take: 20 } },
  schema: assetSchema.extend({ code: text(2, 20) }),
}));

r.post('/items/:id/logs', guard, ah(async (req, res) => {
  const d = z.object({ date: optionalDate, kind: text(2, 40).default('Service'), cost: money.default(0), description: z.string().max(1000).default(''), technician: z.string().max(120).default(''), nextService: nullableDate, status: z.nativeEnum(AssetStatus).optional() }).parse(req.body);
  const { nextService, status, ...log } = d;
  const asset = await prisma.$transaction(async (tx) => {
    await tx.maintenanceLog.create({ data: { ...log, assetId: req.params.id } });
    const a = await tx.asset.update({ where: { id: req.params.id }, data: { ...(nextService !== undefined ? { nextService } : {}), ...(status ? { status } : {}) } });
    if (log.cost > 0) await tx.transaction.create({ data: { kind: 'EXPENSE', category: 'Maintenance', amount: log.cost, description: `${log.kind} · ${a.code} ${a.name}`, isDemo: a.isDemo } });
    return a;
  });
  logActivity(req, `recorded ${d.kind.toLowerCase()} on ${asset.code}`, 'asset', asset.id);
  res.status(201).json(asset);
}));

export default r;
