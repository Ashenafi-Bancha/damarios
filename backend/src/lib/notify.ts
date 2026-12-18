import { prisma } from './prisma';
import type { ModuleName } from './modules';

type Db = Pick<typeof prisma, 'notification'>;

/** A notification for staff who can open a module, or for one customer's or student's portal. Never blocks the request. */
export function notify(
  to: { module?: ModuleName; customerId?: string | null; studentId?: string | null },
  title: string,
  opts: { body?: string; link?: string; isDemo?: boolean; db?: Db } = {},
) {
  if (!to.module && !to.customerId && !to.studentId) return Promise.resolve();
  const db = opts.db ?? prisma;
  return db.notification
    .create({ data: { module: to.module ?? null, customerId: to.customerId ?? null, studentId: to.studentId ?? null, title: title.slice(0, 200), body: (opts.body ?? '').slice(0, 1000), link: opts.link, isDemo: !!opts.isDemo } })
    .then(() => undefined)
    .catch((e) => console.error('notification failed', e));
}
