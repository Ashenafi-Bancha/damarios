/**
 * The business workflow shared by the admin, the website and the demo data:
 * quotation → sales order → production order → materials → stages → quality → finished goods → dispatch → finance.
 *
 * Every step runs inside the caller's database transaction, checks the step is allowed from the current state,
 * and records what happened (order timeline, notifications), so the same rules apply wherever a step starts.
 */
import { Prisma, type ProdStage, type QcStage } from '@prisma/client';
import { HttpError } from './http';
import { nextCode, ORDER_CODE, productionCode, shipmentCode, invoiceCode } from './codes';
import { notify } from './notify';

export type Tx = Prisma.TransactionClient;
const n = (v: unknown) => Number(v ?? 0);
const round2 = (v: number) => Math.round(v * 100) / 100;

// ───── Quotations ─────

export function quoteTotals(q: { taxRate: unknown; discount: unknown; lines: { quantity: number; unitPrice: unknown }[] }) {
  const subtotal = round2(q.lines.reduce((s, l) => s + l.quantity * n(l.unitPrice), 0));
  const discount = Math.min(subtotal, n(q.discount));
  const taxable = subtotal - discount;
  const tax = round2((taxable * n(q.taxRate)) / 100);
  return { subtotal, discount, tax, total: round2(taxable + tax), quantity: q.lines.reduce((s, l) => s + l.quantity, 0) };
}

/** The customer (or staff on their behalf) approves a quotation: it becomes a confirmed sales order. */
export async function approveQuotation(tx: Tx, quotationId: string, decidedBy: string) {
  const q = await tx.quotation.findUniqueOrThrow({ where: { id: quotationId }, include: { lines: true, customer: true } });
  if (q.status === 'APPROVED' && q.orderId) return tx.order.findUniqueOrThrow({ where: { id: q.orderId } });
  if (q.status !== 'SENT') throw new HttpError(400, q.status === 'DRAFT' ? 'This quotation has not been sent to the customer yet' : `This quotation is ${q.status.toLowerCase()}`);
  if (q.validUntil && q.validUntil.getTime() < Date.now() - 86400000) throw new HttpError(400, 'This quotation has expired. Ask Damario’s for a new one.');
  // Claim it first, so two approvals at once create only one order.
  const claimed = await tx.quotation.updateMany({ where: { id: q.id, status: 'SENT' }, data: { status: 'APPROVED', decidedAt: new Date(), decidedBy } });
  if (claimed.count === 0) throw new HttpError(409, 'This quotation was just answered');
  const t = quoteTotals(q);
  const code = await nextCode(tx, ORDER_CODE);
  const order = await tx.order.create({
    data: {
      code, customerId: q.customerId, type: q.lines.length && q.lines[0].quantity >= 50 ? 'PRODUCTION' : 'CUSTOM_DESIGN', stage: 'CONFIRMED', source: 'QUOTATION',
      title: q.title, quantity: t.quantity, total: t.total, isDemo: q.isDemo,
      dueDate: new Date(Date.now() + q.leadDays * 86400000),
      contactName: q.customer.name, contactPhone: q.customer.phone, contactEmail: q.customer.email, deliveryAddress: q.customer.address,
      notes: q.notes,
      lines: { create: q.lines.map((l) => ({ productId: l.productId, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice })) },
      events: { create: [{ text: `Quotation ${q.code} approved by ${decidedBy}` }, { text: 'Sales order confirmed, waiting for production planning' }] },
    },
  });
  await tx.quotation.update({ where: { id: q.id }, data: { orderId: order.id } });
  if (q.requestId) await tx.request.update({ where: { id: q.requestId }, data: { status: 'CONVERTED', orderId: order.id } }).catch(() => undefined);
  await notify({ module: 'production' }, `New confirmed order ${order.code}: plan production`, { body: `${q.title} · ${t.quantity} pcs`, link: `/admin/manufacturing?order=${order.id}`, isDemo: q.isDemo, db: tx });
  await notify({ module: 'orders' }, `${q.code} approved by the customer`, { body: `Sales order ${order.code} created`, link: `/admin/orders?open=${order.id}`, isDemo: q.isDemo, db: tx });
  await notify({ customerId: q.customerId }, `Thank you. Your order ${order.code} is confirmed`, { body: 'We will keep you updated as it moves through production.', link: '/portal', isDemo: q.isDemo, db: tx });
  return order;
}

