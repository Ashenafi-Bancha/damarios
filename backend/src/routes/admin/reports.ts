import { Router, type Response } from 'express';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule, allowedModules } from '../../lib/auth';
import { productionProgress } from '../../lib/workflow';

/** Management overview and reports. Every figure is calculated from the records in the other modules. */
const r = Router();
const n = (v: unknown) => Number(v ?? 0);
const DAY = 86400000;

function monthKeys(count: number) {
  const out: { key: string; label: string; start: Date; end: Date }[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    out.push({ key: `${start.getFullYear()}-${start.getMonth() + 1}`, label: start.toLocaleString('en-US', { month: 'short' }), start, end });
  }
  return out;
}

/** The whole business on one screen. Sections the person can't open are left out. */
async function overview(modules: string[]) {
  const can = (m: string) => modules.includes(m);
  const months = monthKeys(6);
  const since = months[0].start;
  const out: Record<string, unknown> = {};

  if (can('orders') || can('reports') || can('dashboard')) {
    const [orders, quotes, inquiries, activeOrders] = await Promise.all([
      prisma.order.findMany({ where: { stage: { not: 'CANCELLED' } }, select: { id: true, total: true, createdAt: true, stage: true, source: true, lines: { select: { description: true, quantity: true, productId: true } } } }),
      prisma.quotation.findMany({ where: { status: { in: ['DRAFT', 'SENT'] } }, include: { lines: true } }),
      prisma.request.count({ where: { status: 'NEW' } }),
      prisma.order.groupBy({ by: ['stage'], where: { stage: { notIn: ['CANCELLED'] } }, _count: true }),
    ]);
    const confirmed = orders.filter((o) => !['NEW', 'QUOTED'].includes(o.stage));
    const top: Record<string, number> = {};
    for (const o of confirmed) for (const l of o.lines) top[l.description] = (top[l.description] ?? 0) + l.quantity;
    out.sales = {
      totalSales: confirmed.reduce((s, o) => s + n(o.total), 0),
      confirmedOrders: confirmed.length,
      openOrders: orders.filter((o) => !['DELIVERED'].includes(o.stage)).length,
      pendingQuotations: quotes.length,
      pendingQuoteValue: quotes.reduce((s, q) => s + q.lines.reduce((a, l) => a + l.quantity * n(l.unitPrice), 0) * 1.15, 0),
      newInquiries: inquiries,
      shopOrders: orders.filter((o) => o.source === 'WEB_SHOP').length,
      byStage: ['NEW', 'QUOTED', 'CONFIRMED', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY', 'DISPATCHED', 'DELIVERED'].map((s) => ({ stage: s, count: activeOrders.find((x) => x.stage === s)?._count ?? 0 })),
      monthly: months.map((m) => ({ label: m.label, value: confirmed.filter((o) => o.createdAt >= m.start && o.createdAt < m.end).reduce((s, o) => s + n(o.total), 0) })),
      topProducts: Object.entries(top).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5),
    };
  }

  if (can('production') || can('reports') || can('dashboard')) {
    const [wos, entries] = await Promise.all([
      prisma.workOrder.findMany({ where: { code: { not: null } }, include: { stages: true, order: { select: { code: true } } } }),
      prisma.stageEntry.findMany({ where: { createdAt: { gte: new Date(Date.now() - 14 * DAY) } } }),
    ]);
    const active = wos.filter((w) => w.status !== 'DONE');
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * DAY); d.setHours(0, 0, 0, 0); return d; });
    out.production = {
      active: active.length,
      delayed: active.filter((w) => w.dueDate && w.dueDate.getTime() < Date.now()).length,
      shortage: active.filter((w) => w.materialStatus === 'SHORTAGE').length,
      avgProgress: active.length ? Math.round(active.reduce((s, w) => s + productionProgress(w), 0) / active.length) : 0,
      piecesTarget: active.reduce((s, w) => s + w.target, 0),
      piecesDone: wos.reduce((s, w) => s + w.registered, 0),
      output: days.map((d) => ({ label: d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }), sewing: entries.filter((e) => e.stage === 'SEWING' && e.createdAt >= d && e.createdAt.getTime() < d.getTime() + DAY).reduce((s, e) => s + e.quantity, 0), packed: entries.filter((e) => e.stage === 'PACKAGING' && e.createdAt >= d && e.createdAt.getTime() < d.getTime() + DAY).reduce((s, e) => s + e.quantity, 0) })),
      orders: active.slice(0, 6).map((w) => ({ id: w.id, code: w.code, title: w.title, order: w.order?.code, stage: w.stage, progress: productionProgress(w), late: !!w.dueDate && w.dueDate.getTime() < Date.now() })),
    };
  }

  if (can('inventory') || can('reports') || can('dashboard')) {
    const [items, products] = await Promise.all([prisma.inventoryItem.findMany(), prisma.product.findMany({ where: { division: 'GARMENT' } })]);
    out.inventory = {
      materialValue: items.reduce((s, i) => s + n(i.quantity) * n(i.unitCost), 0),
      finishedValue: products.reduce((s, p) => s + p.stock * n(p.price), 0),
      finishedPieces: products.reduce((s, p) => s + p.stock, 0),
      lowStock: items.filter((i) => n(i.quantity) - n(i.reserved) < n(i.minLevel)).map((i) => ({ id: i.id, name: i.name, available: n(i.quantity) - n(i.reserved), unit: i.unit, min: n(i.minLevel) })),
      reservedValue: items.reduce((s, i) => s + n(i.reserved) * n(i.unitCost), 0),
    };
  }

  if (can('quality') || can('reports') || can('dashboard')) {
    const ins = await prisma.inspection.findMany({ where: { createdAt: { gte: since } } });
    const inspected = ins.reduce((s, i) => s + i.inspected, 0);
    const rejected = ins.reduce((s, i) => s + i.rejected, 0);
    out.quality = { inspections: ins.length, inspected, rejected, rate: inspected ? Math.round((rejected / inspected) * 1000) / 10 : 0, pendingRework: ins.filter((i) => i.rework === 'PENDING').length };
  }

  if (can('finance') || can('reports') || can('dashboard')) {
    const [txs, invoices, orders, pos] = await Promise.all([
      prisma.transaction.findMany({ where: { date: { gte: since } } }),
      prisma.invoice.findMany({ where: { status: 'ISSUED' } }),
      prisma.order.findMany({ where: { stage: { not: 'CANCELLED' } }, include: { payments: true } }),
      prisma.purchaseOrder.findMany({ where: { status: { in: ['PARTIAL', 'RECEIVED'] } }, include: { lines: true } }),
    ]);
    const income = txs.filter((t) => t.kind === 'INCOME');
    const expense = txs.filter((t) => t.kind === 'EXPENSE');
    const byCat: Record<string, number> = {};
    for (const t of expense) byCat[t.category] = (byCat[t.category] ?? 0) + n(t.amount);
    out.finance = {
      income: income.reduce((s, t) => s + n(t.amount), 0),
      expense: expense.reduce((s, t) => s + n(t.amount), 0),
      monthly: months.map((m) => ({ label: m.label, income: income.filter((t) => t.date >= m.start && t.date < m.end).reduce((s, t) => s + n(t.amount), 0), expense: expense.filter((t) => t.date >= m.start && t.date < m.end).reduce((s, t) => s + n(t.amount), 0) })),
      receivable: orders.reduce((s, o) => s + Math.max(0, n(o.total) - o.payments.filter((p) => p.kind === 'INCOME').reduce((a, p) => a + n(p.amount), 0)), 0),
      payable: pos.reduce((s, p) => s + Math.max(0, p.lines.reduce((a, l) => a + n(l.received) * n(l.unitCost), 0) - n(p.paid)), 0),
      openInvoices: invoices.length,
      overdueInvoices: invoices.filter((i) => i.dueDate && i.dueDate.getTime() < Date.now()).length,
      productionCost: expense.filter((t) => t.category === 'Materials').reduce((s, t) => s + n(t.amount), 0),
      expensesByCategory: Object.entries(byCat).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount).slice(0, 6),
    };
  }

  if (can('training') || can('reports') || can('dashboard')) {
    const [apps, active, grads, employed] = await Promise.all([
      prisma.trainingApplication.groupBy({ by: ['status'], _count: true }),
      prisma.enrollment.count({ where: { status: 'ENROLLED' } }),
      prisma.student.count({ where: { enrollments: { some: { certificateNo: { not: null } } } } }),
      prisma.student.count({ where: { enrollments: { some: { certificateNo: { not: null } } }, employmentStatus: { in: ['EMPLOYED', 'SELF_EMPLOYED'] } } }),
    ]);
    const a = (s: string) => apps.find((x) => x.status === s)?._count ?? 0;
    out.training = { applications: a('NEW') + a('ACCEPTED') + a('REJECTED'), newApplications: a('NEW'), accepted: a('ACCEPTED'), activeTrainees: active, graduates: grads, employed, employmentRate: grads ? Math.round((employed / grads) * 100) : 0 };
  }

  if (can('employees') || can('reports') || can('dashboard')) {
    const staff = await prisma.employee.findMany({ where: { active: true }, select: { department: true } });
    const byDept: Record<string, number> = {};
    for (const s of staff) byDept[s.department] = (byDept[s.department] ?? 0) + 1;
    out.people = { staff: staff.length, byDepartment: Object.entries(byDept).map(([department, count]) => ({ department, count })) };
  }

  out.activity = await prisma.activityLog.findMany({ include: { user: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 10 });
  out.demoRecords = await prisma.order.count({ where: { isDemo: true } });
  return out;
}

