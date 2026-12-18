import { Router } from 'express';
import { z } from 'zod';
import { TrainingDept } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { notifyTelegram } from '../lib/telegram';
import { perVisitorLimit } from '../lib/limits';
import { REQUEST_LABEL } from '../lib/requests';
import { imageUploadRoute } from './uploads';
import { isUploadedImageUrl } from '../lib/storage';
import { email, id, int, optionalEmail, optionalPhone, optionalText as text0, phone, text } from '../lib/validate';
import { applicationCode, inquiryCode, ORDER_CODE, withNextCode } from '../lib/codes';
import { notify } from '../lib/notify';
import { approveQuotation, quoteTotals, reserveProduct } from '../lib/workflow';

const r = Router();
const formLimiter = perVisitorLimit(10, 15);
/** A photo address handed out by POST /uploads (local /uploads/… or the Spaces address). */
const uploadPath = z.string().max(300).refine(isUploadedImageUrl, 'Invalid attachment');
const optionalText = (max: number) => text0(max);

/** Order types the website's forms can send (the rest are only created by staff). */
const PUBLIC_ORDER_TYPES = ['WHOLESALE', 'EXPORT', 'CUSTOM_DESIGN', 'BESPOKE', 'CULTURAL', 'PRODUCTION', 'PLACEMENT', 'SUPPLIER', 'PARTNERSHIP'] as const;

/**
 * Spam bots fill in every field, including "website", which people never see (it is hidden on the page).
 * When it is filled the request is accepted but quietly not saved, so the bot learns nothing.
 */
const honeypot = { website: z.string().max(200).optional() };
const isBot = (body: unknown) => typeof (body as { website?: unknown })?.website === 'string' && (body as { website: string }).website.trim() !== '';

/** Everything the public website needs, in one call. */
r.get('/site', ah(async (req, res) => {
  const lang = req.query.lang === 'am' ? 'am' : 'en';
  const [contentRows, products, courses, news, gallery, contact, opening, jobs] = await Promise.all([
    prisma.siteContent.findMany({ where: { lang: { in: [lang, 'en'] } } }),
    prisma.product.findMany({ where: { published: true }, orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }] }),
    prisma.course.findMany({ where: { published: true }, orderBy: [{ department: 'asc' }, { sortOrder: 'asc' }] }),
    prisma.newsPost.findMany({ where: { published: true }, orderBy: { date: 'desc' }, take: 6 }),
    prisma.galleryItem.findMany({ where: { published: true }, orderBy: { createdAt: 'desc' } }),
    prisma.setting.findUnique({ where: { key: 'contact' } }),
    prisma.setting.findUnique({ where: { key: 'openingDate' } }),
    // Open positions for the Careers section (only what visitors need to see).
    prisma.job.findMany({ where: { published: true }, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, kind: true, description: true, createdAt: true }, take: 20 }),
  ]);
  // Requested language wins; English fills the gaps.
  const content: Record<string, unknown> = {};
  for (const row of contentRows.filter((c) => c.lang === 'en')) content[row.section] = row;
  for (const row of contentRows.filter((c) => c.lang === lang && lang !== 'en')) content[row.section] = row;
  res.json({ content, products: products.map(publicProduct), courses, news, gallery, contact: contact?.value ?? null, openingDate: opening?.value ?? null, jobs });
}));

r.post('/uploads', formLimiter, ...imageUploadRoute(5));

/** What visitors may see of a product: free stock instead of the warehouse numbers. */
function publicProduct<T extends { stock: number; reserved: number; price: unknown; isDemo: boolean }>(p: T) {
  const { stock, reserved, ...rest } = p;
  return { ...rest, price: p.price === null ? null : Number(p.price), available: Math.max(0, stock - reserved), sample: p.isDemo };
}

// ───── Marketplace ─────