// ───── Production orders ─────

/** Creates a production order for a sales order line (or a stock run) and its stage rows. */
export async function createProductionOrder(tx: Tx, data: {
  orderId?: string | null; productId?: string | null; lineId: string; title: string; target: number; color?: string | null;
  sizes?: Record<string, number> | null; supervisor?: string | null; plannedStart?: Date | null; dueDate?: Date | null; isDemo?: boolean;
}, by: string) {
  const line = await tx.productionLine.findUnique({ where: { id: data.lineId } });
  if (!line) throw new HttpError(400, 'Choose a production line');
  if (data.sizes) {
    const sum = Object.values(data.sizes).reduce((s, v) => s + Number(v || 0), 0);
    if (sum && sum !== data.target) throw new HttpError(400, `The size breakdown adds up to ${sum}, not ${data.target}`);
  }
  let isDemo = !!data.isDemo;
  if (data.orderId) {
    const order = await tx.order.findUnique({ where: { id: data.orderId } });
    if (!order || order.stage === 'CANCELLED') throw new HttpError(400, 'The linked order is cancelled or no longer exists');
    if (['DELIVERED', 'DISPATCHED'].includes(order.stage)) throw new HttpError(400, 'This order has already been dispatched');
    isDemo = isDemo || order.isDemo;
  }
  const code = await nextCode(tx, productionCode());
  const wo = await tx.workOrder.create({
    data: {
      code, orderId: data.orderId ?? null, productId: data.productId ?? null, lineId: data.lineId, title: data.title, target: data.target, unit: 'pcs',
      color: data.color ?? null, sizes: data.sizes ?? undefined, supervisor: data.supervisor ?? null, plannedStart: data.plannedStart ?? null, dueDate: data.dueDate ?? null,
      stage: 'MATERIAL_PLANNING', isDemo,
      stages: { create: (['CUTTING', 'SEWING', 'FINISHING', 'PACKAGING'] as ProdStage[]).map((stage) => ({ stage })) },
    },
  });
  if (data.orderId) {
    const order = await tx.order.findUniqueOrThrow({ where: { id: data.orderId } });
    if (['NEW', 'QUOTED', 'CONFIRMED', 'SAMPLE'].includes(order.stage)) {
      await tx.order.update({ where: { id: order.id }, data: { stage: 'IN_PRODUCTION', events: { create: { text: `Production order ${code} planned on ${line.name} by ${by}` } } } });
      if (order.customerId) await notify({ customerId: order.customerId }, `Your order ${order.code} is now in production`, { link: '/portal', isDemo, db: tx });
    } else {
      await tx.orderEvent.create({ data: { orderId: order.id, text: `Production order ${code} planned on ${line.name} by ${by}` } });
    }
  }
  return wo;
}

/** Materials a production order needs (bill of materials × quantity) against what is available now. */
export async function materialPlan(tx: Tx, workOrderId: string) {
  const wo = await tx.workOrder.findUniqueOrThrow({ where: { id: workOrderId }, include: { product: { include: { materials: { include: { item: true } } } }, reservations: true } });
  const bom = wo.product?.materials ?? [];
  return bom.map((m) => {
    const required = round2(n(m.qtyPerUnit) * wo.target);
    const heldForThis = wo.reservations.filter((r) => r.itemId === m.itemId && r.status !== 'RELEASED').reduce((s, r) => s + n(r.quantity), 0);
    const available = round2(n(m.item.quantity) - n(m.item.reserved) + (wo.materialStatus === 'RESERVED' ? heldForThis : 0));
    const issued = wo.materialStatus === 'ISSUED';
    return {
      itemId: m.itemId, name: m.item.name, unit: m.item.unit, perPiece: n(m.qtyPerUnit), required, onHand: n(m.item.quantity), reserved: n(m.item.reserved),
      available, shortage: issued ? 0 : Math.max(0, round2(required - available)), unitCost: n(m.item.unitCost), cost: round2(required * n(m.item.unitCost)),
    };
  });
}

