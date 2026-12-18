import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { ah } from '../../lib/http';
import { allowedModules } from '../../lib/auth';

/** Staff notifications: everything for the modules this person can open. */
const r = Router();

r.get('/', ah(async (req, res) => {
  const modules = await allowedModules(req.user!.role);
  const rows = await prisma.notification.findMany({ where: { module: { in: modules } }, orderBy: { createdAt: 'desc' }, take: 40 });
  res.json({ rows, unread: rows.filter((r) => !r.readAt).length });
}));

r.post('/read', ah(async (req, res) => {
  const modules = await allowedModules(req.user!.role);
  await prisma.notification.updateMany({ where: { module: { in: modules }, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));

export default r;