r.get('/products/:slug', ah(async (req, res) => {
  const p = await prisma.product.findFirst({ where: { published: true, OR: [{ slug: req.params.slug }, { id: req.params.slug }] } });
  if (!p) throw new HttpError(404, 'This product is not available');
  const related = await prisma.product.findMany({ where: { published: true, category: p.category, id: { not: p.id } }, take: 4, orderBy: { sortOrder: 'asc' } });
  res.json({ product: publicProduct(p), related: related.map(publicProduct) });
}));

/** Is the website collecting live demonstration submissions? (Owner setting in the admin's Demo center.) */
async function demoSubmissions() {
  const row = await prisma.setting.findUnique({ where: { key: 'demo' } });
  return !!row;
}

const checkoutSchema = z.object({
  ...honeypot,
  items: z.array(z.object({ productId: id, quantity: int(1, 500), size: text0(30), color: text0(40) })).min(1, 'Your cart is empty').max(30),
  name: text(2, 120),
  phone,
  email: optionalEmail,
  address: text(5, 300),
  city: text(2, 80),
  country: text(2, 60).default('Ethiopia'),
  payment: z.enum(['ON_DELIVERY', 'TELEBIRR', 'CBE_BIRR', 'BANK']).default('ON_DELIVERY'),
  note: z.string().max(1000).default(''),
});

/**
 * Online shop checkout. Prices come from the catalog (never from the browser). Pieces in stock are held for the
 * order at once; anything not in stock is made to order. No money is taken online: payment is arranged after.
 */
r.post('/checkout', formLimiter, ah(async (req, res) => {
  if (isBot(req.body)) return res.status(201).json({ code: 'DM-0000' });
  const { website: _hp, ...d } = checkoutSchema.parse(req.body);
  const isDemo = await demoSubmissions();
  const order = await withNextCode(ORDER_CODE, (code) => prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({ where: { id: { in: d.items.map((i) => i.productId) }, published: true } });
    const lines = [];
    for (const it of d.items) {
      const p = products.find((x) => x.id === it.productId);
      if (!p) throw new HttpError(400, 'A product in your cart is no longer available');
      if (p.price === null) throw new HttpError(400, `${p.name} is made to order: please request a quotation`);
      if (p.sizes && it.size && !p.sizes.split(',').map((x) => x.trim()).includes(it.size)) throw new HttpError(400, `${p.name}: choose one of the sizes listed`);
      const fromStock = await reserveProduct(tx, p.id, it.quantity);
      lines.push({ productId: p.id, description: p.name, size: it.size ?? null, color: it.color ?? null, quantity: it.quantity, unitPrice: p.price, fromStock });
    }
    const customer = (await tx.customer.findFirst({ where: { phone: d.phone } })) ?? (await tx.customer.create({ data: { name: d.name, phone: d.phone, email: d.email, address: `${d.address}, ${d.city}`, country: d.country, isDemo } }));
    const total = lines.reduce((s, l) => s + Number(l.unitPrice) * l.quantity, 0);
    const madeToOrder = lines.filter((l) => !l.fromStock);
    return tx.order.create({
      data: {
        code, customerId: customer.id, type: 'CUSTOM_DESIGN', source: 'WEB_SHOP', stage: 'NEW', isDemo,
        title: lines.map((l) => `${l.quantity} × ${l.description}`).join(', ').slice(0, 160), quantity: lines.reduce((s, l) => s + l.quantity, 0), total,
        contactName: d.name, contactPhone: d.phone, contactEmail: d.email ?? null, deliveryAddress: `${d.address}, ${d.city}, ${d.country}`,
        notes: [`Payment: ${d.payment.replace('_', ' ').toLowerCase()}`, d.note, madeToOrder.length ? `Made to order: ${madeToOrder.map((l) => l.description).join(', ')}` : ''].filter(Boolean).join('\n'),
        lines: { create: lines },
        events: { create: [{ text: 'Order placed in the online shop' }, ...(madeToOrder.length ? [{ text: `${madeToOrder.length} item(s) not in stock: to be made to order` }] : [{ text: 'All items reserved from the warehouse' }])] },
      },
    });
  }));
  notify({ module: 'orders' }, `New shop order ${order.code} from ${d.name}`, { body: `ETB ${Number(order.total).toLocaleString('en-US')}`, link: `/admin/orders?open=${order.id}`, isDemo: order.isDemo });
  notifyTelegram('newRequest', `New shop order ${order.code} from ${d.name}: ETB ${Number(order.total).toLocaleString('en-US')}.`);
  res.status(201).json({ code: order.code, total: Number(order.total) });
}));