/** Holds the materials for a production order. Fails with the list of shortages if anything is missing. */
export async function reserveMaterials(tx: Tx, workOrderId: string, by: string) {
  const wo = await tx.workOrder.findUniqueOrThrow({ where: { id: workOrderId } });
  if (wo.materialStatus === 'RESERVED' || wo.materialStatus === 'ISSUED') throw new HttpError(400, 'Materials are already reserved for this order');
  const plan = await materialPlan(tx, workOrderId);
  if (!plan.length) throw new HttpError(400, 'This product has no bill of materials yet. Add one in Catalog → Bill of materials.');
  const short = plan.filter((p) => p.shortage > 0);
  if (short.length) {
    await tx.workOrder.update({ where: { id: wo.id }, data: { materialStatus: 'SHORTAGE', stage: 'MATERIAL_PLANNING' } });
    return { ok: false as const, short };
  }
  for (const p of plan) {
    // Conditional update: two orders can't reserve the same last metres.
    const done = await tx.$executeRaw`UPDATE "InventoryItem" SET reserved = reserved + ${p.required} WHERE id = ${p.itemId} AND quantity - reserved >= ${p.required}`;
    if (done === 0) throw new HttpError(409, `${p.name} was just taken by another order. Plan again.`);
    await tx.stockReservation.create({ data: { itemId: p.itemId, workOrderId: wo.id, quantity: p.required } });
  }
  await tx.workOrder.update({ where: { id: wo.id }, data: { materialStatus: 'RESERVED', stage: 'MATERIAL_ALLOCATION' } });
  if (wo.orderId) await tx.orderEvent.create({ data: { orderId: wo.orderId, text: `Materials reserved for ${wo.code} by ${by}` } });
  return { ok: true as const, short: [] };
}

/** Issues the reserved materials to the cutting room: stock goes down and the order can start cutting. */
export async function issueMaterials(tx: Tx, workOrderId: string, by: string) {
  const wo = await tx.workOrder.findUniqueOrThrow({ where: { id: workOrderId }, include: { reservations: { where: { status: 'RESERVED' }, include: { item: true } } } });
  if (wo.materialStatus !== 'RESERVED') throw new HttpError(400, 'Reserve the materials first');
  for (const r of wo.reservations) {
    const done = await tx.$executeRaw`UPDATE "InventoryItem" SET quantity = quantity - ${r.quantity}, reserved = reserved - ${r.quantity} WHERE id = ${r.itemId} AND quantity >= ${r.quantity}`;
    if (done === 0) throw new HttpError(409, `Not enough ${r.item.name} on hand to issue`);
    await tx.stockMovement.create({ data: { itemId: r.itemId, direction: 'OUT', kind: 'ISSUE', quantity: r.quantity, reference: `Issued to ${wo.code}`, isDemo: wo.isDemo } });
    await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'ISSUED' } });
  }
  await tx.workOrder.update({ where: { id: wo.id }, data: { materialStatus: 'ISSUED', stage: 'CUTTING', status: 'ON_TRACK', plannedStart: wo.plannedStart ?? new Date() } });
  if (wo.orderId) await tx.orderEvent.create({ data: { orderId: wo.orderId, text: `Materials issued to cutting for ${wo.code} by ${by}` } });
}

/** Gives back reserved (not yet issued) materials, e.g. when a production order is cancelled. */
export async function releaseMaterials(tx: Tx, workOrderId: string) {
  const held = await tx.stockReservation.findMany({ where: { workOrderId, status: 'RESERVED' } });
  for (const r of held) {
    await tx.$executeRaw`UPDATE "InventoryItem" SET reserved = GREATEST(0, reserved - ${r.quantity}) WHERE id = ${r.itemId}`;
    await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'RELEASED' } });
  }
}

const FLOOR_STAGES: ProdStage[] = ['CUTTING', 'SEWING', 'FINISHING', 'PACKAGING'];

