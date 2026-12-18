import { Router } from 'express';
import { z } from 'zod';
import { Division } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ah, HttpError } from '../../lib/http';
import { requireModule } from '../../lib/auth';
import { logActivity } from '../../lib/activity';
import { id, imageUrl, int, nullableText, text } from '../../lib/validate';

/** Products for the website and marketplace: categories, sizes, colors, prices, stock, photos and bill of materials. */
const r = Router();
const guard = requireModule('catalog');

export const PRODUCT_CATEGORIES = ['Men’s Wear', 'Women’s Wear', 'Children’s Wear', 'Corporate Wear', 'School Uniforms', 'Traditional & Cultural', 'Workwear', 'Custom Apparel', 'Spices'] as const;

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'product';

const productSchema = z.object({
  name: text(2, 120),
  division: z.nativeEnum(Division).default('GARMENT'),
  category: text(2, 60).default('Custom Apparel'),
  sku: nullableText(40),
  description: z.string().max(3000).default(''),
  price: z.preprocess((v) => (v === '' || v === null ? null : v), z.coerce.number().min(0).max(9_999_999).nullable().optional()),
  minOrder: int(1, 1_000_000).default(1),
  sizes: z.string().max(200).default(''),
  colors: z.string().max(200).default(''),
  stock: int(0, 10_000_000).default(0),
  specs: z.string().max(3000).default(''),
  packSizes: z.string().max(200).default(''),
  markets: z.string().max(200).default(''),
  imageUrl,
  gallery: z.array(z.string().max(400)).max(12).default([]),
  featured: z.boolean().default(false),
  sortOrder: int(-10_000, 10_000).default(0),
  published: z.boolean().default(true),
});

async function uniqueSlug(name: string, exceptId?: string) {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const clash = await prisma.product.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } });
    if (!clash) return slug;
  }
  return `${base}-${Date.now()}`;
}

const include = { materials: { include: { item: { select: { id: true, name: true, unit: true, unitCost: true } } } } };
const withCost = <T extends { materials: { qtyPerUnit: unknown; item: { unitCost: unknown } }[] }>(p: T) => ({
  ...p, materialCost: Math.round(p.materials.reduce((s, m) => s + Number(m.qtyPerUnit) * Number(m.item.unitCost), 0) * 100) / 100,
});

r.get('/categories', guard, (_req, res) => { res.json(PRODUCT_CATEGORIES); });

r.get('/', guard, ah(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const category = typeof req.query.category === 'string' && req.query.category ? req.query.category.slice(0, 60) : undefined;
  const rows = await prisma.product.findMany({
    where: { category, ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }] } : {}) },
    include, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  res.json(rows.map(withCost));
}));

r.post('/', guard, ah(async (req, res) => {
  const d = productSchema.parse(req.body);
  const p = await prisma.product.create({ data: { ...d, slug: await uniqueSlug(d.name) }, include });
  logActivity(req, `added product ${p.name}`, 'product', p.id);
  res.status(201).json(withCost(p));
}));

r.patch('/:id', guard, ah(async (req, res) => {
  const d = productSchema.partial().parse(req.body);
  const before = await prisma.product.findUniqueOrThrow({ where: { id: req.params.id } });
  if (d.stock !== undefined && d.stock < before.reserved) throw new HttpError(400, `${before.reserved} pieces are held for open orders; stock can’t go below that`);
  const p = await prisma.product.update({ where: { id: before.id }, data: { ...d, ...(d.name && d.name !== before.name && !before.slug ? { slug: await uniqueSlug(d.name, before.id) } : {}) }, include });
  logActivity(req, `updated product ${p.name}`, 'product', p.id);
  res.json(withCost(p));
}));

r.delete('/:id', guard, ah(async (req, res) => {
  const p = await prisma.product.findUniqueOrThrow({ where: { id: req.params.id }, include: { _count: { select: { orderLines: true, workOrders: true } } } });
  if (p._count.orderLines || p._count.workOrders) {
    // Products with order history are hidden, not deleted.
    await prisma.product.update({ where: { id: p.id }, data: { published: false } });
    logActivity(req, `unpublished product ${p.name}`, 'product', p.id);
    return res.status(204).end();
  }
  await prisma.product.delete({ where: { id: p.id } });
  logActivity(req, `deleted product ${p.name}`, 'product', p.id);
  res.status(204).end();
}));

/** Replaces the bill of materials (material per piece). */
r.put('/:id/materials', guard, ah(async (req, res) => {
  const { materials } = z.object({ materials: z.array(z.object({ itemId: id, qtyPerUnit: z.coerce.number().min(0.001).max(10_000), note: z.string().max(120).default('') })).max(40) }).parse(req.body);
  if (new Set(materials.map((m) => m.itemId)).size !== materials.length) throw new HttpError(400, 'Each material can be listed once');
  const p = await prisma.$transaction(async (tx) => {
    await tx.productMaterial.deleteMany({ where: { productId: req.params.id } });
    if (materials.length) await tx.productMaterial.createMany({ data: materials.map((m) => ({ ...m, productId: req.params.id })) });
    return tx.product.findUniqueOrThrow({ where: { id: req.params.id }, include });
  });
  logActivity(req, `updated the bill of materials for ${p.name}`, 'product', p.id);
  res.json(withCost(p));
}));

export default r;
