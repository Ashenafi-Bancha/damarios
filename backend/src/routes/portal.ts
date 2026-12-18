import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { perVisitorLimit } from '../lib/limits';
import { COOKIE, cookieOptions, requireAuth, requirePortal, signSession } from '../lib/auth';
import { approveQuotation, productionProgress, quoteTotals } from '../lib/workflow';
import { notify } from '../lib/notify';
import { email, nullablePhone, nullableText, optionalText, phone, strongPassword, text } from '../lib/validate';

/** Customer and student portals. Each person sees only their own records. */
const r = Router();
const limiter = perVisitorLimit(10, 15);

/** A customer creates an account (a new customer record; staff can merge it with an older one). */
r.post('/register', limiter, ah(async (req, res) => {
  const d = z.object({ name: text(2, 120), company: optionalText(120), email, phone, password: strongPassword, country: text(2, 60).default('Ethiopia') }).parse(req.body);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, 'An account with this email already exists. Please log in.');
  const user = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({ data: { name: d.company || d.name, type: d.company ? 'BUSINESS' : 'INDIVIDUAL', email: d.email, phone: d.phone, country: d.country, notes: d.company ? `Contact: ${d.name} · registered online` : 'Registered online' } });
    return tx.user.create({ data: { name: d.name, email: d.email, phone: d.phone, role: 'CUSTOMER', customerId: customer.id, passwordHash: await bcrypt.hash(d.password, 12) } });
  });
  notify({ module: 'customers' }, `New customer account: ${d.company || d.name}`, { link: '/admin/customers' });
  res.cookie(COOKIE, signSession(user), cookieOptions);
  res.status(201).json({ id: user.id, name: user.name, role: user.role });
}));

r.use(requireAuth);

// ───── Customer portal ─────

const customer = Router();
customer.use(requirePortal('CUSTOMER'));

async function customerId(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { customerId: true } });
  if (!u.customerId) throw new HttpError(400, 'This account is not linked to a customer record yet');
  return u.customerId;
}

customer.get('/', ah(async (req, res) => {
  const id = await customerId(req.user!.id);
  const [profile, orders, quotations, invoices, notifications] = await Promise.all([
    prisma.customer.findUniqueOrThrow({ where: { id } }),
    prisma.order.findMany({
      where: { customerId: id, stage: { not: 'CANCELLED' } },
      include: { lines: true, events: { orderBy: { createdAt: 'asc' } }, shipments: true, payments: { where: { kind: 'INCOME' } }, workOrders: { include: { stages: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.quotation.findMany({ where: { customerId: id, status: { not: 'DRAFT' } }, include: { lines: true, order: { select: { code: true } } }, orderBy: { createdAt: 'desc' } }),
    prisma.invoice.findMany({ where: { customerId: id, status: { not: 'VOID' } }, include: { order: { select: { code: true } } }, orderBy: { createdAt: 'desc' } }),
    prisma.notification.findMany({ where: { customerId: id }, orderBy: { createdAt: 'desc' }, take: 30 }),
  ]);
  res.json({
    profile,
    orders: orders.map((o) => {
      const paid = o.payments.reduce((s, p) => s + Number(p.amount), 0);
      const { payments: _p, workOrders, ...rest } = o;
      return { ...rest, paid, balance: Math.max(0, Number(o.total) - paid), progress: workOrders.length ? Math.round(workOrders.reduce((s, w) => s + productionProgress(w), 0) / workOrders.length) : null,
        events: o.events.map((e) => ({ ...e, text: e.text.replace(/ by [^,·]+$/, '') })) };
    }),
    quotations: quotations.map((q) => ({ ...q, ...quoteTotals(q) })),
    invoices,
    notifications,
  });
}));

customer.post('/quotations/:id/decision', ah(async (req, res) => {
  const d = z.object({ decision: z.enum(['APPROVED', 'REJECTED']), note: z.string().max(500).default('') }).parse(req.body);
  const id = await customerId(req.user!.id);
  const q = await prisma.quotation.findFirst({ where: { id: req.params.id, customerId: id } });
  if (!q) throw new HttpError(404, 'Quotation not found');
  if (d.decision === 'REJECTED') {
    const done = await prisma.quotation.updateMany({ where: { id: q.id, status: 'SENT' }, data: { status: 'REJECTED', decidedAt: new Date(), decidedBy: req.user!.name } });
    if (done.count === 0) throw new HttpError(400, 'This quotation was already answered');
    notify({ module: 'orders' }, `${q.code} was declined by ${req.user!.name}`, { body: d.note, link: '/admin/quotations', isDemo: q.isDemo });
    return res.json({ ok: true });
  }
  const order = await prisma.$transaction((tx) => approveQuotation(tx, q.id, `${req.user!.name} (customer portal)`));
  res.status(201).json({ ok: true, order: order.code });
}));

customer.patch('/profile', ah(async (req, res) => {
  const d = z.object({ phone: nullablePhone, address: nullableText(300) }).parse(req.body);
  const id = await customerId(req.user!.id);
  res.json(await prisma.customer.update({ where: { id }, data: d }));
}));

customer.post('/notifications/read', ah(async (req, res) => {
  await prisma.notification.updateMany({ where: { customerId: await customerId(req.user!.id), readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));

// ───── Student portal ─────

const student = Router();
student.use(requirePortal('STUDENT'));

async function studentId(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { studentId: true } });
  if (!u.studentId) throw new HttpError(400, 'This account is not linked to a student record yet');
  return u.studentId;
}

student.get('/', ah(async (req, res) => {
  const id = await studentId(req.user!.id);
  const [profile, enrollments, notifications] = await Promise.all([
    prisma.student.findUniqueOrThrow({ where: { id }, include: { placements: { orderBy: { createdAt: 'desc' } } } }),
    prisma.enrollment.findMany({ where: { studentId: id }, include: { class: { include: { course: true } }, payments: true, assessments: { orderBy: { date: 'desc' } }, attendance: { orderBy: { date: 'desc' } } }, orderBy: { createdAt: 'desc' } }),
    prisma.notification.findMany({ where: { studentId: id }, orderBy: { createdAt: 'desc' }, take: 30 }),
  ]);
  res.json({
    profile,
    enrollments: enrollments.map((e) => {
      const paid = e.payments.reduce((s, p) => s + Number(p.amount), 0);
      const present = e.attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
      const { payments: _p, attendance, ...rest } = e;
      return { ...rest, paid, balance: Math.max(0, Number(e.fee) - paid), sessions: attendance.length, attendancePct: attendance.length ? Math.round((present / attendance.length) * 100) : e.attendancePct, recentAttendance: attendance.slice(0, 15) };
    }),
    notifications,
  });
}));

student.post('/notifications/read', ah(async (req, res) => {
  await prisma.notification.updateMany({ where: { studentId: await studentId(req.user!.id), readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));

r.use('/customer', customer);
r.use('/student', student);

export default r;