/** How many good pieces can enter a stage: what the stage before passed (packaging: what passed final inspection). */
function stageLimit(wo: { target: number; accepted: number; stages: { stage: ProdStage; completed: number; rejected: number }[] }, stage: ProdStage) {
  const get = (s: ProdStage) => wo.stages.find((x) => x.stage === s);
  if (stage === 'CUTTING') return wo.target;
  if (stage === 'SEWING') return (get('CUTTING')?.completed ?? 0) - (get('CUTTING')?.rejected ?? 0);
  if (stage === 'FINISHING') return (get('SEWING')?.completed ?? 0) - (get('SEWING')?.rejected ?? 0);
  if (stage === 'PACKAGING') return wo.accepted;
  return 0;
}

/** Daily progress at a stage. Quantities can't run ahead of the stage before. */
export async function recordStage(tx: Tx, workOrderId: string, stage: ProdStage, quantity: number, rejected: number, note: string, by: string) {
  if (!FLOOR_STAGES.includes(stage)) throw new HttpError(400, 'Record cutting, sewing, finishing or packaging here; inspections go to Quality control');
  if (rejected > quantity) throw new HttpError(400, 'Rejected pieces can’t be more than the pieces recorded');
  const wo = await tx.workOrder.findUniqueOrThrow({ where: { id: workOrderId }, include: { stages: true } });
  if (wo.materialStatus !== 'ISSUED') throw new HttpError(400, 'Issue the materials to the cutting room before recording production');
  if (wo.status === 'DONE') throw new HttpError(400, 'This production order is finished');
  const row = wo.stages.find((s) => s.stage === stage);
  const limit = stageLimit(wo, stage);
  const after = (row?.completed ?? 0) + quantity;
  if (after > limit) throw new HttpError(400, `Only ${Math.max(0, limit - (row?.completed ?? 0))} more pieces can enter ${stage.toLowerCase()} (${stage === 'PACKAGING' ? 'passed final inspection' : 'finished at the stage before'})`);
  await tx.workStage.upsert({
    where: { workOrderId_stage: { workOrderId, stage } },
    update: { completed: { increment: quantity }, rejected: { increment: rejected } },
    create: { workOrderId, stage, completed: quantity, rejected },
  });
  await tx.stageEntry.create({ data: { workOrderId, stage, quantity, rejected, note, recordedBy: by } });
  const order = ['CUTTING', 'SEWING', 'FINISHING', 'QUALITY_CONTROL', 'PACKAGING', 'FINISHED_GOODS', 'DISPATCHED'] as ProdStage[];
  const nextStage = stage === 'FINISHING' ? 'QUALITY_CONTROL' : stage;
  const furthest = order.indexOf(nextStage) > order.indexOf(wo.stage) ? nextStage : wo.stage;
  const late = wo.dueDate && wo.dueDate.getTime() < Date.now();
  await tx.workOrder.update({
    where: { id: wo.id },
    data: { stage: furthest, rejected: { increment: rejected }, done: stage === 'PACKAGING' ? { increment: quantity - rejected } : undefined, status: late ? 'BEHIND' : 'ON_TRACK' },
  });
}

/** A quality inspection. A final inspection releases accepted pieces to packaging. */
export async function recordInspection(tx: Tx, workOrderId: string, d: { stage: QcStage; inspected: number; accepted: number; rejected: number }) {
  if (d.accepted + d.rejected !== d.inspected) throw new HttpError(400, 'Accepted plus rejected must equal the pieces inspected');
  const wo = await tx.workOrder.findUniqueOrThrow({ where: { id: workOrderId }, include: { stages: true, inspections: { where: { stage: 'FINAL' } } } });
  if (d.stage === 'FINAL') {
    const finished = wo.stages.find((s) => s.stage === 'FINISHING');
    const ready = (finished?.completed ?? 0) - (finished?.rejected ?? 0);
    const already = wo.inspections.reduce((s, i) => s + i.inspected, 0);
    // Reworked pieces come back for inspection, so rejected ones can be inspected again.
    const reworkBack = wo.inspections.filter((i) => i.rework === 'DONE').reduce((s, i) => s + i.rejected, 0);
    if (d.inspected > ready - already + reworkBack) throw new HttpError(400, `Only ${Math.max(0, ready - already + reworkBack)} finished pieces are waiting for final inspection`);
    await tx.workOrder.update({ where: { id: wo.id }, data: { accepted: { increment: d.accepted }, rejected: { increment: d.rejected }, stage: wo.stage === 'QUALITY_CONTROL' || wo.stage === 'FINISHING' ? 'PACKAGING' : wo.stage } });
  } else if (d.rejected) {
    await tx.workOrder.update({ where: { id: wo.id }, data: { rejected: { increment: d.rejected } } });
  }
  return wo;
}