r.get('/overview', requireModule('dashboard'), ah(async (req, res) => { res.json(await overview(await allowedModules(req.user!.role))); }));
r.get('/full', requireModule('reports'), ah(async (_req, res) => { res.json(await overview(['orders', 'production', 'inventory', 'quality', 'finance', 'training', 'employees', 'reports'])); }));

// ───── Exports (CSV opens in Excel) ─────

function csv(res: Response, name: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    // Cells that start like a formula are quoted with a leading apostrophe so Excel shows them as text.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="damarios-${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n'));
}

const EXPORTS: Record<string, { module: string; run: (res: Response) => Promise<void> }> = {
  orders: { module: 'orders', run: async (res) => {
    const rows = await prisma.order.findMany({ include: { customer: true, payments: true }, orderBy: { createdAt: 'desc' } });
    csv(res, 'orders', ['Order', 'Date', 'Customer', 'Title', 'Stage', 'Quantity', 'Total (ETB)', 'Paid (ETB)', 'Due date', 'Demo'], rows.map((o) => [o.code, o.createdAt.toISOString().slice(0, 10), o.customer?.name, o.title, o.stage, o.quantity, n(o.total), o.payments.filter((p) => p.kind === 'INCOME').reduce((s, p) => s + n(p.amount), 0), o.dueDate?.toISOString().slice(0, 10), o.isDemo ? 'yes' : '']));
  } },
  quotations: { module: 'orders', run: async (res) => {
    const rows = await prisma.quotation.findMany({ include: { customer: true, lines: true }, orderBy: { createdAt: 'desc' } });
    csv(res, 'quotations', ['Quotation', 'Date', 'Customer', 'Title', 'Status', 'Pieces', 'Subtotal (ETB)', 'Valid until'], rows.map((q) => [q.code, q.createdAt.toISOString().slice(0, 10), q.customer.name, q.title, q.status, q.lines.reduce((s, l) => s + l.quantity, 0), q.lines.reduce((s, l) => s + l.quantity * n(l.unitPrice), 0), q.validUntil?.toISOString().slice(0, 10)]));
  } },
  production: { module: 'production', run: async (res) => {
    const rows = await prisma.workOrder.findMany({ where: { code: { not: null } }, include: { stages: true, line: true, order: true }, orderBy: { createdAt: 'desc' } });
    csv(res, 'production', ['Production order', 'Sales order', 'Title', 'Line', 'Supervisor', 'Target', 'Cut', 'Sewn', 'Finished', 'Accepted', 'Packed', 'Registered', 'Rejected', 'Progress %', 'Stage', 'Due'], rows.map((w) => {
      const c = (s: string) => w.stages.find((x) => x.stage === s)?.completed ?? 0;
      return [w.code, w.order?.code, w.title, w.line.name, w.supervisor, w.target, c('CUTTING'), c('SEWING'), c('FINISHING'), w.accepted, c('PACKAGING'), w.registered, w.rejected, productionProgress(w), w.stage, w.dueDate?.toISOString().slice(0, 10)];
    }));
  } },
  inventory: { module: 'inventory', run: async (res) => {
    const rows = await prisma.inventoryItem.findMany({ include: { supplier: true }, orderBy: { name: 'asc' } });
    csv(res, 'inventory', ['Code', 'Material', 'Category', 'Warehouse', 'On hand', 'Reserved', 'Available', 'Unit', 'Reorder level', 'Unit cost (ETB)', 'Value (ETB)', 'Supplier'], rows.map((i) => [i.code, i.name, i.category, i.warehouse, n(i.quantity), n(i.reserved), n(i.quantity) - n(i.reserved), i.unit, n(i.minLevel), n(i.unitCost), n(i.quantity) * n(i.unitCost), i.supplier?.name]));
  } },
  quality: { module: 'quality', run: async (res) => {
    const rows = await prisma.inspection.findMany({ include: { workOrder: true }, orderBy: { createdAt: 'desc' } });
    csv(res, 'quality', ['Inspection', 'Date', 'Production order', 'Stage', 'Inspected', 'Accepted', 'Rejected', 'Defect', 'Corrective action', 'Rework', 'Inspector'], rows.map((i) => [i.code, i.createdAt.toISOString().slice(0, 10), i.workOrder.code, i.stage, i.inspected, i.accepted, i.rejected, i.defectType, i.correctiveAction, i.rework, i.inspector]));
  } },
  finance: { module: 'finance', run: async (res) => {
    const rows = await prisma.transaction.findMany({ orderBy: { date: 'desc' } });
    csv(res, 'finance', ['Date', 'Kind', 'Category', 'Amount (ETB)', 'Method', 'Source', 'Description'], rows.map((t) => [t.date.toISOString().slice(0, 10), t.kind, t.category, n(t.amount), t.method, t.source, t.description]));
  } },
  invoices: { module: 'finance', run: async (res) => {
    const rows = await prisma.invoice.findMany({ include: { order: true, customer: true }, orderBy: { createdAt: 'desc' } });
    csv(res, 'invoices', ['Invoice', 'Date', 'Order', 'Customer', 'Subtotal', 'VAT', 'Total', 'Status', 'Due'], rows.map((i) => [i.code, i.createdAt.toISOString().slice(0, 10), i.order.code, i.customer?.name, n(i.subtotal), n(i.tax), n(i.total), i.status, i.dueDate?.toISOString().slice(0, 10)]));
  } },
  training: { module: 'training', run: async (res) => {
    const rows = await prisma.enrollment.findMany({ include: { student: true, class: { include: { course: true } }, payments: true }, orderBy: { createdAt: 'desc' } });
    csv(res, 'training', ['Student', 'Code', 'Phone', 'Course', 'Class', 'Status', 'Fee', 'Paid', 'Attendance %', 'Result', 'Certificate', 'Employment'], rows.map((e) => [e.student.name, e.student.code, e.student.phone, e.class.course.name, e.class.name, e.status, n(e.fee), e.payments.reduce((s, p) => s + n(p.amount), 0), e.attendancePct, e.result, e.certificateNo, e.student.employmentStatus]));
  } },
  employees: { module: 'employees', run: async (res) => {
    const rows = await prisma.employee.findMany({ orderBy: { code: 'asc' } });
    csv(res, 'employees', ['Code', 'Name', 'Role', 'Department', 'Pay type', 'Rate (ETB)', 'Contract', 'Contract end', 'Joined', 'Active'], rows.map((e) => [e.code, e.name, e.role, e.department, e.payType, n(e.rate), e.contractType, e.contractEnd?.toISOString().slice(0, 10), e.joinedAt.toISOString().slice(0, 10), e.active ? 'yes' : 'no']));
  } },
};

r.get('/export/:kind', ah(async (req, res) => {
  const ex = EXPORTS[req.params.kind];
  if (!ex) throw new HttpError(404, 'Unknown report');
  const modules = await allowedModules(req.user!.role);
  if (!modules.includes(ex.module) && !modules.includes('reports')) throw new HttpError(403, 'Your role cannot open this report');
  await ex.run(res);
}));

export default r;
