import { Router } from 'express';
import { z } from 'zod';
import { ApplicationStatus, AssessmentKind, AttendanceStatus, EmploymentStatus, EnrollmentStatus, PayMethod, PlacementStatus, TrainingDept } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { crud } from '../../lib/crud';
import { logActivity } from '../../lib/activity';
import { notifyTelegram } from '../../lib/telegram';
import { etPeriod, etPeriodRange } from '../../lib/ethiopian';
import { certificateCode, studentCode, withNextCode } from '../../lib/codes';
import { id, int, money, nullableDate, nullableId, nullableText, phone, positiveMoney, queryEnum, requiredDate, text } from '../../lib/validate';
import { isTrainer, requireApprover } from '../../lib/approvals';
import { notify } from '../../lib/notify';

/** Skill training center: courses, classes, students, enrollments, fees, certificates and website applications. */
const r = Router();
const guard = requireModule('training');

/**
 * Trainers work with their own classes only: roster, attendance, assessments and asking for certificates.
 * Admissions, fees, courses and certificate approval stay with the training manager.
 */
const TRAINER_ROUTES: [string, RegExp][] = [
  ['GET', /^\/classes\/?$/], ['GET', /^\/classes\/[^/]+\/roster$/],
  ['GET', /^\/attendance$/], ['POST', /^\/attendance$/],
  ['POST', /^\/assessments$/], ['DELETE', /^\/assessments\/[^/]+$/],
  ['POST', /^\/enrollments\/[^/]+\/request-certificate$/],
];
r.use((req, _res, next) => {
  if (!isTrainer(req)) return next();
  if (TRAINER_ROUTES.some(([m, p]) => m === req.method && p.test(req.path))) return next();
  next(new HttpError(403, 'Trainers can open their own classes, attendance and assessments'));
});

/** The class, checking that a trainer teaches it. */
async function ownClass(req: Parameters<typeof isTrainer>[0], classId: string) {
  const cls = await prisma.trainingClass.findUniqueOrThrow({ where: { id: classId }, include: { course: true } });
  if (isTrainer(req) && cls.trainerId !== req.user!.id) throw new HttpError(403, 'This is not one of your classes');
  return cls;
}

r.use('/courses', crud({
  model: 'course', module: 'training', orderBy: { sortOrder: 'asc' }, filters: ['department'], search: ['name'],
  include: { _count: { select: { classes: true } } },
  schema: z.object({
    name: text(2, 120),
    department: z.nativeEnum(TrainingDept),
    duration: z.string().max(60).default(''),
    fee: money.default(0),
    description: z.string().max(3000).default(''),
    requirements: z.string().max(2000).default(''),
    deadline: nullableDate,
    published: z.boolean().default(true),
    sortOrder: int(-10_000, 10_000).default(0),
  }),
}));

r.get('/classes', guard, ah(async (req, res, next) => {
  if (!isTrainer(req)) return next();
  res.json(await prisma.trainingClass.findMany({ where: { trainerId: req.user!.id }, include: { course: true, _count: { select: { enrollments: { where: { status: { not: 'DROPPED' } } } } } }, orderBy: { startDate: 'desc' } }));
}));

r.use('/classes', crud({
  model: 'trainingClass', module: 'training', orderBy: { startDate: 'desc' }, filters: ['courseId'], search: ['name', 'instructor'],
  include: { course: true, trainer: { select: { id: true, name: true } }, _count: { select: { enrollments: { where: { status: { not: 'DROPPED' } } } } } },
  schema: z.object({
    courseId: id,
    name: text(1, 80),
    instructor: z.string().max(120).default(''),
    schedule: z.string().max(120).default(''),
    capacity: int(1, 1000).default(20),
    startDate: nullableDate,
    endDate: nullableDate,
    trainerId: nullableId,
  }),
  check: (c) => {
    if (c.startDate && c.endDate && (c.endDate as Date) < (c.startDate as Date)) throw new HttpError(400, 'End date: must be after the start date');
  },
}));