/** Registers packed, inspected pieces as finished goods. When the whole order is in, it is ready for dispatch. */
export async function registerFinishedGoods(tx: Tx, workOrderId: string, quantity: number, by: string) {
  const wo = await tx.workOrder.findUniqueOrThrow({ where: { id: workOrderId }, include: { stages: true, order: true, product: true } });
  const packed = (wo.stages.find((s) => s.stage === 'PACKAGING')?.completed ?? 0) - (wo.stages.find((s) => s.stage === 'PACKAGING')?.rejected ?? 0);
  if (quantity > packed - wo.registered) throw new HttpError(400, `Only ${Math.max(0, packed - wo.registered)} packed pieces are waiting to be registered`);
  const registered = wo.registered + quantity;
  const complete = registered >= wo.target;
  await tx.workOrder.update({ where: { id: wo.id }, data: { registered, stage: complete ? 'FINISHED_GOODS' : wo.stage, status: complete ? 'DONE' : wo.status } });
  if (wo.productId) {
    // Pieces made for a customer's order are held for that order; stock runs go straight on sale.
    await tx.product.update({ where: { id: wo.productId }, data: { stock: { increment: quantity }, reserved: wo.orderId ? { increment: quantity } : undefined } });
  }
  if (wo.orderId && wo.order) {
    await tx.orderEvent.create({ data: { orderId: wo.orderId, text: `${quantity} finished pieces of ${wo.code} registered in the warehouse by ${by}` } });
    const open = await tx.workOrder.count({ where: { orderId: wo.orderId, status: { not: 'DONE' } } });
    if (open === 0 && ['IN_PRODUCTION', 'QUALITY_CHECK', 'CONFIRMED'].includes(wo.order.stage)) {
      await tx.order.update({ where: { id: wo.orderId }, data: { stage: 'READY', events: { create: { text: 'All pieces passed quality control and are ready for dispatch' } } } });
      await notify({ module: 'dispatch' }, `Order ${wo.order.code} is ready for dispatch`, { link: '/admin/dispatch', isDemo: wo.isDemo, db: tx });
      if (wo.order.customerId) await notify({ customerId: wo.order.customerId }, `Your order ${wo.order.code} has passed quality control and is ready`, { link: '/portal', isDemo: wo.isDemo, db: tx });
    }
  }
}

// ───── Shop orders ─────

/** Holds finished goods for a shop order. Returns false if there aren't enough free pieces. */
export async function reserveProduct(tx: Tx, productId: string, quantity: number) {
  const done = await tx.$executeRaw`UPDATE "Product" SET reserved = reserved + ${quantity} WHERE id = ${productId} AND stock - reserved >= ${quantity}`;
  return done > 0;
}

/** Gives back finished goods held for an order that was cancelled. */
export async function releaseOrderStock(tx: Tx, orderId: string) {
  const lines = await tx.orderLine.findMany({ where: { orderId, fromStock: true, productId: { not: null } } });
  for (const l of lines) await tx.$executeRaw`UPDATE "Product" SET reserved = GREATEST(0, reserved - ${l.quantity}) WHERE id = ${l.productId}`;
  // Pieces made for this order go back on general sale.
  const made = await tx.workOrder.findMany({ where: { orderId, productId: { not: null }, registered: { gt: 0 } } });
  for (const w of made) await tx.$executeRaw`UPDATE "Product" SET reserved = GREATEST(0, reserved - ${w.registered}) WHERE id = ${w.productId}`;
}

// ───── Dispatch ─────