/** Orders, wholesale and export enquiries. Buyers abroad may leave an email instead of a phone number. */
const requestSchema = z.object({
  ...honeypot,
  type: z.enum(PUBLIC_ORDER_TYPES),
  name: text(2, 120),
  phone: optionalPhone,
  email: optionalEmail,
  telegram: optionalText(60),
  company: optionalText(120),
  country: optionalText(60),
  product: optionalText(60),
  quantity: optionalText(120),
  currency: z.enum(['ETB', 'USD']).optional(),
  neededBy: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.date().optional()).refine((d) => !d || d.getTime() > Date.now() - 86400000, 'must be today or later'),
  budget: optionalText(60),
  message: z.string().max(3000).default(''),
  attachmentUrl: uploadPath.optional(),
  attachments: z.array(uploadPath).max(4).default([]),
  organizationType: optionalText(60),
  details: z.object({
    garmentType: optionalText(80), sizes: optionalText(300), colors: optionalText(120), fabric: optionalText(120), branding: optionalText(300),
    deliveryLocation: optionalText(200), expectedDelivery: optionalText(20),
  }).partial().optional(),
}).refine((d) => d.phone || d.email, { message: 'Please give a phone number or an email address so we can reply', path: ['phone'] });

r.post('/requests', formLimiter, ah(async (req, res) => {
  if (isBot(req.body)) return res.status(201).json({ id: 'ok' });
  const { website: _hp, ...data } = requestSchema.parse(req.body);
  const isDemo = await demoSubmissions();
  const created = await withNextCode(inquiryCode(), (code) => prisma.request.create({ data: { ...data, code, phone: data.phone ?? '', isDemo } }));
  notify({ module: data.type === 'PLACEMENT' ? 'training' : data.type === 'SUPPLIER' ? 'procurement' : 'orders' }, `New inquiry ${created.code} from ${data.company || data.name}`, { body: [data.product, data.quantity].filter(Boolean).join(' · '), link: '/admin/orders?tab=requests', isDemo });
  const who = data.company ? `${data.company} (${data.name})` : data.name;
  notifyTelegram('newRequest', data.type === 'PLACEMENT'
    ? `New placement enquiry: ${who}${data.country ? `, ${data.country}` : ''} wants to hire ${data.quantity || 'skilled'} ${data.product || 'graduates'}.`
    : `New ${REQUEST_LABEL[data.type] ?? `${data.type.replace(/_/g, ' ').toLowerCase()} request`} from ${who}${data.country ? `, ${data.country}` : ''}${data.product ? ` (${data.product})` : ''}.`);
  res.status(201).json({ id: created.id, code: created.code });
}));

/** Training application from the website's admissions form. */
r.post('/training-applications', formLimiter, ah(async (req, res) => {
  if (isBot(req.body)) return res.status(201).json({ id: 'ok' });
  const { website: _hp, ...data } = z.object({
    ...honeypot,
    department: z.nativeEnum(TrainingDept),
    courseId: optionalText(40),
    name: text(2, 120),
    phone,
    preferredTime: optionalText(40),
    education: optionalText(60),
    age: z.preprocess((v) => (v === '' || v === null ? undefined : v), int(10, 90).optional()),
    message: z.string().max(2000).default(''),
    gender: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['Female', 'Male']).optional()),
    email: optionalEmail,
    documentUrl: uploadPath.optional(),
  }).parse(req.body);
  if (data.courseId) {
    const course = await prisma.course.findFirst({ where: { id: data.courseId, department: data.department, published: true } });
    if (!course) throw new HttpError(400, 'Please choose a course from the list');
  }
  const isDemo = await demoSubmissions();
  const created = await withNextCode(applicationCode(), (code) => prisma.trainingApplication.create({ data: { ...data, code, isDemo } }));
  notifyTelegram('newApplication', `New training application (${data.department.toLowerCase()}) from ${data.name}.`);
  notify({ module: 'training' }, `New training application ${created.code} from ${data.name}`, { link: '/admin/training?tab=applications', isDemo });
  res.status(201).json({ id: created.id, code: created.code });
}));