const studentFields = z.object({
  name: text(2, 120),
  phone,
  gender: z.preprocess((v) => (v === '' ? null : v), z.enum(['Female', 'Male']).nullable().optional()),
  age: z.preprocess((v) => (v === '' || v === null ? null : v), int(10, 90).nullable().optional()),
  education: nullableText(60),
  notes: z.string().max(3000).default(''),
  email: nullableText(120),
  skills: z.string().max(500).default(''),
  employmentStatus: z.nativeEnum(EmploymentStatus).optional(),
  employer: nullableText(120),
  jobTitle: nullableText(120),
});

/** Adding a student by hand: the student code is generated. */
r.post('/students', guard, ah(async (req, res) => {
  const data = studentFields.parse(req.body);
  const s = await withNextCode(studentCode(), (code) => prisma.student.create({ data: { ...data, code } }));
  logActivity(req, `added student ${s.name}`, 'student', s.id);
  res.status(201).json(s);
}));

r.use('/students', crud({
  model: 'student', module: 'training', orderBy: { createdAt: 'desc' }, search: ['name', 'phone', 'code'],
  include: { enrollments: { include: { class: { include: { course: true } }, payments: true } }, placements: { orderBy: { createdAt: 'desc' } } },
  schema: studentFields.extend({ code: text(2, 30) }),
}));

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * The class, if it still has a free place. Students who completed the class keep their place in it; only
 * dropping out frees one (the same count the class list shows). Runs inside the enrolling transaction so
 * two people can't take the last place.
 */
async function placeInClass(tx: Tx, classId: string) {
  const cls = await tx.trainingClass.findUnique({ where: { id: classId }, include: { course: true, _count: { select: { enrollments: { where: { status: { not: 'DROPPED' } } } } } } });
  if (!cls) throw new HttpError(400, 'Choose a class');
  if (cls._count.enrollments >= cls.capacity) throw new HttpError(400, `${cls.course.name} · ${cls.name} is full (${cls.capacity} students)`);
  return cls;
}

const enrollmentInclude = {
  student: true,
  class: { include: { course: true } },
  payments: { orderBy: { date: 'desc' as const } },
  assessments: { orderBy: { date: 'desc' as const } },
  _count: { select: { attendance: true } },
};

function withBalance<T extends { fee: unknown; payments: { amount: unknown }[] }>(e: T) {
  const paid = e.payments.reduce((s, p) => s + Number(p.amount), 0);
  return { ...e, paid, balance: Math.max(0, Number(e.fee) - paid) };
}

