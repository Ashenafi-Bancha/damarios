import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { clearDemo, DEMO_ACCOUNTS, DEMO_PASSWORD, loadDemo } from '../../lib/demoData';
import { config } from '../../config';

/** Demonstration data: status, load / reset, remove. Only the owner can change it. */
const r = Router();
const guard = requireModule('demo');

const ownerOnly = (role?: string) => { if (role !== 'OWNER') throw new HttpError(403, 'Only the owner can load or remove demonstration data'); };

/** In production, demo data must be switched on explicitly (ALLOW_DEMO_DATA=true), so it can't be loaded by accident. */
const allowed = () => !config.isProd || process.env.ALLOW_DEMO_DATA === 'true';

r.get('/', guard, ah(async (_req, res) => {
  const [setting, orders, customers, students, users] = await Promise.all([
    prisma.setting.findUnique({ where: { key: 'demo' } }),
    prisma.order.count({ where: { isDemo: true } }),
    prisma.customer.count({ where: { isDemo: true } }),
    prisma.student.count({ where: { isDemo: true } }),
    prisma.user.findMany({ where: { isDemo: true }, select: { email: true } }),
  ]);
  const loaded = new Set(users.map((u) => u.email));
  res.json({
    loaded: !!setting, loadedAt: (setting?.value as { loadedAt?: string } | null)?.loadedAt ?? null, allowed: allowed(),
    counts: { orders, customers, students },
    // The shared demo password is shown only while the demo accounts exist.
    password: loaded.size ? DEMO_PASSWORD : null,
    accounts: DEMO_ACCOUNTS.map((a) => ({ ...a, active: loaded.has(a.email) })),
  });
}));

r.post('/load', guard, ah(async (req, res) => {
  ownerOnly(req.user?.role);
  if (!allowed()) throw new HttpError(403, 'Demonstration data is switched off on this server');
  const counts = await loadDemo(prisma);
  logActivity(req, 'loaded the demonstration data', 'demo');
  res.json({ ok: true, counts });
}));

r.post('/remove', guard, ah(async (req, res) => {
  ownerOnly(req.user?.role);
  await clearDemo(prisma);
  logActivity(req, 'removed the demonstration data', 'demo');
  res.json({ ok: true });
}));

export default r;
