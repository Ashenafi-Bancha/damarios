/**
 * Demonstration data: an illustrative set of linked records for presenting the platform.
 * Every record is marked isDemo, every customer and supplier name ends in "(demo)", and "Remove demo data"
 * deletes exactly these records (and what was made from them), never real data.
 *
 * The scenarios are run through the real workflow (lib/workflow.ts), so the records are connected the same way
 * real ones will be:
 *   A. A hotel orders 500 uniforms: inquiry → quotation → approval → production orders → fabric shortage →
 *      purchase request → purchase order → goods received → materials issued → cutting, sewing, finishing →
 *      inspections with rework → packing → finished goods → delivery → invoices and payments → costing.
 *   B. A young applicant: application → acceptance → enrollment → attendance → assessments → certificate →
 *      graduate profile → job placement.
 * Plus orders at every other stage, so each dashboard has something to show.
 */
import bcrypt from 'bcryptjs';
import type { PrismaClient, Role } from '@prisma/client';
import { DEFAULT_PERMISSIONS } from './modules';
import { nextCode, ORDER_CODE, inquiryCode, applicationCode, quotationCode, studentCode, certificateCode, purchaseOrderCode, purchaseRequestCode, receiptCode, inspectionCode, assetCode, EMPLOYEE_CODE } from './codes';
import {
  approveQuotation, createProductionOrder, reserveMaterials, issueMaterials, recordStage, recordInspection, registerFinishedGoods,
  createShipment, advanceShipment, createInvoice, settleInvoices, type Tx,
} from './workflow';

const DAY = 86400000;
const ago = (days: number, hour = 10) => { const d = new Date(Date.now() - days * DAY); d.setHours(hour, 0, 0, 0); return d; };
const ahead = (days: number) => new Date(Date.now() + days * DAY);
const dateOnly = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));

/** Safe, shared demo password. The accounts exist only while demo data is loaded. */
export const DEMO_PASSWORD = 'Demo@2026';
export const DEMO_ACCOUNTS: { email: string; name: string; role: Role; title: string; start: string }[] = [
  { email: 'gm@demo.damarios.test', name: 'Hanna Tesfaye (demo)', role: 'GENERAL_MANAGER', title: 'General Manager', start: '/admin' },
  { email: 'sales.manager@demo.damarios.test', name: 'Dawit Bekele (demo)', role: 'SALES_MANAGER', title: 'Sales Manager', start: '/admin/quotations' },
  { email: 'sales@demo.damarios.test', name: 'Selam Girma (demo)', role: 'SALES_OFFICER', title: 'Sales Officer', start: '/admin/orders?tab=requests' },
  { email: 'production@demo.damarios.test', name: 'Mulugeta Abebe (demo)', role: 'PRODUCTION_MANAGER', title: 'Production Manager', start: '/admin/manufacturing' },
  { email: 'supervisor@demo.damarios.test', name: 'Almaz Kebede (demo)', role: 'PRODUCTION_SUPERVISOR', title: 'Production Supervisor', start: '/admin/manufacturing' },
  { email: 'inventory@demo.damarios.test', name: 'Yonas Haile (demo)', role: 'INVENTORY_MANAGER', title: 'Inventory Manager', start: '/admin/inventory' },
  { email: 'procurement@demo.damarios.test', name: 'Rahel Mengistu (demo)', role: 'PROCUREMENT_OFFICER', title: 'Procurement Officer', start: '/admin/procurement' },
  { email: 'quality@demo.damarios.test', name: 'Bereket Alemu (demo)', role: 'QUALITY_CONTROLLER', title: 'Quality Controller', start: '/admin/quality' },
  { email: 'finance@demo.damarios.test', name: 'Meseret Tadesse (demo)', role: 'FINANCE_OFFICER', title: 'Finance Officer', start: '/admin/finance' },
  { email: 'hr@demo.damarios.test', name: 'Kalkidan Assefa (demo)', role: 'HR_MANAGER', title: 'HR Manager', start: '/admin/employees' },
  { email: 'training@demo.damarios.test', name: 'Senait Wolde (demo)', role: 'TRAINING_MANAGER', title: 'Training Manager', start: '/admin/training' },
  { email: 'trainer@demo.damarios.test', name: 'Eyerusalem Daka (demo)', role: 'TRAINER', title: 'Trainer', start: '/admin/classroom' },
  { email: 'warehouse@demo.damarios.test', name: 'Tesfaye Lemma (demo)', role: 'WAREHOUSE_OFFICER', title: 'Warehouse Officer', start: '/admin/dispatch' },
  { email: 'customer@demo.damarios.test', name: 'Ajora Falls Hotel (demo)', role: 'CUSTOMER', title: 'Customer (hotel)', start: '/portal' },
  { email: 'student@demo.damarios.test', name: 'Tigist Alemayehu (demo)', role: 'STUDENT', title: 'Student / graduate', start: '/portal' },
];

type Db = PrismaClient;

/** Deletes every demonstration record, children first. Real records are never touched. */
export async function clearDemo(db: Db) {
  const demoOrders = (await db.order.findMany({ where: { isDemo: true }, select: { id: true } })).map((o) => o.id);
  const demoPOs = (await db.purchaseOrder.findMany({ where: { isDemo: true }, select: { id: true } })).map((p) => p.id);
  const demoStudents = (await db.student.findMany({ where: { isDemo: true }, select: { id: true } })).map((s) => s.id);
  const demoClasses = (await db.trainingClass.findMany({ where: { isDemo: true }, select: { id: true } })).map((c) => c.id);
  const demoEmployees = (await db.employee.findMany({ where: { isDemo: true }, select: { id: true } })).map((e) => e.id);
  const demoItems = (await db.inventoryItem.findMany({ where: { isDemo: true }, select: { id: true } })).map((i) => i.id);
  const demoProducts = (await db.product.findMany({ where: { isDemo: true }, select: { id: true } })).map((p) => p.id);
  const enrollWhere = { OR: [{ studentId: { in: demoStudents } }, { classId: { in: demoClasses } }] };

  await db.$transaction([
    db.notification.deleteMany({ where: { isDemo: true } }),
    db.transaction.deleteMany({ where: { OR: [{ isDemo: true }, { orderId: { in: demoOrders } }, { purchaseOrderId: { in: demoPOs } }] } }),
    db.shipment.deleteMany({ where: { orderId: { in: demoOrders } } }),
    db.invoice.deleteMany({ where: { orderId: { in: demoOrders } } }),
    db.purchaseRequest.deleteMany({ where: { OR: [{ isDemo: true }, { itemId: { in: demoItems } }] } }),
    db.purchaseOrder.deleteMany({ where: { id: { in: demoPOs } } }),
    db.outputLog.deleteMany({ where: { OR: [{ employeeId: { in: demoEmployees } }, { workOrder: { isDemo: true } }] } }),
    db.stockReservation.deleteMany({ where: { OR: [{ itemId: { in: demoItems } }, { workOrder: { isDemo: true } }] } }),
    db.workOrder.deleteMany({ where: { OR: [{ isDemo: true }, { orderId: { in: demoOrders } }] } }),
    db.quotation.deleteMany({ where: { OR: [{ isDemo: true }, { orderId: { in: demoOrders } }, { customer: { isDemo: true } }] } }),
    db.placement.deleteMany({ where: { OR: [{ isDemo: true }, { studentId: { in: demoStudents } }] } }),
    db.request.deleteMany({ where: { isDemo: true } }),
    db.order.deleteMany({ where: { id: { in: demoOrders } } }),
    db.stockMovement.deleteMany({ where: { OR: [{ isDemo: true }, { itemId: { in: demoItems } }] } }),
    db.productMaterial.deleteMany({ where: { OR: [{ productId: { in: demoProducts } }, { itemId: { in: demoItems } }] } }),
    db.purchaseOrderLine.deleteMany({ where: { itemId: { in: demoItems } } }),
    db.product.deleteMany({ where: { id: { in: demoProducts } } }),
    db.inventoryItem.deleteMany({ where: { id: { in: demoItems } } }),
    db.supplier.deleteMany({ where: { isDemo: true, purchaseOrders: { none: {} } } }),
    db.productionLine.deleteMany({ where: { isDemo: true, workOrders: { none: {} } } }),
    db.feePayment.deleteMany({ where: { enrollment: enrollWhere } }),
    db.enrollment.deleteMany({ where: enrollWhere }),
    db.trainingApplication.deleteMany({ where: { isDemo: true } }),
    db.user.deleteMany({ where: { isDemo: true } }),
    db.student.deleteMany({ where: { id: { in: demoStudents } } }),
    db.trainingClass.deleteMany({ where: { id: { in: demoClasses } } }),
    db.course.deleteMany({ where: { isDemo: true, classes: { none: {} } } }),
    db.payrollItem.deleteMany({ where: { employeeId: { in: demoEmployees } } }),
    db.employee.deleteMany({ where: { id: { in: demoEmployees } } }),
    db.asset.deleteMany({ where: { isDemo: true } }),
    db.customer.deleteMany({ where: { isDemo: true } }),
    db.newsPost.deleteMany({ where: { isDemo: true } }),
    db.setting.deleteMany({ where: { key: 'demo' } }),
  ]);
}