r.post('/applications', formLimiter, ah(async (req, res) => {
  if (isBot(req.body)) return res.status(201).json({ id: 'ok' });
  const { website: _hp, ...data } = z.object({
    ...honeypot,
    jobId: optionalText(40),
    name: text(2, 120),
    phone,
    note: z.string().max(3000).default(''),
    attachmentUrl: uploadPath.optional(),
  }).parse(req.body);
  if (data.jobId && !(await prisma.job.findFirst({ where: { id: data.jobId, published: true } }))) {
    throw new HttpError(400, 'This job is no longer open');
  }
  const created = await prisma.applicant.create({ data });
  notifyTelegram('newApplication', `New job application from ${data.name}.`);
  res.status(201).json({ id: created.id });
}));

r.post('/subscribe', formLimiter, ah(async (req, res) => {
  if (isBot(req.body)) return res.status(201).json({ ok: true });
  // A phone number, an email address or a Telegram username (@name).
  const { contact } = z.object({
    ...honeypot,
    contact: z.string().trim().max(80).refine(
      (v) => email.safeParse(v).success || phone.safeParse(v).success || /^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v),
      'enter a phone number, an email address or a Telegram @username',
    ),
  }).parse(req.body);
  await prisma.subscriber.upsert({ where: { contact }, update: {}, create: { contact } });
  res.status(201).json({ ok: true });
}));

// ───── Tracking, quotations and certificates ─────

