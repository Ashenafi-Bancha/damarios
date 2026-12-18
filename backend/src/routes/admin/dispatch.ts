import { Router } from 'express';
import { z } from 'zod';
import { ShipmentStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { advanceShipment, createShipment } from '../../lib/workflow';
import { id, int, nullableText, queryEnum } from '../../lib/validate';

/** Packing, delivery notes, shipments, deliveries and returns. */
const r = Router();
const guard = requireModule('dispatch');

r.get('/', guard, ah(async (req, res) => {
  const status = queryEnum(ShipmentStatus, req.query.status, 'status');
  const [rows, ready] = await Promise.all([
    prisma.shipment.findMany({ where: { status }, include: { order: { select: { id: true, code: true, title: true, quantity: true, customer: { select: { name: true, phone: true } } } } }, orderBy: { createdAt: 'desc' }, take: 300 }),
    prisma.order.findMany({
      where: { stage: { in: ['READY', 'DISPATCHED'] } },
      include: { customer: { select: { name: true } }, shipments: { where: { status: { not: 'RETURNED' } }, select: { quantity: true } } },
      orderBy: { dueDate: 'asc' },
    }),
  ]);
  res.json({ rows, ready: ready.map((o) => ({ ...o, shipped: o.shipments.reduce((s, x) => s + x.quantity, 0) })).filter((o) => o.shipped < o.quantity) });
}));

r.post('/', guard, ah(async (req, res) => {
  const d = z.object({ orderId: id, quantity: int(1, 10_000_000), packages: int(1, 100_000).default(1), carrier: z.string().max(120).default(''), address: z.string().max(300).default(''), notes: z.string().max(500).default('') }).parse(req.body);
  const s = await prisma.$transaction((tx) => createShipment(tx, d.orderId, d, req.user!.name));
  logActivity(req, `packed delivery note ${s.code}`, 'shipment', s.id);
  res.status(201).json(s);
}));

r.post('/:id/status', guard, ah(async (req, res) => {
  const d = z.object({ status: z.enum(['DISPATCHED', 'DELIVERED', 'RETURNED']), receivedBy: nullableText(120) }).parse(req.body);
  await prisma.$transaction((tx) => advanceShipment(tx, req.params.id, d.status, d.receivedBy ?? null, req.user!.name));
  logActivity(req, `marked a shipment ${d.status.toLowerCase()}`, 'shipment', req.params.id);
  res.json({ ok: true });
}));

export default r;