export async function createShipment(tx: Tx, orderId: string, d: { quantity: number; packages: number; carrier: string; address: string; notes: string }, by: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { shipments: { where: { status: { not: 'RETURNED' } } } } });
  if (!['READY', 'DISPATCHED', 'CONFIRMED'].includes(order.stage)) throw new HttpError(400, order.stage === 'IN_PRODUCTION' ? 'This order is still in production' : `Orders that are ${order.stage.toLowerCase().replace('_', ' ')} can’t be dispatched`);
  const shipped = order.shipments.reduce((s, x) => s + x.quantity, 0);
  if (d.quantity > order.quantity - shipped) throw new HttpError(400, `Only ${order.quantity - shipped} pieces are left to ship`);
  const code = await nextCode(tx, shipmentCode());
  const s = await tx.shipment.create({ data: { code, orderId, ...d, address: d.address || order.deliveryAddress || '', isDemo: order.isDemo } });
  await tx.orderEvent.create({ data: { orderId, text: `Delivery note ${code} packed (${d.quantity} pcs, ${d.packages} packages) by ${by}` } });
  return s;
}

export async function advanceShipment(tx: Tx, shipmentId: string, status: 'DISPATCHED' | 'DELIVERED' | 'RETURNED', receivedBy: string | null, by: string) {
  const s = await tx.shipment.findUniqueOrThrow({ where: { id: shipmentId }, include: { order: { include: { lines: true, workOrders: true } } } });
  const allowed = { DISPATCHED: ['PACKED'], DELIVERED: ['DISPATCHED'], RETURNED: ['DISPATCHED', 'DELIVERED'] }[status];
  if (!allowed.includes(s.status)) throw new HttpError(400, `A ${s.status.toLowerCase()} shipment can’t be marked ${status.toLowerCase()}`);
  await tx.shipment.update({ where: { id: s.id }, data: { status, dispatchedAt: status === 'DISPATCHED' ? new Date() : undefined, deliveredAt: status === 'DELIVERED' ? new Date() : undefined, receivedBy: status === 'DELIVERED' ? receivedBy : undefined } });
  const o = s.order;
  if (status === 'DISPATCHED') {
    if (o.stage !== 'DISPATCHED') await tx.order.update({ where: { id: o.id }, data: { stage: 'DISPATCHED' } });
    await tx.orderEvent.create({ data: { orderId: o.id, text: `${s.code} dispatched${s.carrier ? ` with ${s.carrier}` : ''} by ${by}` } });
    if (o.customerId) await notify({ customerId: o.customerId }, `Your order ${o.code} is on its way`, { body: `Delivery note ${s.code}${s.carrier ? ` · ${s.carrier}` : ''}`, link: '/portal', isDemo: o.isDemo, db: tx });
  }
  if (status === 'DELIVERED') {
    await tx.orderEvent.create({ data: { orderId: o.id, text: `${s.code} delivered${receivedBy ? `, received by ${receivedBy}` : ''}` } });
    const delivered = await tx.shipment.aggregate({ where: { orderId: o.id, status: 'DELIVERED' }, _sum: { quantity: true } });
    if ((delivered._sum.quantity ?? 0) >= o.quantity) {
      await tx.order.update({ where: { id: o.id }, data: { stage: 'DELIVERED', events: { create: { text: 'Order fully delivered' } } } });
      // The finished goods leave the warehouse.
      for (const l of o.lines.filter((x) => x.fromStock && x.productId)) await tx.$executeRaw`UPDATE "Product" SET stock = GREATEST(0, stock - ${l.quantity}), reserved = GREATEST(0, reserved - ${l.quantity}) WHERE id = ${l.productId}`;
      for (const w of o.workOrders.filter((x) => x.productId && x.registered > 0)) await tx.$executeRaw`UPDATE "Product" SET stock = GREATEST(0, stock - ${w.registered}), reserved = GREATEST(0, reserved - ${w.registered}) WHERE id = ${w.productId}`;
      if (o.customerId) await notify({ customerId: o.customerId }, `Order ${o.code} delivered. Thank you for choosing Damario’s`, { link: '/portal', isDemo: o.isDemo, db: tx });
      await notify({ module: 'finance' }, `Order ${o.code} delivered: check the balance`, { link: '/admin/invoices', isDemo: o.isDemo, db: tx });
    }
  }
  if (status === 'RETURNED') await tx.orderEvent.create({ data: { orderId: o.id, text: `${s.code} returned, recorded by ${by}` } });
}

// ───── Finance ─────