const trackLimiter = perVisitorLimit(30, 15);
/** The last 9 digits of a phone number, so 0911… and +251 911… match. */
const phoneKey = (v?: string | null) => (v ?? '').replace(/\D/g, '').slice(-9);
const sameContact = (given: string, phoneValue?: string | null, emailValue?: string | null) => {
  const g = given.trim().toLowerCase();
  return (!!emailValue && g === emailValue.toLowerCase()) || (phoneKey(g).length === 9 && phoneKey(g) === phoneKey(phoneValue));
};
const ORDER_STEPS = ['NEW', 'CONFIRMED', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY', 'DISPATCHED', 'DELIVERED'];

/**
 * Track an order, inquiry, quotation or training application with its reference and the phone number or email
 * used. Only the status is shown, never prices or other people's details.
 */
r.get('/track', trackLimiter, ah(async (req, res) => {
  const { ref, contact } = z.object({ ref: text(4, 40).transform((v) => v.toUpperCase().replace(/\s+/g, '')), contact: text(5, 120) }).parse(req.query);
  const notFound = new HttpError(404, 'We could not find that reference with this phone number or email. Check both and try again.');
  if (ref.startsWith('DM-')) {
    const o = await prisma.order.findUnique({ where: { code: ref }, include: { customer: true, events: { orderBy: { createdAt: 'asc' } }, shipments: true, workOrders: { include: { stages: true } } } });
    if (!o || !sameContact(contact, o.contactPhone ?? o.customer?.phone, o.contactEmail ?? o.customer?.email)) throw notFound;
    const pieces = o.workOrders.reduce((s, w) => s + w.target, 0);
    const done = o.workOrders.reduce((s, w) => s + w.registered, 0);
    return res.json({ kind: 'order', ref: o.code, title: o.title, status: o.stage, steps: ORDER_STEPS, quantity: o.quantity, dueDate: o.dueDate, production: pieces ? { pieces, done } : null,
      shipments: o.shipments.map((s) => ({ code: s.code, status: s.status, carrier: s.carrier, dispatchedAt: s.dispatchedAt, deliveredAt: s.deliveredAt })),
      timeline: o.events.map((e) => ({ text: e.text.replace(/ by [^,·]+$/, ''), at: e.createdAt })) });
  }
  if (ref.startsWith('INQ-')) {
    const q = await prisma.request.findUnique({ where: { code: ref }, include: { quotations: { where: { status: { not: 'DRAFT' } }, select: { code: true, status: true, token: true } }, order: { select: { code: true, stage: true } } } });
    if (!q || !sameContact(contact, q.phone, q.email)) throw notFound;
    return res.json({ kind: 'inquiry', ref: q.code, title: [q.product, q.quantity].filter(Boolean).join(' · ') || 'Your inquiry', status: q.status, createdAt: q.createdAt, quotations: q.quotations, order: q.order });
  }
  if (ref.startsWith('APP-')) {
    const a = await prisma.trainingApplication.findUnique({ where: { code: ref }, include: { course: { select: { name: true } } } });
    if (!a || !sameContact(contact, a.phone, a.email)) throw notFound;
    return res.json({ kind: 'application', ref: a.code, title: a.course?.name ?? `${a.department.toLowerCase()} training`, status: a.status, createdAt: a.createdAt });
  }
  if (ref.startsWith('QT-')) {
    const q = await prisma.quotation.findUnique({ where: { code: ref }, include: { customer: true } });
    if (!q || q.status === 'DRAFT' || !sameContact(contact, q.customer.phone, q.customer.email)) throw notFound;
    return res.json({ kind: 'quotation', ref: q.code, title: q.title, status: q.status, token: q.token, validUntil: q.validUntil });
  }
  throw notFound;
}));

const quoteInclude = { customer: { select: { name: true } }, lines: { select: { description: true, quantity: true, unitPrice: true } }, order: { select: { code: true } } };

/** A quotation by its secret link (sent to the customer). */
r.get('/quotations/:token', trackLimiter, ah(async (req, res) => {
  const q = await prisma.quotation.findUnique({ where: { token: req.params.token.slice(0, 40) }, include: quoteInclude });
  if (!q || q.status === 'DRAFT') throw new HttpError(404, 'This quotation link is not valid');
  const { token: _t, customerId: _c, requestId: _r, ...rest } = q;
  res.json({ ...rest, ...quoteTotals(q) });
}));

r.post('/quotations/:token/decision', formLimiter, ah(async (req, res) => {
  const d = z.object({ decision: z.enum(['APPROVED', 'REJECTED']), name: text(2, 120), note: z.string().max(500).default('') }).parse(req.body);
  const q = await prisma.quotation.findUnique({ where: { token: req.params.token.slice(0, 40) } });
  if (!q || q.status === 'DRAFT') throw new HttpError(404, 'This quotation link is not valid');
  if (d.decision === 'REJECTED') {
    const done = await prisma.quotation.updateMany({ where: { id: q.id, status: 'SENT' }, data: { status: 'REJECTED', decidedAt: new Date(), decidedBy: d.name, notes: d.note ? `${q.notes}\nCustomer: ${d.note}`.trim() : q.notes } });
    if (done.count === 0) throw new HttpError(400, 'This quotation was already answered');
    notify({ module: 'orders' }, `${q.code} was declined by ${d.name}`, { body: d.note, link: '/admin/quotations', isDemo: q.isDemo });
    return res.json({ ok: true, status: 'REJECTED' });
  }
  const order = await prisma.$transaction((tx) => approveQuotation(tx, q.id, d.name));
  res.status(201).json({ ok: true, status: 'APPROVED', order: order.code });
}));

/** Anyone can check that a Damario’s certificate is genuine. */
r.get('/certificates/:no', trackLimiter, ah(async (req, res) => {
  const e = await prisma.enrollment.findUnique({ where: { certificateNo: req.params.no.toUpperCase().slice(0, 40) }, include: { student: { select: { name: true } }, class: { include: { course: { select: { name: true, duration: true } } } } } });
  if (!e) throw new HttpError(404, 'No certificate with this number');
  res.json({ certificateNo: e.certificateNo, name: e.student.name, course: e.class.course.name, duration: e.class.course.duration, date: e.certificateDate, result: e.result });
}));

export default r;