r.get('/enrollments', guard, ah(async (req, res) => {
  const dept = queryEnum(TrainingDept, req.query.department, 'department');
  const status = queryEnum(EnrollmentStatus, req.query.status, 'status');
  const rows = await prisma.enrollment.findMany({
    where: { status, class: { ...(dept ? { course: { department: dept } } : {}), ...(isTrainer(req) ? { trainerId: req.user!.id } : {}) } },
    include: enrollmentInclude,
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  res.json(rows.map(withBalance));
}));

/** Enrolls a student in a class. The fee defaults to the course fee. */
r.post('/enrollments', guard, ah(async (req, res) => {
  const data = z.object({ studentId: id, classId: id, fee: z.preprocess((v) => (v === '' || v === null ? undefined : v), money.optional()) }).parse(req.body);
  const e = await prisma.$transaction(async (tx) => {
    const cls = await placeInClass(tx, data.classId);
    const already = await tx.enrollment.findUnique({ where: { studentId_classId: { studentId: data.studentId, classId: cls.id } } });
    if (already) throw new HttpError(409, 'This student is already in this class');
    return tx.enrollment.create({ data: { studentId: data.studentId, classId: cls.id, fee: data.fee ?? cls.course.fee }, include: enrollmentInclude });
  }, { isolationLevel: 'Serializable' });
  const cls = e.class;
  logActivity(req, `enrolled ${e.student.name} in ${cls.course.name}`, 'enrollment', e.id);
  res.status(201).json(withBalance(e));
}));

r.patch('/enrollments/:id', guard, ah(async (req, res) => {
  const data = z.object({
    status: z.nativeEnum(EnrollmentStatus).optional(),
    fee: money.optional(),
    attendancePct: z.preprocess((v) => (v === '' ? null : v), int(0, 100).nullable().optional()),
    result: nullableText(60),
  }).parse(req.body);
  if (data.fee !== undefined) {
    const current = await prisma.enrollment.findUniqueOrThrow({ where: { id: req.params.id }, include: { payments: true } });
    const paid = current.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    if (data.fee < paid) throw new HttpError(400, `The fee can’t be less than what was already paid (ETB ${paid.toLocaleString('en-US')})`);
  }
  const e = await prisma.enrollment.update({ where: { id: req.params.id }, data, include: enrollmentInclude });
  logActivity(req, `updated enrollment of ${e.student.name}`, 'enrollment', e.id);
  res.json(withBalance(e));
}));

/** Records a fee payment; it also appears in Finance as income. */
r.post('/enrollments/:id/payments', guard, ah(async (req, res) => {
  const { amount, method } = z.object({ amount: positiveMoney, method: z.nativeEnum(PayMethod) }).parse(req.body);
  const e = await prisma.$transaction(async (tx) => {
    const e = await tx.enrollment.findUniqueOrThrow({ where: { id: req.params.id }, include: enrollmentInclude });
    const balance = withBalance(e).balance;
    if (balance <= 0) throw new HttpError(400, 'This student has already paid in full');
    if (amount > balance + 0.001) throw new HttpError(400, `The balance is only ETB ${balance.toLocaleString('en-US')}`);
    await tx.feePayment.create({ data: { enrollmentId: e.id, amount, method } });
    await tx.transaction.create({ data: { kind: 'INCOME', source: 'TRAINING', category: 'Training fees', amount, method, description: `Fee · ${e.student.name} · ${e.class.course.name}` } });
    return e;
  }, { isolationLevel: 'Serializable' });
  logActivity(req, `recorded ETB ${amount} fee from ${e.student.name}`, 'enrollment', e.id);
  notifyTelegram('payment', `Training fee received: ETB ${amount.toLocaleString('en-US')} from ${e.student.name} (${e.class.course.name}).`);
  res.status(201).json(withBalance(await prisma.enrollment.findUniqueOrThrow({ where: { id: e.id }, include: enrollmentInclude })));
}));

/** Marks the course completed and issues a numbered certificate. Fees must be fully paid. */
r.post('/enrollments/:id/certificate', guard, ah(async (req, res) => {
  await requireApprover(req, 'certificate');
  const e = await prisma.enrollment.findUniqueOrThrow({ where: { id: req.params.id }, include: enrollmentInclude });
  if (e.certificateNo) return res.json(withBalance(e));
  if (withBalance(e).balance > 0) throw new HttpError(400, 'The student still has an unpaid balance');
  if (e.status === 'DROPPED') throw new HttpError(400, 'This student dropped the course');
  const r2 = await results(e.id);
  if (r2.average !== null && r2.average < 50) throw new HttpError(400, `The assessment average is ${r2.average}%: at least 50% is needed for a certificate`);
  const updated = await withNextCode(certificateCode(), (certificateNo) => prisma.$transaction(async (tx) => {
    const u = await tx.enrollment.update({
      where: { id: e.id },
      data: { status: 'COMPLETED', certificateNo, certificateDate: new Date(), certApprovedBy: req.user!.name, attendancePct: r2.attendancePct ?? e.attendancePct, result: r2.average !== null ? `${r2.average}%` : e.result },
      include: enrollmentInclude,
    });
    // A graduate profile: the student is now looking for work unless already placed.
    await tx.student.update({ where: { id: e.studentId }, data: { employmentStatus: e.student.employmentStatus === 'IN_TRAINING' ? 'SEEKING' : undefined, skills: e.student.skills || e.class.course.name } });
    return u;
  }));
  logActivity(req, `issued certificate ${updated.certificateNo} to ${e.student.name}`, 'enrollment', e.id);
  notify({ studentId: e.studentId }, `Congratulations! Certificate ${updated.certificateNo} has been issued`, { body: e.class.course.name, link: '/portal', isDemo: e.student.isDemo });
  res.json(withBalance(updated));
}));

/** Attendance percentage and assessment average for one enrollment. */
async function results(enrollmentId: string) {
  const [att, assess] = await Promise.all([
    prisma.trainingAttendance.findMany({ where: { enrollmentId } }),
    prisma.assessment.findMany({ where: { enrollmentId } }),
  ]);
  const present = att.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
  const pct = (list: typeof assess) => (list.length ? Math.round((list.reduce((s, a) => s + Number(a.score) / Number(a.maxScore), 0) / list.length) * 1000) / 10 : null);
  return { attendancePct: att.length ? Math.round((present / att.length) * 100) : null, sessions: att.length, theory: pct(assess.filter((a) => a.kind === 'THEORY')), practical: pct(assess.filter((a) => a.kind === 'PRACTICAL')), average: pct(assess) };
}

/** The trainer asks for a certificate; the training manager is told. */
r.post('/enrollments/:id/request-certificate', guard, ah(async (req, res) => {
  const e = await prisma.enrollment.findUniqueOrThrow({ where: { id: req.params.id }, include: { student: true, class: true } });
  await ownClass(req, e.classId);
  if (e.certificateNo) throw new HttpError(400, 'The certificate was already issued');
  await prisma.enrollment.update({ where: { id: e.id }, data: { certRequestedAt: new Date(), certRequestedBy: req.user!.name } });
  logActivity(req, `asked for a certificate for ${e.student.name}`, 'enrollment', e.id);
  notify({ module: 'training' }, `Certificate requested for ${e.student.name}`, { body: `by ${req.user!.name}`, link: '/admin/classroom?tab=certificates', isDemo: e.student.isDemo });
  res.json({ ok: true });
}));

// ───── Class roster, attendance and assessments ─────

r.get('/classes/:id/roster', guard, ah(async (req, res) => {
  const cls = await ownClass(req, req.params.id);
  const rows = await prisma.enrollment.findMany({ where: { classId: cls.id, status: { not: 'DROPPED' } }, include: { student: true, assessments: { orderBy: { date: 'desc' } } }, orderBy: { student: { name: 'asc' } } });
  const out = [];
  for (const e of rows) out.push({ ...e, results: await results(e.id) });
  res.json({ class: cls, rows: out });
}));

r.get('/attendance', guard, ah(async (req, res) => {
  const { classId, date } = z.object({ classId: id, date: requiredDate }).parse(req.query);
  await ownClass(req, classId);
  res.json(await prisma.trainingAttendance.findMany({ where: { date, enrollment: { classId } } }));
}));

r.post('/attendance', guard, ah(async (req, res) => {
  const d = z.object({ classId: id, date: requiredDate, records: z.array(z.object({ enrollmentId: id, status: z.nativeEnum(AttendanceStatus) })).min(1).max(500) }).parse(req.body);
  await ownClass(req, d.classId);
  if (d.date.getTime() > Date.now() + 86400000) throw new HttpError(400, 'Attendance can’t be recorded for a future date');
  const ids = (await prisma.enrollment.findMany({ where: { classId: d.classId }, select: { id: true } })).map((e) => e.id);
  if (d.records.some((x) => !ids.includes(x.enrollmentId))) throw new HttpError(400, 'A student is not in this class');
  await prisma.$transaction(d.records.map((x) => prisma.trainingAttendance.upsert({
    where: { enrollmentId_date: { enrollmentId: x.enrollmentId, date: d.date } },
    update: { status: x.status, recordedBy: req.user!.name },
    create: { enrollmentId: x.enrollmentId, date: d.date, status: x.status, recordedBy: req.user!.name },
  })));
  logActivity(req, `took class attendance (${d.records.length} students)`, 'trainingClass', d.classId);
  res.json({ ok: true });
}));

r.post('/assessments', guard, ah(async (req, res) => {
  const d = z.object({ enrollmentId: id, kind: z.nativeEnum(AssessmentKind), title: text(2, 120), score: z.coerce.number().min(0).max(1000), maxScore: z.coerce.number().min(1).max(1000).default(100), date: z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.date().optional()) }).parse(req.body);
  if (d.score > d.maxScore) throw new HttpError(400, 'The score can’t be more than the maximum');
  const e = await prisma.enrollment.findUniqueOrThrow({ where: { id: d.enrollmentId }, include: { student: true } });
  await ownClass(req, e.classId);
  const a = await prisma.assessment.create({ data: { ...d, date: d.date ?? new Date(), assessedBy: req.user!.name } });
  logActivity(req, `recorded a ${d.kind.toLowerCase()} assessment for ${e.student.name}`, 'assessment', a.id);
  notify({ studentId: e.studentId }, `New ${d.kind === 'THEORY' ? 'theory' : 'practical'} result: ${d.title}`, { body: `${d.score} / ${d.maxScore}`, link: '/portal', isDemo: e.student.isDemo });
  res.status(201).json(a);
}));

r.delete('/assessments/:id', guard, ah(async (req, res) => {
  const a = await prisma.assessment.findUniqueOrThrow({ where: { id: req.params.id }, include: { enrollment: true } });
  await ownClass(req, a.enrollment.classId);
  await prisma.assessment.delete({ where: { id: a.id } });
  logActivity(req, 'deleted an assessment', 'assessment', a.id);
  res.status(204).end();
}));

// ───── Graduates and placements ─────

r.get('/graduates', guard, ah(async (_req, res) => {
  res.json(await prisma.student.findMany({
    where: { enrollments: { some: { certificateNo: { not: null } } } },
    include: { enrollments: { where: { certificateNo: { not: null } }, include: { class: { include: { course: true } } } }, placements: { orderBy: { createdAt: 'desc' } } },
    orderBy: { createdAt: 'desc' },
  }));
}));

r.post('/placements', guard, ah(async (req, res) => {
  const d = z.object({ studentId: id, requestId: nullableId, employer: text(2, 160), position: text(2, 120), location: z.string().max(120).default(''), status: z.nativeEnum(PlacementStatus).default('REFERRED'), startDate: nullableDate, notes: z.string().max(1000).default('') }).parse(req.body);
  const st = await prisma.student.findUniqueOrThrow({ where: { id: d.studentId } });
  const p = await prisma.$transaction(async (tx) => {
    const created = await tx.placement.create({ data: { ...d, isDemo: st.isDemo } });
    if (d.status === 'PLACED') await tx.student.update({ where: { id: st.id }, data: { employmentStatus: 'EMPLOYED', employer: d.employer, jobTitle: d.position } });
    return created;
  });
  logActivity(req, `referred ${st.name} to ${d.employer}`, 'placement', p.id);
  notify({ studentId: st.id }, `You have been referred to ${d.employer} for ${d.position}`, { link: '/portal', isDemo: st.isDemo });
  res.status(201).json(p);
}));

r.patch('/placements/:id', guard, ah(async (req, res) => {
  const d = z.object({ status: z.nativeEnum(PlacementStatus), startDate: nullableDate, notes: z.string().max(1000).optional() }).parse(req.body);
  const p = await prisma.$transaction(async (tx) => {
    const u = await tx.placement.update({ where: { id: req.params.id }, data: d });
    if (d.status === 'PLACED') await tx.student.update({ where: { id: u.studentId }, data: { employmentStatus: 'EMPLOYED', employer: u.employer, jobTitle: u.position } });
    return u;
  });
  logActivity(req, `updated a placement: ${d.status.toLowerCase()}`, 'placement', p.id);
  if (d.status === 'PLACED') notify({ studentId: p.studentId }, `Congratulations on your new job at ${p.employer}!`, { link: '/portal' });
  res.json(p);
}));

// ───── Applications from the website ─────

r.get('/applications', guard, ah(async (req, res) => {
  const status = queryEnum(ApplicationStatus, req.query.status, 'status');
  res.json(await prisma.trainingApplication.findMany({ where: { status }, include: { course: true }, orderBy: { createdAt: 'desc' }, take: 300 }));
}));

r.patch('/applications/:id', guard, ah(async (req, res) => {
  const { status, reviewNote } = z.object({ status: z.enum(['NEW', 'REJECTED']), reviewNote: z.string().max(500).optional() }).parse(req.body);
  const current = await prisma.trainingApplication.findUniqueOrThrow({ where: { id: req.params.id } });
  if (current.status === 'ACCEPTED') throw new HttpError(400, 'This application was already accepted');
  const row = await prisma.trainingApplication.update({ where: { id: current.id }, data: { status, reviewNote } });
  logActivity(req, `${status === 'REJECTED' ? 'declined' : 'reopened'} the training application from ${row.name}`, 'trainingApplication', row.id);
  res.json(row);
}));

/** Accepts an application: finds or creates the student (by phone) and enrolls them in the chosen class. */
r.post('/applications/:id/accept', guard, ah(async (req, res) => {
  const { classId } = z.object({ classId: id }).parse(req.body);
  const { a, cls, student, enrollment } = await withNextCode(studentCode(), (newCode) => prisma.$transaction(async (tx) => {
    const a = await tx.trainingApplication.findUniqueOrThrow({ where: { id: req.params.id } });
    if (a.status === 'ACCEPTED') throw new HttpError(409, 'This application was already accepted');
    const cls = await placeInClass(tx, classId);
    const student = (await tx.student.findFirst({ where: { phone: a.phone } }))
      ?? (await tx.student.create({ data: { code: newCode, name: a.name, phone: a.phone, age: a.age, education: a.education, gender: a.gender, email: a.email, isDemo: a.isDemo } }));
    const existing = await tx.enrollment.findUnique({ where: { studentId_classId: { studentId: student.id, classId } } });
    const enrollment = existing ?? (await tx.enrollment.create({ data: { studentId: student.id, classId, fee: cls.course.fee } }));
    await tx.trainingApplication.update({ where: { id: a.id }, data: { status: 'ACCEPTED' } });
    return { a, cls, student, enrollment };
  }, { isolationLevel: 'Serializable' }));
  logActivity(req, `accepted ${a.name} into ${cls.course.name}`, 'enrollment', enrollment.id);
  notify({ studentId: student.id }, `Welcome to ${cls.course.name}! You are enrolled in ${cls.name}`, { body: cls.schedule, link: '/portal', isDemo: student.isDemo });
  res.status(201).json({ student, enrollment });
}));

// ───── Summary for the training dashboard ─────

r.get('/summary', guard, ah(async (_req, res) => {
  const { start, end } = etPeriodRange(etPeriod());
  const [active, newApps, fees, enrollments, readyCerts] = await Promise.all([
    prisma.enrollment.findMany({ where: { status: 'ENROLLED' }, select: { class: { select: { course: { select: { department: true } } } } } }),
    prisma.trainingApplication.count({ where: { status: 'NEW' } }),
    prisma.feePayment.aggregate({ where: { date: { gte: start, lt: end } }, _sum: { amount: true } }),
    prisma.enrollment.findMany({ where: { status: { not: 'DROPPED' } }, select: { fee: true, payments: { select: { amount: true } } } }),
    prisma.enrollment.findMany({ where: { status: { not: 'DROPPED' }, certificateNo: null, class: { endDate: { lt: new Date() } } }, select: { fee: true, payments: { select: { amount: true } } } }),
  ]);
  const byDept = { FASHION: 0, CULINARY: 0, BEAUTY: 0 } as Record<TrainingDept, number>;
  for (const e of active) byDept[e.class.course.department] += 1;
  const owedList = enrollments.map((e) => Number(e.fee) - e.payments.reduce((s, p) => s + Number(p.amount), 0)).filter((x) => x > 0);
  res.json({
    enrolled: active.length,
    byDept,
    newApplications: newApps,
    feesThisMonth: Number(fees._sum.amount ?? 0),
    owed: owedList.reduce((s, x) => s + x, 0),
    studentsOwing: owedList.length,
    certificatesReady: readyCerts.filter((e) => Number(e.fee) <= e.payments.reduce((s, p) => s + Number(p.amount), 0)).length,
  });
}));

export default r;