/** Issues an invoice for an order: by default for everything not yet invoiced. VAT is included in the order total. */
export async function createInvoice(tx: Tx, orderId: string, amount: number | undefined, dueDays: number, notes: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { invoices: { where: { status: { not: 'VOID' } } } } });
  if (order.stage === 'CANCELLED') throw new HttpError(400, 'This order is cancelled');
  const invoiced = order.invoices.reduce((s, i) => s + n(i.total), 0);
  const left = round2(n(order.total) - invoiced);
  const total = round2(amount ?? left);
  if (total <= 0) throw new HttpError(400, 'Everything on this order has already been invoiced');
  if (total > left + 0.001) throw new HttpError(400, `Only ETB ${left.toLocaleString('en-US')} is left to invoice`);
  const tax = round2((total * 15) / 115);
  const code = await nextCode(tx, invoiceCode());
  const inv = await tx.invoice.create({ data: { code, orderId, customerId: order.customerId, subtotal: round2(total - tax), tax, total, dueDate: new Date(Date.now() + dueDays * 86400000), notes, isDemo: order.isDemo } });
  await tx.orderEvent.create({ data: { orderId, text: `Invoice ${code} issued for ETB ${total.toLocaleString('en-US')}` } });
  if (order.customerId) await notify({ customerId: order.customerId }, `Invoice ${code} for order ${order.code}`, { body: `ETB ${total.toLocaleString('en-US')}`, link: '/portal', isDemo: order.isDemo, db: tx });
  return inv;
}

/** Payments are made against the order; invoices are settled oldest first. */
export async function settleInvoices(tx: Tx, orderId: string) {
  const [paidRows, invoices] = await Promise.all([
    tx.transaction.aggregate({ where: { orderId, kind: 'INCOME' }, _sum: { amount: true } }),
    tx.invoice.findMany({ where: { orderId, status: { not: 'VOID' } }, orderBy: { createdAt: 'asc' } }),
  ]);
  let paid = n(paidRows._sum.amount);
  for (const inv of invoices) {
    const covered = paid + 0.001 >= n(inv.total);
    paid -= n(inv.total);
    const status = covered ? 'PAID' : 'ISSUED';
    if (inv.status !== status) await tx.invoice.update({ where: { id: inv.id }, data: { status } });
  }
}

/** Revenue, material cost and other direct costs of an order (for management). */
export async function orderCosting(tx: Tx, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: true, workOrders: { include: { reservations: { include: { item: true } }, product: { include: { materials: { include: { item: true } } } } } } },
  });
  const revenueExVat = round2(n(order.total) / 1.15);
  const material = round2(order.workOrders.reduce((s, w) => {
    const issued = w.reservations.filter((r) => r.status === 'ISSUED');
    if (issued.length) return s + issued.reduce((a, r) => a + n(r.quantity) * n(r.item.unitCost), 0);
    // Not issued yet: the planned cost from the bill of materials.
    return s + (w.product?.materials ?? []).reduce((a, m) => a + n(m.qtyPerUnit) * w.target * n(m.item.unitCost), 0);
  }, 0));
  const direct = round2(order.payments.filter((p) => p.kind === 'EXPENSE').reduce((s, p) => s + n(p.amount), 0));
  const paid = round2(order.payments.filter((p) => p.kind === 'INCOME').reduce((s, p) => s + n(p.amount), 0));
  const cost = round2(material + direct);
  return { revenue: n(order.total), revenueExVat, material, direct, cost, profit: round2(revenueExVat - cost), margin: revenueExVat ? Math.round(((revenueExVat - cost) / revenueExVat) * 1000) / 10 : 0, paid, balance: round2(Math.max(0, n(order.total) - paid)) };
}

/** Progress of a production order as a percentage, across cutting, sewing, finishing, inspection, packing and registration. */
export function productionProgress(wo: { target: number; accepted: number; registered: number; stages: { stage: ProdStage; completed: number }[] }) {
  if (!wo.target) return 0;
  const c = (s: ProdStage) => Math.min(wo.target, wo.stages.find((x) => x.stage === s)?.completed ?? 0);
  const parts = [c('CUTTING'), c('SEWING'), c('FINISHING'), Math.min(wo.target, wo.accepted), c('PACKAGING'), Math.min(wo.target, wo.registered)];
  return Math.round((parts.reduce((s, v) => s + v, 0) / (parts.length * wo.target)) * 100);
}