const run = <T>(db: Db, fn: (tx: Tx) => Promise<T>) => db.$transaction(fn, { timeout: 60_000, maxWait: 20_000 });

/** Loads the demonstration data (after removing any previous demo data). */
export async function loadDemo(db: Db) {
  await clearDemo(db);
  const by = 'Demo data';

  // ───── Permissions for the department roles (only where a role has none yet) ─────
  for (const [role, modules] of Object.entries(DEFAULT_PERMISSIONS)) {
    if ((await db.rolePermission.count({ where: { role: role as Role } })) > 0) continue;
    await db.rolePermission.createMany({ data: modules.map((module) => ({ role: role as Role, module })), skipDuplicates: true });
  }

  // ───── People ─────
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const staffAccounts = DEMO_ACCOUNTS.filter((a) => a.role !== 'CUSTOMER' && a.role !== 'STUDENT');
  const users: Record<string, { id: string; name: string }> = {};
  for (const a of staffAccounts) {
    users[a.role] = await db.user.upsert({ where: { email: a.email }, update: { name: a.name, role: a.role, isDemo: true, active: true, passwordHash: hash }, create: { email: a.email, name: a.name, role: a.role, passwordHash: hash, isDemo: true } });
  }
  const supervisor = users.PRODUCTION_SUPERVISOR.name;
  const inspector = users.QUALITY_CONTROLLER.name;

  const empData: [string, string, string, 'MONTHLY' | 'PIECE_RATE' | 'DAILY', number, string][] = [
    ['Almaz Kebede (demo)', 'Line supervisor', 'Production', 'MONTHLY', 14000, 'Permanent'],
    ['Abel Tilahun (demo)', 'Cutter', 'Production', 'PIECE_RATE', 6, 'Permanent'],
    ['Mekdes Yohannes (demo)', 'Machine operator', 'Production', 'PIECE_RATE', 5, 'Permanent'],
    ['Liya Samuel (demo)', 'Machine operator', 'Production', 'PIECE_RATE', 5, 'Fixed term'],
    ['Kidist Mamo (demo)', 'Machine operator', 'Production', 'PIECE_RATE', 5, 'Probation'],
    ['Biruk Desta (demo)', 'Finishing & pressing', 'Production', 'DAILY', 350, 'Fixed term'],
    ['Bereket Alemu (demo)', 'Quality controller', 'Quality', 'MONTHLY', 12000, 'Permanent'],
    ['Tesfaye Lemma (demo)', 'Storekeeper', 'Stores & dispatch', 'MONTHLY', 9000, 'Permanent'],
    ['Selam Girma (demo)', 'Sales officer', 'Sales', 'MONTHLY', 11000, 'Permanent'],
    ['Eyerusalem Daka (demo)', 'Trainer, garment production', 'Training', 'MONTHLY', 13000, 'Fixed term'],
    ['Meseret Tadesse (demo)', 'Finance officer', 'Finance', 'MONTHLY', 15000, 'Permanent'],
  ];
  const employees = [];
  for (const [name, role, department, payType, rate, contractType] of empData) {
    const code = await nextCode(db, EMPLOYEE_CODE);
    employees.push(await db.employee.create({ data: { code, name, role, department, payType, rate, contractType, contractEnd: contractType === 'Permanent' ? null : ahead(120 + employees.length * 20), joinedAt: ago(200 - employees.length * 7), isDemo: true } }));
  }
  // Attendance for the last working days.
  for (let d = 1; d <= 10; d++) {
    const day = ago(d);
    if (day.getDay() === 0) continue;
    await db.attendance.createMany({ data: employees.map((e, i) => ({ employeeId: e.id, date: dateOnly(day), status: (i + d) % 13 === 0 ? 'ABSENT' : (i + d) % 7 === 0 ? 'LATE' : 'PRESENT' })), skipDuplicates: true });
  }

  // ───── Suppliers and materials ─────
  const [sCotton, sFabric, sTrims, sPack] = await Promise.all([
    db.supplier.create({ data: { name: 'Sodo Cotton Traders (demo)', location: 'Wolaita Sodo', phone: '+251 900 000 101', supplies: 'Cotton and cotton-blend fabric', rating: 4, isDemo: true } }),
    db.supplier.create({ data: { name: 'Hawassa Fabric Supply (demo)', location: 'Hawassa', phone: '+251 900 000 102', email: 'orders@hawassa-fabric.demo', supplies: 'Polyester, twill, jersey', rating: 5, isDemo: true } }),
    db.supplier.create({ data: { name: 'Addis Trims & Accessories (demo)', location: 'Addis Ababa', phone: '+251 900 000 103', supplies: 'Thread, buttons, zippers, labels', rating: 4, isDemo: true } }),
    db.supplier.create({ data: { name: 'Ethio Pack Solutions (demo)', location: 'Addis Ababa', phone: '+251 900 000 104', supplies: 'Poly bags, cartons, hangers', rating: 3, isDemo: true } }),
  ]);
  const item = (code: string, name: string, category: 'FABRIC' | 'THREAD' | 'TRIMS' | 'PACKAGING', unit: string, quantity: number, minLevel: number, unitCost: number, supplierId: string, warehouse = 'Main store') =>
    db.inventoryItem.create({ data: { code, name, category, unit, quantity, minLevel, unitCost, supplierId, warehouse, isDemo: true } });
  const mat = {
    twill: await item('MAT-D01', 'Cotton-poly twill 150 cm, navy (demo)', 'FABRIC', 'm', 300, 300, 360, sFabric.id),
    poplin: await item('MAT-D02', 'Cotton poplin 150 cm, white (demo)', 'FABRIC', 'm', 520, 250, 310, sCotton.id),
    jersey: await item('MAT-D03', 'Cotton jersey 180 gsm (demo)', 'FABRIC', 'm', 140, 200, 280, sCotton.id),
    poly: await item('MAT-D04', 'Polyester gabardine, teal (demo)', 'FABRIC', 'm', 820, 150, 330, sFabric.id),
    thread: await item('MAT-D05', 'Sewing thread 5000 m cone (demo)', 'THREAD', 'cones', 160, 60, 140, sTrims.id),
    buttons: await item('MAT-D06', 'Shirt buttons 11 mm (demo)', 'TRIMS', 'pcs', 9000, 3000, 2.5, sTrims.id),
    zippers: await item('MAT-D07', 'Trouser zippers 18 cm (demo)', 'TRIMS', 'pcs', 1100, 400, 18, sTrims.id),
    labels: await item('MAT-D08', 'Woven brand labels (demo)', 'TRIMS', 'pcs', 2400, 800, 4, sTrims.id),
    bags: await item('MAT-D09', 'Poly bags with print (demo)', 'PACKAGING', 'pcs', 1900, 600, 3, sPack.id, 'Packing room'),
    cartons: await item('MAT-D10', 'Export cartons 60×40×40 (demo)', 'PACKAGING', 'pcs', 70, 40, 85, sPack.id, 'Packing room'),
  };
  for (const m of Object.values(mat)) await db.stockMovement.create({ data: { itemId: m.id, direction: 'IN', kind: 'RECEIPT', quantity: m.quantity, reference: 'Opening stock (demo)', createdAt: ago(75), isDemo: true } });

  // ───── Production lines and machines ─────
  const lineA = await db.productionLine.create({ data: { name: 'Line A · Uniforms & workwear (demo)', workers: 14, isDemo: true } });
  const lineB = await db.productionLine.create({ data: { name: 'Line B · Fashion & retail (demo)', workers: 8, isDemo: true } });
  const assets: [string, string, string, 'OPERATIONAL' | 'MAINTENANCE' | 'OUT_OF_SERVICE', number, number][] = [
    ['Industrial lockstitch machine #1', 'Sewing machine', 'Line A', 'OPERATIONAL', 48000, 20],
    ['Industrial lockstitch machine #2', 'Sewing machine', 'Line A', 'OPERATIONAL', 48000, 45],
    ['Industrial lockstitch machine #3', 'Sewing machine', 'Line B', 'MAINTENANCE', 48000, -2],
    ['4-thread overlock machine', 'Overlock', 'Line A', 'OPERATIONAL', 62000, 30],
    ['Straight-knife cutting machine', 'Cutting', 'Cutting room', 'OPERATIONAL', 85000, 12],
    ['Buttonhole machine', 'Buttonhole', 'Line A', 'OPERATIONAL', 120000, 60],
    ['Steam press & ironing table', 'Finishing', 'Finishing', 'OPERATIONAL', 40000, 25],
    ['Single-head embroidery machine', 'Embroidery', 'Line B', 'OUT_OF_SERVICE', 310000, -10],
  ];
  for (const [name, kind, location, status, value, next] of assets) {
    const code = await nextCode(db, assetCode());
    await db.asset.create({ data: { code, name: `${name} (demo)`, kind, location, status, value, purchaseDate: ago(300), nextService: ahead(next), isDemo: true,
      logs: { create: [{ date: ago(90), kind: 'Service', cost: 1200, description: 'Oiling, needle and belt check', technician: 'Workshop technician (demo)' }, ...(status !== 'OPERATIONAL' ? [{ date: ago(3), kind: 'Repair', cost: 3500, description: status === 'MAINTENANCE' ? 'Timing adjustment, waiting for hook part' : 'Motor fault, sent for repair', technician: 'Workshop technician (demo)' }] : [])] } } });
  }

  // ───── Products (illustrative) with bills of materials ─────
  const product = (d: { name: string; category: string; price: number | null; stock: number; sizes: string; colors: string; imageUrl: string; description: string; specs: string; minOrder?: number; featured?: boolean; sku: string; slug: string; gallery?: string[] }) =>
    db.product.create({ data: { ...d, division: 'GARMENT', published: true, isDemo: true, markets: 'Local · National · Export', gallery: d.gallery ?? [] } });
  const P = {
    hotelSet: await product({ sku: 'DM-HU-01', slug: 'hotel-front-office-uniform-set', name: 'Front-office uniform set', category: 'Corporate Wear', price: null, minOrder: 50, stock: 0, sizes: 'XS, S, M, L, XL, XXL', colors: 'Navy, Charcoal, Custom', imageUrl: '/images/damarios-garment-production-center03.jpg', featured: true,
      description: 'Tailored shirt and trousers for reception and guest-facing teams, with the hotel’s embroidered logo. Made to order in your colors.', specs: 'Fabric: cotton-poly twill, 220 gsm\nShirt: long sleeve, embroidered logo\nTrousers: flat front, zip fly\nMinimum order: 50 sets\nLead time: 4–6 weeks' }),
    housekeeping: await product({ sku: 'DM-HU-02', slug: 'housekeeping-tunic-set', name: 'Housekeeping tunic & trousers', category: 'Workwear', price: null, minOrder: 50, stock: 0, sizes: 'S, M, L, XL, XXL', colors: 'Teal, Grey, Custom', imageUrl: '/images/damarios-garment-production-center02.jpg',
      description: 'Hard-wearing tunic and trousers with deep pockets for housekeeping and service teams.', specs: 'Fabric: polyester gabardine\nPockets: 3\nWash: 60 °C industrial\nMinimum order: 50 sets' }),
    shirt: await product({ sku: 'DM-MW-01', slug: 'classic-cotton-shirt', name: 'Classic cotton shirt', category: 'Men’s Wear', price: 1250, stock: 46, sizes: 'S, M, L, XL', colors: 'White, Sky blue', imageUrl: '/images/collection/collection-2.jpg', featured: true, gallery: ['/images/collection/collection-2.jpg', '/images/garments.jpg'],
      description: 'A crisp everyday shirt in breathable Ethiopian cotton poplin, cut and sewn in Wolaita Sodo.', specs: 'Fabric: 100% cotton poplin\nFit: regular\nCollar: semi-spread\nCare: machine wash 40 °C' }),
    dress: await product({ sku: 'DM-WW-01', slug: 'dinguza-accent-dress', name: 'Dinguza accent dress', category: 'Women’s Wear', price: 3900, stock: 12, sizes: 'S, M, L', colors: 'White & blue, Natural', imageUrl: '/images/wolaita-dinguza.jpg', featured: true, gallery: ['/images/wolaita-dinguza.jpg', '/images/wolaita-dinguza-2.jpg'],
      description: 'A modern dress with a hand-woven Wolaita dinguza border, where heritage meets a contemporary cut.', specs: 'Body: cotton\nBorder: hand-woven dinguza\nLength: midi\nCare: hand wash' }),
    kemis: await product({ sku: 'DM-TC-01', slug: 'embroidered-habesha-kemis', name: 'Embroidered Habesha kemis', category: 'Traditional & Cultural', price: 6800, stock: 5, sizes: 'S, M, L, XL', colors: 'White with blue tibeb', imageUrl: '/images/cultural-design-in-fashion.jpg', featured: true, gallery: ['/images/cultural-design-in-fashion.jpg', '/images/shimena-loom.jpg'],
      description: 'Traditional kemis in hand-woven fabric with an embroidered tibeb, for holidays, weddings and celebrations.', specs: 'Fabric: hand-woven shemma cotton\nTibeb: embroidered\nMade to measure on request' }),
    polo: await product({ sku: 'DM-SU-01', slug: 'school-polo-shirt', name: 'School polo shirt', category: 'School Uniforms', price: 480, stock: 120, sizes: '4–6, 7–9, 10–12, 13–15', colors: 'White, Navy, School colors', imageUrl: '/images/collection/collection-4.jpg',
      description: 'Durable piqué polo for school uniforms; school logo embroidery available for orders of 100+.', specs: 'Fabric: cotton-poly piqué\nSchool logo: embroidered (100+ pcs)' }),
    kids: await product({ sku: 'DM-CW-01', slug: 'kids-holiday-set', name: 'Kids’ holiday set', category: 'Children’s Wear', price: 1650, stock: 18, sizes: '2–3, 4–5, 6–7, 8–9', colors: 'White with tibeb', imageUrl: '/images/collection/collection-5.jpg',
      description: 'A comfortable two-piece set with a woven border, made for holidays and family occasions.', specs: 'Fabric: soft cotton\nBorder: woven tibeb' }),
    overall: await product({ sku: 'DM-WK-01', slug: 'heavy-duty-work-overall', name: 'Heavy-duty work overall', category: 'Workwear', price: 1950, stock: 30, sizes: 'M, L, XL, XXL', colors: 'Navy, Khaki', imageUrl: '/images/hero-production.jpg',
      description: 'Reinforced coverall for factories, garages and construction; reflective tape on request.', specs: 'Fabric: cotton twill 280 gsm\nStitching: triple-stitched seams\nZip: full front' }),
    scrubs: await product({ sku: 'DM-WK-02', slug: 'medical-scrubs-set', name: 'Medical scrubs set', category: 'Workwear', price: 1150, stock: 40, sizes: 'XS, S, M, L, XL', colors: 'Teal, Navy, Wine', imageUrl: '/images/collection/collection-6.jpg',
      description: 'Breathable scrub top and trousers for clinics and hospitals, easy to wash at high temperature.', specs: 'Fabric: poly-cotton\nWash: 75 °C\nPockets: 3' }),
    tshirt: await product({ sku: 'DM-CA-01', slug: 'branded-cotton-t-shirt', name: 'Branded cotton T-shirt', category: 'Custom Apparel', price: null, minOrder: 50, stock: 0, sizes: 'S, M, L, XL, XXL', colors: 'Any color', imageUrl: '/images/collection/collection-1.jpg',
      description: 'Your logo or event artwork printed or embroidered on quality cotton T-shirts, from 50 pieces.', specs: 'Fabric: cotton jersey 180 gsm\nPrint: screen or embroidery\nMinimum order: 50' }),
    blazer: await product({ sku: 'DM-CO-01', slug: 'corporate-blazer', name: 'Corporate blazer', category: 'Corporate Wear', price: null, minOrder: 20, stock: 0, sizes: 'Made to measure', colors: 'Navy, Black, Grey', imageUrl: '/images/collection/collection-3.jpg',
      description: 'Fully lined blazers for banks, offices and institutions, made to measure for each staff member.', specs: 'Fabric: poly-viscose suiting\nLining: full\nFitting: on site' }),
  };
  const bom = (productId: string, lines: [string, number][]) => db.productMaterial.createMany({ data: lines.map(([itemId, qtyPerUnit]) => ({ productId, itemId, qtyPerUnit })) });
  await bom(P.hotelSet.id, [[mat.twill.id, 1.6], [mat.thread.id, 0.08], [mat.buttons.id, 8], [mat.zippers.id, 1], [mat.labels.id, 2], [mat.bags.id, 1]]);
  await bom(P.housekeeping.id, [[mat.poly.id, 1.7], [mat.thread.id, 0.08], [mat.zippers.id, 1], [mat.labels.id, 2], [mat.bags.id, 1]]);
  await bom(P.shirt.id, [[mat.poplin.id, 1.5], [mat.thread.id, 0.05], [mat.buttons.id, 9], [mat.labels.id, 1], [mat.bags.id, 1]]);
  await bom(P.scrubs.id, [[mat.poly.id, 1.9], [mat.thread.id, 0.07], [mat.labels.id, 1], [mat.bags.id, 1]]);
  await bom(P.tshirt.id, [[mat.jersey.id, 0.9], [mat.thread.id, 0.03], [mat.labels.id, 1], [mat.bags.id, 1]]);
  await bom(P.overall.id, [[mat.twill.id, 3.2], [mat.thread.id, 0.12], [mat.zippers.id, 1], [mat.labels.id, 1]]);
  await bom(P.polo.id, [[mat.jersey.id, 0.8], [mat.thread.id, 0.03], [mat.buttons.id, 3], [mat.labels.id, 1]]);

  // ───── Customers ─────
  const C = {
    hotel: await db.customer.create({ data: { name: 'Ajora Falls Hotel (demo)', type: 'BUSINESS', organizationType: 'Hotel / hospitality', phone: '+251 900 000 201', email: 'procurement@ajorahotel.demo', country: 'Ethiopia', address: 'Hotel main gate, Wolaita Sodo', notes: 'Contact: Procurement office · illustrative customer', isDemo: true } }),
    clinic: await db.customer.create({ data: { name: 'Sodo Family Clinic (demo)', type: 'BUSINESS', organizationType: 'Health', phone: '+251 900 000 202', email: 'admin@sodoclinic.demo', country: 'Ethiopia', address: 'Wolaita Sodo', isDemo: true } }),
    ngo: await db.customer.create({ data: { name: 'Bright Future NGO (demo)', type: 'BUSINESS', organizationType: 'NGO', phone: '+251 900 000 203', email: 'office@brightfuture.demo', country: 'Ethiopia', address: 'Hawassa', isDemo: true } }),
    festival: await db.customer.create({ data: { name: 'Wolaita Youth Festival (demo)', type: 'GROUP', organizationType: 'Event', phone: '+251 900 000 204', country: 'Ethiopia', address: 'Wolaita Sodo stadium', isDemo: true } }),
    diaspora: await db.customer.create({ data: { name: 'Lensa Boutique, Washington DC (demo)', type: 'BUSINESS', organizationType: 'Wholesale buyer', email: 'buying@lensaboutique.demo', country: 'United States', address: 'Washington DC, USA', isDemo: true } }),
    meron: await db.customer.create({ data: { name: 'Meron Tsegaye (demo)', type: 'INDIVIDUAL', phone: '+251 900 000 206', email: 'meron@example.demo', country: 'Ethiopia', address: 'Arada, Addis Ababa', isDemo: true } }),
    abel: await db.customer.create({ data: { name: 'Abel Getachew (demo)', type: 'INDIVIDUAL', phone: '+251 900 000 207', country: 'Ethiopia', address: 'Wolaita Sodo', isDemo: true } }),
  };
  await db.user.upsert({ where: { email: 'customer@demo.damarios.test' }, update: { customerId: C.hotel.id, passwordHash: hash, isDemo: true, role: 'CUSTOMER', active: true }, create: { email: 'customer@demo.damarios.test', name: 'Ajora Falls Hotel (demo)', role: 'CUSTOMER', passwordHash: hash, customerId: C.hotel.id, isDemo: true } });

  // ═════ Scenario A: the hotel's 500 uniforms ═════
  const inquiry = await db.request.create({ data: {
    code: await nextCode(db, inquiryCode()), type: 'PRODUCTION', name: 'Procurement office', company: C.hotel.name, phone: C.hotel.phone!, email: C.hotel.email, country: 'Ethiopia', organizationType: 'Hotel / hospitality',
    product: 'Staff uniforms', quantity: '500 sets', neededBy: ago(10), status: 'CONVERTED', isDemo: true, createdAt: ago(70, 9),
    message: '500 staff uniforms with our logo: 300 front-office sets (navy shirt and trousers) and 200 housekeeping sets (teal tunic and trousers). Logo embroidered on the chest.',
    attachmentUrl: '/brand/logo-mark.png', attachments: ['/images/collection/collection-3.jpg'],
    details: { garmentType: 'Hotel & hospitality uniforms', sizes: 'Front office: S 60, M 120, L 90, XL 30 · Housekeeping: S 50, M 80, L 50, XL 20', colors: 'Navy (front office), teal (housekeeping)', fabric: 'Cotton-poly twill, wrinkle resistant', branding: 'Embroidered hotel logo, left chest', deliveryLocation: 'Ajora Falls Hotel, Wolaita Sodo', expectedDelivery: ago(10).toISOString().slice(0, 10) },
  } });
  const quote = await db.quotation.create({ data: {
    code: await nextCode(db, quotationCode()), requestId: inquiry.id, customerId: C.hotel.id, title: 'Hotel staff uniforms, 500 sets', status: 'SENT', sentAt: ago(66), validUntil: ago(36), leadDays: 45, preparedBy: users.SALES_OFFICER.name, isDemo: true, createdAt: ago(67),
    terms: '50% deposit on approval, balance before dispatch. Prices include embroidery of the hotel logo.',
    lines: { create: [
      { productId: P.hotelSet.id, description: 'Front-office uniform set (shirt + trousers), navy, embroidered logo', quantity: 300, unitPrice: 1450 },
      { productId: P.housekeeping.id, description: 'Housekeeping tunic & trousers, teal, embroidered logo', quantity: 200, unitPrice: 1250 },
    ] },
  } });
  // The quotation was still valid when the hotel approved it.
  await db.quotation.update({ where: { id: quote.id }, data: { validUntil: ahead(1) } });
  const hotelOrder = await run(db, (tx) => approveQuotation(tx, quote.id, 'Hotel general manager (demo)'));
  await db.quotation.update({ where: { id: quote.id }, data: { validUntil: ago(36), decidedAt: ago(64) } });
  await db.order.update({ where: { id: hotelOrder.id }, data: { createdAt: ago(64), dueDate: ago(8) } });

  const moFront = await run(db, (tx) => createProductionOrder(tx, { orderId: hotelOrder.id, productId: P.hotelSet.id, lineId: lineA.id, title: 'Front-office uniform sets · navy', target: 300, color: 'Navy', sizes: { S: 60, M: 120, L: 90, XL: 30 }, supervisor, plannedStart: ago(55), dueDate: ago(14) }, users.PRODUCTION_MANAGER.name));
  const moHouse = await run(db, (tx) => createProductionOrder(tx, { orderId: hotelOrder.id, productId: P.housekeeping.id, lineId: lineA.id, title: 'Housekeeping tunic sets · teal', target: 200, color: 'Teal', sizes: { S: 50, M: 80, L: 50, XL: 20 }, supervisor, plannedStart: ago(50), dueDate: ago(12) }, users.PRODUCTION_MANAGER.name));

  // Front office needs 480 m of twill and only 300 m are in stock: the plan shows a shortage first.
  const firstTry = await run(db, (tx) => reserveMaterials(tx, moFront.id, users.PRODUCTION_MANAGER.name));
  if (firstTry.ok) throw new Error('demo: expected a fabric shortage');
  const short = firstTry.short.find((s) => s.itemId === mat.twill.id)!;
  const pr = await db.purchaseRequest.create({ data: { code: await nextCode(db, purchaseRequestCode()), itemId: mat.twill.id, quantity: short.shortage + 220, workOrderId: moFront.id, reason: `Shortage for production order ${moFront.code}`, requestedBy: users.INVENTORY_MANAGER.name, status: 'APPROVED', decidedBy: users.GENERAL_MANAGER.name, isDemo: true, createdAt: ago(54) } });
  const po = await db.purchaseOrder.create({ data: { code: await nextCode(db, purchaseOrderCode()), supplierId: sFabric.id, status: 'SENT', approvedBy: users.FINANCE_OFFICER.name, expectedDate: ago(50), createdBy: users.PROCUREMENT_OFFICER.name, isDemo: true, createdAt: ago(53), notes: 'Urgent: hotel uniform order', lines: { create: [{ itemId: mat.twill.id, quantity: Number(pr.quantity), unitCost: 360 }] } }, include: { lines: true } });
  await db.purchaseRequest.update({ where: { id: pr.id }, data: { status: 'ORDERED', purchaseOrderId: po.id } });
  await run(db, async (tx) => {
    const qty = Number(po.lines[0].quantity);
    const code = await nextCode(tx, receiptCode());
    await tx.purchaseOrderLine.update({ where: { id: po.lines[0].id }, data: { received: qty } });
    await tx.inventoryItem.update({ where: { id: mat.twill.id }, data: { quantity: { increment: qty } } });
    await tx.stockMovement.create({ data: { itemId: mat.twill.id, direction: 'IN', kind: 'RECEIPT', quantity: qty, reference: `${code} · ${po.code}`, isDemo: true, createdAt: ago(49) } });
    await tx.goodsReceipt.create({ data: { code, poId: po.id, lines: [{ itemId: mat.twill.id, name: mat.twill.name, quantity: qty, unit: 'm' }], receivedBy: users.WAREHOUSE_OFFICER.name, createdAt: ago(49) } });
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'RECEIVED', invoiceNo: 'HFS-2207', paid: Math.round(qty * 360 * 0.6) } });
    await tx.transaction.create({ data: { kind: 'EXPENSE', source: 'PROCUREMENT', category: 'Materials', amount: Math.round(qty * 360 * 0.6), method: 'BANK', purchaseOrderId: po.id, description: `Supplier payment · ${po.code} · ${sFabric.name} · invoice HFS-2207`, date: ago(45), isDemo: true } });
  });
  for (const mo of [moFront, moHouse]) {
    const res = await run(db, (tx) => reserveMaterials(tx, mo.id, users.PRODUCTION_MANAGER.name));
    if (!res.ok) throw new Error(`demo: materials still short for ${mo.code}: ${res.short.map((s) => s.name).join(', ')}`);
    await run(db, (tx) => issueMaterials(tx, mo.id, users.INVENTORY_MANAGER.name));
  }
  await run(db, async (tx) => {
    for (const [mo, target] of [[moFront, 300], [moHouse, 200]] as const) {
      // Fabric inspection on arrival in the cutting room.
      await recordInspection(tx, mo.id, { stage: 'FABRIC', inspected: 20, accepted: 20, rejected: 0 });
      await tx.inspection.create({ data: { code: await nextCode(tx, inspectionCode()), workOrderId: mo.id, stage: 'FABRIC', inspected: 20, accepted: 20, rejected: 0, notes: '20 rolls checked for shade and flaws', inspector, isDemo: true, createdAt: ago(47) } });
      await recordStage(tx, mo.id, 'CUTTING', target, 0, 'Cut by size ratio', supervisor);
      await recordStage(tx, mo.id, 'SEWING', Math.round(target * 0.55), 0, 'Week 1', supervisor);
      await recordStage(tx, mo.id, 'SEWING', target - Math.round(target * 0.55), 0, 'Week 2', supervisor);
      await recordInspection(tx, mo.id, { stage: 'SEWING', inspected: 40, accepted: 40, rejected: 0 });
      await tx.inspection.create({ data: { code: await nextCode(tx, inspectionCode()), workOrderId: mo.id, stage: 'SEWING', inspected: 40, accepted: 40, rejected: 0, notes: 'In-line check of seams and logo position', inspector, isDemo: true, createdAt: ago(30) } });
      await recordStage(tx, mo.id, 'FINISHING', target, 0, 'Pressed and threads trimmed', supervisor);
      const rejected = mo.id === moFront.id ? 6 : 4;
      await recordInspection(tx, mo.id, { stage: 'FINAL', inspected: target, accepted: target - rejected, rejected });
      await tx.inspection.create({ data: { code: await nextCode(tx, inspectionCode()), workOrderId: mo.id, stage: 'FINAL', inspected: target, accepted: target - rejected, rejected, defectType: mo.id === moFront.id ? 'Uneven stitching' : 'Logo off-center', correctiveAction: 'Re-stitched by the line, re-inspected', rework: 'DONE', notes: 'AQL 2.5 final inspection', inspector, isDemo: true, createdAt: ago(22) } });
      await recordInspection(tx, mo.id, { stage: 'FINAL', inspected: rejected, accepted: rejected, rejected: 0 });
      await tx.inspection.create({ data: { code: await nextCode(tx, inspectionCode()), workOrderId: mo.id, stage: 'FINAL', inspected: rejected, accepted: rejected, rejected: 0, notes: 'Reworked pieces passed', inspector, isDemo: true, createdAt: ago(20) } });
      await recordStage(tx, mo.id, 'PACKAGING', target, 0, 'Folded, bagged and boxed by size', supervisor);
      await registerFinishedGoods(tx, mo.id, target, users.PRODUCTION_MANAGER.name);
    }
  });
  await run(db, (tx) => createInvoice(tx, hotelOrder.id, Math.round(Number(hotelOrder.total) / 2), 14, '50% deposit'));
  await db.transaction.create({ data: { kind: 'INCOME', source: 'ORDER', category: 'Order payment', amount: Math.round(Number(hotelOrder.total) / 2), method: 'BANK', orderId: hotelOrder.id, description: `Deposit · ${hotelOrder.code} ${hotelOrder.title}`, date: ago(62), isDemo: true } });
  const ship = await run(db, (tx) => createShipment(tx, hotelOrder.id, { quantity: 500, packages: 25, carrier: 'Damario’s delivery van (demo)', address: C.hotel.address!, notes: '25 cartons, sorted by department and size' }, users.WAREHOUSE_OFFICER.name));
  await run(db, (tx) => advanceShipment(tx, ship.id, 'DISPATCHED', null, users.WAREHOUSE_OFFICER.name));
  await run(db, (tx) => advanceShipment(tx, ship.id, 'DELIVERED', 'Hotel store keeper (demo)', users.WAREHOUSE_OFFICER.name));
  await run(db, (tx) => createInvoice(tx, hotelOrder.id, undefined, 30, 'Balance on delivery'));
  await db.transaction.create({ data: { kind: 'INCOME', source: 'ORDER', category: 'Order payment', amount: 200000, method: 'BANK', orderId: hotelOrder.id, description: `Part payment · ${hotelOrder.code}`, date: ago(4), isDemo: true } });
  await db.transaction.create({ data: { kind: 'EXPENSE', category: 'Embroidery thread & digitizing', amount: 18500, method: 'CASH', orderId: hotelOrder.id, description: `Logo digitizing and embroidery thread · ${hotelOrder.code}`, date: ago(52), isDemo: true } });
  await run(db, (tx) => settleInvoices(tx, hotelOrder.id));
  await db.shipment.update({ where: { id: ship.id }, data: { createdAt: ago(9), dispatchedAt: ago(8), deliveredAt: ago(7) } });
  // A follow-up quotation the hotel can approve in its portal.
  await db.quotation.create({ data: {
    code: await nextCode(db, quotationCode()), customerId: C.hotel.id, title: 'Restaurant aprons and chef jackets', status: 'SENT', sentAt: ago(2), validUntil: ahead(28), leadDays: 21, preparedBy: users.SALES_OFFICER.name, isDemo: true, createdAt: ago(3),
    terms: '50% deposit on approval, balance before dispatch.',
    lines: { create: [{ description: 'Chef jacket, white, embroidered logo', quantity: 40, unitPrice: 1650 }, { description: 'Bib apron, navy, embroidered logo', quantity: 60, unitPrice: 520 }] },
  } });

  // ═════ Other orders at every stage ═════
  // Clinic scrubs: in production, sewing under way.
  const clinicQuote = await db.quotation.create({ data: { code: await nextCode(db, quotationCode()), customerId: C.clinic.id, title: 'Medical scrubs, 200 sets', status: 'SENT', sentAt: ago(20), validUntil: ahead(10), preparedBy: users.SALES_OFFICER.name, isDemo: true, createdAt: ago(21), lines: { create: [{ productId: P.scrubs.id, description: 'Scrubs set, teal, clinic logo print', quantity: 200, unitPrice: 1050 }] } } });
  const clinicOrder = await run(db, (tx) => approveQuotation(tx, clinicQuote.id, 'Clinic administrator (demo)'));
  await db.order.update({ where: { id: clinicOrder.id }, data: { createdAt: ago(18), dueDate: ahead(6) } });
  const moClinic = await run(db, (tx) => createProductionOrder(tx, { orderId: clinicOrder.id, productId: P.scrubs.id, lineId: lineA.id, title: 'Medical scrubs · teal', target: 200, color: 'Teal', sizes: { XS: 20, S: 50, M: 70, L: 40, XL: 20 }, supervisor, plannedStart: ago(12), dueDate: ahead(4) }, users.PRODUCTION_MANAGER.name));
  await run(db, async (tx) => {
    await reserveMaterials(tx, moClinic.id, users.PRODUCTION_MANAGER.name);
    await issueMaterials(tx, moClinic.id, users.INVENTORY_MANAGER.name);
    await recordStage(tx, moClinic.id, 'CUTTING', 200, 2, 'Two panels with fabric flaws', supervisor);
    await recordStage(tx, moClinic.id, 'SEWING', 70, 0, 'Day 1', supervisor);
    await recordStage(tx, moClinic.id, 'SEWING', 56, 1, 'Day 2', supervisor);
  });
  await db.transaction.create({ data: { kind: 'INCOME', source: 'ORDER', category: 'Order payment', amount: Math.round(Number(clinicOrder.total) / 2), method: 'TELEBIRR', orderId: clinicOrder.id, description: `Deposit · ${clinicOrder.code}`, date: ago(17), isDemo: true } });

  // Festival T-shirts: confirmed, waiting for jersey fabric (shortage, purchase request pending approval).
  const festQuote = await db.quotation.create({ data: { code: await nextCode(db, quotationCode()), customerId: C.festival.id, title: 'Festival T-shirts, 400 pcs', status: 'SENT', sentAt: ago(6), validUntil: ahead(20), preparedBy: users.SALES_OFFICER.name, isDemo: true, createdAt: ago(7), lines: { create: [{ productId: P.tshirt.id, description: 'Cotton T-shirt with 2-color front print', quantity: 400, unitPrice: 420 }] } } });
  const festOrder = await run(db, (tx) => approveQuotation(tx, festQuote.id, 'Festival committee (demo)'));
  await db.order.update({ where: { id: festOrder.id }, data: { createdAt: ago(5), dueDate: ahead(18) } });
  const moFest = await run(db, (tx) => createProductionOrder(tx, { orderId: festOrder.id, productId: P.tshirt.id, lineId: lineB.id, title: 'Festival T-shirts · white, 2-color print', target: 400, color: 'White', sizes: { S: 60, M: 140, L: 130, XL: 50, XXL: 20 }, supervisor, plannedStart: ahead(2), dueDate: ahead(14) }, users.PRODUCTION_MANAGER.name));
  const festTry = await run(db, (tx) => reserveMaterials(tx, moFest.id, users.PRODUCTION_MANAGER.name));
  for (const s of festTry.short) await db.purchaseRequest.create({ data: { code: await nextCode(db, purchaseRequestCode()), itemId: s.itemId, quantity: s.shortage, workOrderId: moFest.id, reason: `Shortage for production order ${moFest.code}`, requestedBy: users.INVENTORY_MANAGER.name, isDemo: true, createdAt: ago(4) } });

  // NGO corporate shirts: quotation sent, waiting for the customer.
  await db.quotation.create({ data: { code: await nextCode(db, quotationCode()), customerId: C.ngo.id, title: 'Field staff shirts, 150 pcs', status: 'SENT', sentAt: ago(1), validUntil: ahead(29), preparedBy: users.SALES_OFFICER.name, isDemo: true, createdAt: ago(2), lines: { create: [{ productId: P.shirt.id, description: 'Cotton shirt, sky blue, embroidered NGO logo', quantity: 150, unitPrice: 1180 }] } } });
  // Diaspora boutique: draft waiting for the sales manager's approval.
  await db.quotation.create({ data: { code: await nextCode(db, quotationCode()), customerId: C.diaspora.id, title: 'Dinguza dresses for export, 60 pcs', status: 'DRAFT', validUntil: ahead(30), leadDays: 40, preparedBy: users.SALES_OFFICER.name, isDemo: true, createdAt: ago(1), notes: 'Quote in USD on request; FOB Addis Ababa', lines: { create: [{ productId: P.dress.id, description: 'Dinguza accent dress, assorted sizes', quantity: 60, unitPrice: 3300 }] } } });

  // A shop order delivered, and a new one waiting for the sales team (finished goods reserved).
  const shop = async (customer: typeof C.meron, lines: { p: typeof P.shirt; qty: number; size: string; color: string }[], daysAgo: number) => {
    const total = lines.reduce((s, l) => s + Number(l.p.price) * l.qty, 0);
    return run(db, async (tx) => {
      for (const l of lines) await tx.product.update({ where: { id: l.p.id }, data: { reserved: { increment: l.qty } } });
      return tx.order.create({ data: {
        code: await nextCode(tx, ORDER_CODE), customerId: customer.id, type: 'CUSTOM_DESIGN', stage: 'NEW', source: 'WEB_SHOP', isDemo: true, createdAt: ago(daysAgo),
        title: lines.map((l) => `${l.qty} × ${l.p.name}`).join(', ').slice(0, 160), quantity: lines.reduce((s, l) => s + l.qty, 0), total,
        contactName: customer.name, contactPhone: customer.phone, contactEmail: customer.email, deliveryAddress: customer.address,
        lines: { create: lines.map((l) => ({ productId: l.p.id, description: l.p.name, size: l.size, color: l.color, quantity: l.qty, unitPrice: l.p.price!, fromStock: true })) },
        events: { create: [{ text: 'Order placed in the online shop', createdAt: ago(daysAgo) }] },
      } });
    });
  };
  const shopDone = await shop(C.meron, [{ p: P.dress, qty: 1, size: 'M', color: 'White & blue' }, { p: P.shirt, qty: 2, size: 'L', color: 'White' }], 26);
  await db.order.update({ where: { id: shopDone.id }, data: { stage: 'READY', events: { create: { text: 'Picked from the warehouse and packed', createdAt: ago(25) } } } });
  await db.transaction.create({ data: { kind: 'INCOME', source: 'ORDER', category: 'Order payment', amount: Number(shopDone.total), method: 'TELEBIRR', orderId: shopDone.id, description: `Shop order · ${shopDone.code}`, date: ago(25), isDemo: true } });
  const sd = await run(db, (tx) => createShipment(tx, shopDone.id, { quantity: 3, packages: 1, carrier: 'Courier (demo)', address: C.meron.address!, notes: '' }, users.WAREHOUSE_OFFICER.name));
  await run(db, (tx) => advanceShipment(tx, sd.id, 'DISPATCHED', null, users.WAREHOUSE_OFFICER.name));
  await run(db, (tx) => advanceShipment(tx, sd.id, 'DELIVERED', 'Meron Tsegaye (demo)', users.WAREHOUSE_OFFICER.name));
  await db.shipment.update({ where: { id: sd.id }, data: { createdAt: ago(25), dispatchedAt: ago(24), deliveredAt: ago(22) } });
  await shop(C.abel, [{ p: P.overall, qty: 2, size: 'XL', color: 'Navy' }, { p: P.polo, qty: 3, size: '10–12', color: 'White' }], 0);

  // New website inquiries for the sales team to pick up.
  await db.request.create({ data: { code: await nextCode(db, inquiryCode()), type: 'PRODUCTION', name: 'School director', company: 'Sodo Hope Academy (demo)', phone: '+251 900 000 208', email: 'office@sodohope.demo', organizationType: 'School', product: 'School uniforms', quantity: '300 sets', neededBy: ahead(45), isDemo: true, createdAt: ago(0, 8),
    message: '300 uniform sets for the new academic year: white shirt, navy trousers or skirt, with the school badge.', details: { garmentType: 'School uniforms', sizes: 'Ages 6–15, size list to follow', colors: 'White and navy', fabric: 'Durable cotton blend', branding: 'Embroidered badge', deliveryLocation: 'Sodo Hope Academy' } } });
  await db.request.create({ data: { code: await nextCode(db, inquiryCode()), type: 'EXPORT', name: 'Buying office', company: 'Nordic Ethical Wear (demo)', phone: '', email: 'sourcing@nordicwear.demo', country: 'Sweden', organizationType: 'International buyer', product: 'Private-label cotton shirts', quantity: '2,000 pcs per season', currency: 'USD', isDemo: true, createdAt: ago(1, 15),
    message: 'We are looking for an ethical manufacturer in Ethiopia for private-label shirts. Please share capacity, certifications and FOB prices.', details: { garmentType: 'Private-label manufacturing', fabric: 'Organic cotton preferred' } } });

  // ═════ Scenario B: training ═════
  const course = (name: string, duration: string, fee: number, description: string, requirements: string, sortOrder: number, deadline?: Date) =>
    db.course.create({ data: { name, department: 'FASHION', duration, fee, description, requirements, sortOrder, deadline, isDemo: true } });
  const K = {
    production: await course('Garment production & industrial sewing (demo)', '3 months', 4500, 'Operating industrial lockstitch and overlock machines, seam types, line work and productivity, in our production workshop.', 'Age 16+, grade 8 completed, ID card', 10, ahead(20)),
    pattern: await course('Pattern making & fabric cutting (demo)', '2 months', 3500, 'Taking measurements, drafting and grading patterns, marker planning and cutting with the straight-knife machine.', 'Grade 10 completed; basic sewing helpful', 11, ahead(35)),
    quality: await course('Garment quality control (demo)', '1 month', 2000, 'Inspecting fabric and garments, defect types, AQL sampling and quality reports.', 'Grade 10 completed', 12, ahead(50)),
    business: await course('Tailoring entrepreneurship (demo)', '6 weeks', 1500, 'Costing, pricing, customer service and starting a small tailoring business.', 'Open to graduates of any sewing course', 13),
  };
  const trainer = users.TRAINER;
  const clsDone = await db.trainingClass.create({ data: { courseId: K.production.id, name: 'Morning group · Sep–Nov (demo)', instructor: trainer.name, trainerId: trainer.id, schedule: 'Mon–Fri 8:30–12:30', capacity: 20, startDate: ago(108), endDate: ago(18), isDemo: true } });
  const clsNow = await db.trainingClass.create({ data: { courseId: K.pattern.id, name: 'Afternoon group · Nov–Jan (demo)', instructor: trainer.name, trainerId: trainer.id, schedule: 'Mon–Fri 13:30–16:30', capacity: 16, startDate: ago(40), endDate: ahead(22), isDemo: true } });
  await db.trainingClass.create({ data: { courseId: K.production.id, name: 'Morning group · Jan–Mar (demo)', instructor: trainer.name, trainerId: trainer.id, schedule: 'Mon–Fri 8:30–12:30', capacity: 20, startDate: ahead(26), endDate: ahead(116), isDemo: true } });

  const student = async (name: string, phone: string, gender: string, age: number, education: string, extra: Record<string, unknown> = {}) =>
    db.student.create({ data: { code: await nextCode(db, studentCode()), name, phone, gender, age, education, isDemo: true, createdAt: ago(110), ...extra } });
  const enroll = (studentId: string, classId: string, fee: number, extra: Record<string, unknown> = {}) => db.enrollment.create({ data: { studentId, classId, fee, ...extra } });
  const assess = (enrollmentId: string, kind: 'THEORY' | 'PRACTICAL', title: string, score: number, daysAgo: number) => db.assessment.create({ data: { enrollmentId, kind, title, score, maxScore: 100, assessedBy: trainer.name, date: ago(daysAgo) } });
  const attend = async (enrollmentId: string, from: number, to: number, absentEvery = 0) => {
    const rows = [];
    for (let d = from; d >= to; d--) {
      const day = ago(d);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      rows.push({ enrollmentId, date: dateOnly(day), status: (absentEvery && d % absentEvery === 0 ? 'ABSENT' : 'PRESENT') as 'ABSENT' | 'PRESENT', recordedBy: trainer.name });
    }
    await db.trainingAttendance.createMany({ data: rows, skipDuplicates: true });
  };
  const pay = (enrollmentId: string, amount: number, daysAgo: number, label: string) => db.$transaction([
    db.feePayment.create({ data: { enrollmentId, amount, method: 'TELEBIRR', date: ago(daysAgo) } }),
    db.transaction.create({ data: { kind: 'INCOME', source: 'TRAINING', category: 'Training fees', amount, method: 'TELEBIRR', description: `Fee · ${label}`, date: ago(daysAgo), isDemo: true } }),
  ]);

  // Tigist: from application to job placement.
  const tigistApp = await db.trainingApplication.create({ data: { code: await nextCode(db, applicationCode()), department: 'FASHION', courseId: K.production.id, name: 'Tigist Alemayehu (demo)', phone: '+251 900 000 301', gender: 'Female', age: 19, education: 'Grade 10', email: 'tigist@example.demo', preferredTime: 'Morning', message: 'I want to work in a garment factory and later open my own tailoring shop.', documentUrl: '/images/hero-training.jpg', status: 'ACCEPTED', reviewNote: 'Interviewed: motivated, good hand skills', isDemo: true, createdAt: ago(118) } });
  const tigist = await student('Tigist Alemayehu (demo)', tigistApp.phone, 'Female', 19, 'Grade 10', { email: 'tigist@example.demo', skills: 'Industrial lockstitch, overlock, line work', employmentStatus: 'EMPLOYED', employer: 'Sodo Garment Workshop (demo)', jobTitle: 'Machine operator' });
  const eT = await enroll(tigist.id, clsDone.id, 4500, { status: 'COMPLETED', attendancePct: 96, result: '85%', certificateNo: await nextCode(db, certificateCode()), certificateDate: ago(16), certRequestedAt: ago(18), certRequestedBy: trainer.name, certApprovedBy: users.TRAINING_MANAGER.name });
  await attend(eT.id, 108, 18, 23);
  await assess(eT.id, 'THEORY', 'Machine parts & safety', 82, 80); await assess(eT.id, 'PRACTICAL', 'Seam types sample', 86, 60); await assess(eT.id, 'PRACTICAL', 'Shirt assembly, final', 88, 20);
  await pay(eT.id, 2500, 105, 'Tigist Alemayehu (demo)'); await pay(eT.id, 2000, 60, 'Tigist Alemayehu (demo)');
  await db.placement.create({ data: { studentId: tigist.id, employer: 'Sodo Garment Workshop (demo)', position: 'Machine operator', location: 'Wolaita Sodo', status: 'PLACED', startDate: ago(8), notes: 'Placed after a practical test', isDemo: true, createdAt: ago(14) } });
  await db.user.upsert({ where: { email: 'student@demo.damarios.test' }, update: { studentId: tigist.id, passwordHash: hash, isDemo: true, role: 'STUDENT', active: true }, create: { email: 'student@demo.damarios.test', name: tigist.name, role: 'STUDENT', passwordHash: hash, studentId: tigist.id, isDemo: true } });

  // Other graduates of the same class.
  const grads: [string, string, number, 'SEEKING' | 'SELF_EMPLOYED' | 'EMPLOYED', string | null][] = [
    ['Abebech Lemma (demo)', 'Female', 22, 'SEEKING', null], ['Samuel Dawit (demo)', 'Male', 20, 'SELF_EMPLOYED', 'Own tailoring shop'], ['Hiwot Bekele (demo)', 'Female', 18, 'EMPLOYED', 'Hawassa garment factory (demo)'],
  ];
  let gi = 0;
  for (const [name, gender, age, status, employer] of grads) {
    const s = await student(name, `+251 900 000 3${10 + gi}`, gender, age, 'Grade 10', { employmentStatus: status, employer, skills: 'Industrial sewing', jobTitle: status === 'EMPLOYED' ? 'Machine operator' : null });
    const e = await enroll(s.id, clsDone.id, 4500, { status: 'COMPLETED', attendancePct: 90 - gi * 4, result: `${78 - gi * 3}%`, certificateNo: await nextCode(db, certificateCode()), certificateDate: ago(16), certApprovedBy: users.TRAINING_MANAGER.name });
    await assess(e.id, 'THEORY', 'Machine parts & safety', 75 - gi * 2, 80); await assess(e.id, 'PRACTICAL', 'Shirt assembly, final', 80 - gi * 3, 20);
    await pay(e.id, 4500, 100 - gi, name);
    if (status === 'EMPLOYED') await db.placement.create({ data: { studentId: s.id, employer: employer!, position: 'Machine operator', location: 'Hawassa', status: 'PLACED', startDate: ago(10), isDemo: true } });
    gi++;
  }
  const seeking = await db.student.findFirstOrThrow({ where: { name: 'Abebech Lemma (demo)' } });
  const employerReq = await db.request.create({ data: { code: await nextCode(db, inquiryCode()), type: 'PLACEMENT', name: 'HR officer', company: 'Hawassa Apparel Exporters (demo)', phone: '+251 900 000 209', country: 'Ethiopia', organizationType: 'Employer', product: 'Machine operators', quantity: '10', message: 'We are hiring trained machine operators for our new line.', isDemo: true, createdAt: ago(6) } });
  await db.placement.create({ data: { studentId: seeking.id, requestId: employerReq.id, employer: 'Hawassa Apparel Exporters (demo)', position: 'Machine operator', location: 'Hawassa', status: 'INTERVIEW', notes: 'Interview on Friday', isDemo: true, createdAt: ago(3) } });

  // The current class: attendance, assessments, one certificate request.
  const current: [string, string, number][] = [['Martha Yosef (demo)', 'Female', 21], ['Natnael Bekele (demo)', 'Male', 19], ['Bethlehem Tadesse (demo)', 'Female', 20], ['Kaleab Mesfin (demo)', 'Male', 23], ['Ruth Haile (demo)', 'Female', 18], ['Yared Alemu (demo)', 'Male', 22]];
  let ci = 0;
  for (const [name, gender, age] of current) {
    const s = await student(name, `+251 900 000 3${20 + ci}`, gender, age, ci % 2 ? 'Grade 12' : 'Grade 10', { createdAt: ago(42) });
    const e = await enroll(s.id, clsNow.id, 3500, ci === 0 ? { certRequestedAt: ago(1), certRequestedBy: trainer.name } : {});
    await attend(e.id, 39, 1, ci === 3 ? 4 : ci === 5 ? 9 : 0);
    await assess(e.id, 'THEORY', 'Body measurements test', 70 + ((ci * 7) % 25), 21);
    await assess(e.id, 'PRACTICAL', 'Basic bodice block', 68 + ((ci * 11) % 28), 9);
    await pay(e.id, ci === 4 ? 1500 : 3500, 38 - ci, name);
    ci++;
  }

  // New applications waiting for review.
  const apps: [string, string, number, string, string, string][] = [
    ['Mahlet Girma (demo)', 'Female', 18, 'Grade 10', 'Morning', 'I finished grade 10 and want a skill to support my family.'],
    ['Dawit Lemma (demo)', 'Male', 24, 'Grade 12', 'Afternoon', 'I sew at home and want to learn industrial machines.'],
    ['Feven Assefa (demo)', 'Female', 17, 'Grade 9', 'Morning', 'I love fashion and want to become a designer.'],
  ];
  let ai = 0;
  for (const [name, gender, age, education, preferredTime, message] of apps) {
    await db.trainingApplication.create({ data: { code: await nextCode(db, applicationCode()), department: 'FASHION', courseId: [K.production.id, K.production.id, K.pattern.id][ai], name, phone: `+251 900 000 4${10 + ai}`, gender, age, education, preferredTime, message, documentUrl: ai === 0 ? '/images/news-intake.jpg' : null, isDemo: true, createdAt: ago(ai + 1, 11 + ai) } });
    ai++;
  }
  await db.trainingApplication.create({ data: { code: await nextCode(db, applicationCode()), department: 'FASHION', courseId: K.quality.id, name: 'Elias Tefera (demo)', phone: '+251 900 000 420', gender: 'Male', age: 15, education: 'Grade 7', message: 'I want to learn.', status: 'REJECTED', reviewNote: 'Below the minimum age and education; invited to apply next year', isDemo: true, createdAt: ago(12) } });

  // ───── Running costs, so the finance charts have a story ─────
  const monthly: [string, number][] = [['Rent', 45000], ['Electricity & water', 9800], ['Salaries', 168000], ['Transport', 7200]];
  for (let m = 5; m >= 0; m--) {
    for (const [category, amount] of monthly) {
      await db.transaction.create({ data: { kind: 'EXPENSE', category, amount: Math.round(amount * (0.9 + ((m * 7) % 5) / 20)), method: category === 'Salaries' ? 'BANK' : 'CASH', description: `${category} (demo)`, date: ago(m * 30 + 3), isDemo: true } });
    }
    if (m >= 2) await db.transaction.create({ data: { kind: 'INCOME', category: 'Shop & retail sales', amount: 38000 + m * 6500, method: 'TELEBIRR', description: 'Walk-in retail sales (demo)', date: ago(m * 30 + 10), isDemo: true } });
  }

  // ───── Staff notifications to start the demo with ─────
  const n = [
    { module: 'orders', title: 'New inquiry from Sodo Hope Academy (demo): 300 school uniform sets', link: '/admin/orders?tab=requests' },
    { module: 'orders', title: 'Quotation for Lensa Boutique (demo) is waiting for approval', link: '/admin/quotations' },
    { module: 'procurement', title: `Purchase request for ${moFest.code}: cotton jersey is short`, link: '/admin/procurement' },
    { module: 'production', title: `${moClinic.code} is due in 4 days: sewing at 63%`, link: `/admin/manufacturing?open=${moClinic.id}` },
    { module: 'training', title: 'Certificate requested for Martha Yosef (demo)', link: '/admin/classroom?tab=certificates' },
    { module: 'training', title: '3 new training applications to review', link: '/admin/training?tab=applications' },
    { module: 'finance', title: `Balance due on ${hotelOrder.code} (Ajora Falls Hotel, demo)`, link: '/admin/invoices' },
    { module: 'assets', title: 'Embroidery machine is out of service', link: '/admin/assets' },
  ] as const;
  for (const x of n) await db.notification.create({ data: { ...x, isDemo: true } });
  await db.setting.upsert({ where: { key: 'demo' }, update: { value: { loadedAt: new Date().toISOString() } }, create: { key: 'demo', value: { loadedAt: new Date().toISOString() } } });

  return { orders: await db.order.count({ where: { isDemo: true } }), customers: await db.customer.count({ where: { isDemo: true } }), students: await db.student.count({ where: { isDemo: true } }) };
}
