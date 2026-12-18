'use client';
/* eslint-disable @next/next/no-img-element -- uploaded photos of any size */

import { useState } from 'react';
import { ImagePlus, Plus, Search, Trash2 } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, F, fmtQty, money, n, post, Table } from '@/components/admin/erp';
import { api, uploadImage } from '@/lib/api';

interface Mat { itemId: string; qtyPerUnit: string | number; note: string; item: { id: string; name: string; unit: string; unitCost: string | number } }
interface Product {
  id: string; name: string; slug?: string | null; sku?: string | null; category: string; division: string; description: string; price?: string | number | null; minOrder: number; sizes: string; colors: string; stock: number; reserved: number;
  specs: string; imageUrl?: string | null; gallery: string[]; featured: boolean; published: boolean; sortOrder: number; isDemo: boolean; materials: Mat[]; materialCost: number;
}

export default function CatalogPage() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const list = useApi<Product[]>(`/admin/catalog?${new URLSearchParams({ ...(q ? { q } : {}), ...(category ? { category } : {}) })}`);
  const cats = useApi<string[]>('/admin/catalog/categories');
  const [edit, setEdit] = useState<Product | 'new' | null>(null);
  const [bom, setBom] = useState<Product | null>(null);
  const rows = list.data ?? [];

  return (
    <>
      <PageHeader title="Catalog & bill of materials" sub="Products shown on the website shop, their prices, stock and the materials each piece needs.">
        <button type="button" onClick={() => setEdit('new')} className="a-btn a-btn-gold"><Plus className="h-4 w-4" />Add product</button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Products" value={rows.length} note={`${rows.filter((p) => p.published).length} on the website`} />
        <Stat label="Finished pieces in stock" value={rows.reduce((s, p) => s + p.stock, 0).toLocaleString('en-US')} />
        <Stat label="Held for orders" value={rows.reduce((s, p) => s + p.reserved, 0).toLocaleString('en-US')} />
        <Stat label="Without a bill of materials" value={rows.filter((p) => !p.materials.length).length} tone={rows.some((p) => !p.materials.length) ? 'warn' : 'good'} />
      </div>
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <label className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or SKU" className="a-input w-full pl-9" /></label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="a-input"><option value="">All categories</option>{cats.data?.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        </div>
        <ErrorNote error={list.error} />
        {!list.data ? <Loading /> : (
          <Table head={['Product', 'Category', 'Price', 'Stock', 'Material cost / pc', 'Margin', '']} empty={!rows.length}>
            {rows.map((p) => {
              const price = n(p.price) / 1.15;
              return (
                <tr key={p.id}>
                  <td className="td"><div className="flex items-center gap-3">{p.imageUrl ? <img src={p.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" /> : <span className="h-11 w-11 rounded-lg bg-paper" />}<span><b>{p.name}</b><DemoTag show={p.isDemo} />{!p.published && <span className="ml-1 text-xs text-muted">(hidden)</span>}<span className="block text-xs text-muted">{p.sku ?? 'No SKU'}{p.featured ? ' · featured' : ''}</span></span></div></td>
                  <td className="td">{p.category}</td>
                  <td className="td">{p.price ? money(p.price) : <span className="text-muted">Quote only</span>}<span className="block text-xs text-muted">min. {p.minOrder}</span></td>
                  <td className="td">{p.stock}{p.reserved ? <span className="block text-xs text-muted">{p.reserved} held</span> : null}</td>
                  <td className="td">{p.materials.length ? money(p.materialCost) : <span className="text-xs text-[#6B4A00]">No BOM</span>}</td>
                  <td className="td">{p.price && p.materials.length ? `${Math.round(((price - p.materialCost) / price) * 100)}%` : '—'}</td>
                  <td className="td whitespace-nowrap text-right"><button type="button" onClick={() => setBom(p)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Materials</button> <button type="button" onClick={() => setEdit(p)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Edit</button></td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {edit && <ProductForm p={edit === 'new' ? null : edit} cats={cats.data ?? []} onClose={() => setEdit(null)} onDone={() => { setEdit(null); list.reload(); }} />}
      {bom && <BomEditor p={bom} onClose={() => setBom(null)} onDone={() => { setBom(null); list.reload(); }} />}
    </>
  );
}

function ProductForm({ p, cats, onClose, onDone }: { p: Product | null; cats: string[]; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAction();
  const [image, setImage] = useState(p?.imageUrl ?? '');
  const [gallery, setGallery] = useState<string[]>(p?.gallery ?? []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: f.get('name'), sku: f.get('sku') || null, category: f.get('category'), description: f.get('description') || '', price: f.get('price') === '' ? null : Number(f.get('price')),
      minOrder: Number(f.get('minOrder') || 1), sizes: f.get('sizes') || '', colors: f.get('colors') || '', stock: Number(f.get('stock') || 0), specs: f.get('specs') || '',
      imageUrl: image || null, gallery, featured: f.get('featured') === 'on', published: f.get('published') === 'on', sortOrder: Number(f.get('sortOrder') || 0),
    };
    if (await run(() => (p ? api(`/admin/catalog/${p.id}`, { method: 'PATCH', body }) : post('/admin/catalog', body)))) onDone();
  }
  async function pick(e: React.ChangeEvent<HTMLInputElement>, main: boolean) {
    const file = e.target.files?.[0];
    if (!file) return;
    await run(async () => { const url = await uploadImage(file, 'admin'); if (main) setImage(url); else setGallery((g) => [...g, url].slice(0, 12)); });
  }
  return (
    <Modal open onClose={onClose} title={p ? `Edit ${p.name}` : 'Add product'} wide>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <F label="Name"><input name="name" required minLength={2} maxLength={120} defaultValue={p?.name} className="a-input" /></F>
        <F label="SKU"><input name="sku" maxLength={40} defaultValue={p?.sku ?? ''} className="a-input" /></F>
        <F label="Category"><input name="category" list="cats" required defaultValue={p?.category ?? 'Custom Apparel'} className="a-input" /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></F>
        <F label="Price incl. VAT (ETB)" hint="Leave empty for quote-only products."><input name="price" type="number" min={0} step="0.01" defaultValue={p?.price ? n(p.price) : ''} className="a-input" /></F>
        <F label="Minimum order"><input name="minOrder" type="number" min={1} defaultValue={p?.minOrder ?? 1} className="a-input" /></F>
        <F label="Finished stock (pieces)"><input name="stock" type="number" min={0} defaultValue={p?.stock ?? 0} className="a-input" /></F>
        <F label="Sizes" hint="Comma separated, e.g. S, M, L, XL"><input name="sizes" maxLength={200} defaultValue={p?.sizes} className="a-input" /></F>
        <F label="Colors"><input name="colors" maxLength={200} defaultValue={p?.colors} className="a-input" /></F>
        <F label="Description" className="sm:col-span-2"><textarea name="description" rows={3} maxLength={3000} defaultValue={p?.description} className="a-input" /></F>
        <F label="Specifications" className="sm:col-span-2" hint="One per line, e.g. Fabric: 65/35 poly-cotton twill"><textarea name="specs" rows={3} maxLength={3000} defaultValue={p?.specs} className="a-input" /></F>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <span className="text-[13px] font-semibold">Photos</span>
          <div className="flex flex-wrap items-center gap-2">
            
            {image && <img src={image} alt="Main" className="h-20 w-20 rounded-lg object-cover ring-2 ring-teal" />}
            {gallery.map((g) => <span key={g} className="relative"><img src={g} alt="" className="h-20 w-20 rounded-lg object-cover" /><button type="button" onClick={() => setGallery((x) => x.filter((y) => y !== g))} aria-label="Remove photo" className="absolute -right-1 -top-1 rounded-full bg-white p-1 shadow"><Trash2 className="h-3 w-3" /></button></span>)}
            <label className="a-btn a-btn-line cursor-pointer"><ImagePlus className="h-4 w-4" />Main photo<input type="file" accept="image/*" hidden onChange={(e) => pick(e, true)} /></label>
            <label className="a-btn a-btn-line cursor-pointer"><Plus className="h-4 w-4" />Gallery<input type="file" accept="image/*" hidden onChange={(e) => pick(e, false)} /></label>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={p?.published ?? true} />Show on the website</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={p?.featured} />Featured</label>
        <F label="Sort order"><input name="sortOrder" type="number" defaultValue={p?.sortOrder ?? 0} className="a-input" /></F>
        <div className="sm:col-span-2"><ErrorNote error={error} /></div>
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" disabled={busy} className="a-btn a-btn-ink flex-1">Save</button>
          {p && <button type="button" disabled={busy} onClick={() => run(async () => { await api(`/admin/catalog/${p.id}`, { method: 'DELETE' }); onDone(); })} className="a-btn a-btn-line">Delete</button>}
        </div>
      </form>
    </Modal>
  );
}

function BomEditor({ p, onClose, onDone }: { p: Product; onClose: () => void; onDone: () => void }) {
  const items = useApi<{ id: string; name: string; unit: string; unitCost: string | number }[]>('/admin/inventory/items');
  const [rows, setRows] = useState(p.materials.map((m) => ({ itemId: m.itemId, qtyPerUnit: n(m.qtyPerUnit), note: m.note })));
  const { busy, error, run } = useAction();
  const cost = rows.reduce((s, r) => s + r.qtyPerUnit * n(items.data?.find((i) => i.id === r.itemId)?.unitCost), 0);
  return (
    <Modal open onClose={onClose} title={`Bill of materials · ${p.name}`} wide>
      <p className="mb-4 text-sm text-muted">Material needed for one finished piece (including cutting waste). Production orders multiply this by the quantity, reserve it from inventory and flag shortages.</p>
      {!items.data ? <Loading /> : (
        <div className="flex flex-col gap-2">
          {rows.map((r, i) => {
            const it = items.data!.find((x) => x.id === r.itemId);
            return (
              <div key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_120px_1fr_110px_36px]">
                <select value={r.itemId} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, itemId: e.target.value } : y)))} className="a-input"><option value="">Material…</option>{items.data!.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}</select>
                <input type="number" min={0.001} step="0.001" value={r.qtyPerUnit || ''} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, qtyPerUnit: Number(e.target.value) } : y)))} className="a-input" aria-label="Quantity per piece" placeholder={it?.unit ?? 'qty'} />
                <input value={r.note} maxLength={120} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, note: e.target.value } : y)))} className="a-input" placeholder="Note (e.g. body + sleeves)" />
                <span className="text-right text-sm">{it ? money(r.qtyPerUnit * n(it.unitCost)) : '—'}</span>
                <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label="Remove" className="flex justify-center text-muted"><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
          <button type="button" onClick={() => setRows((x) => [...x, { itemId: '', qtyPerUnit: 0, note: '' }])} className="a-btn a-btn-line self-start"><Plus className="h-4 w-4" />Add material</button>
          <div className="mt-2 flex flex-wrap justify-between rounded-xl bg-paper p-3 text-sm"><span>Material cost per piece: <b>{money(cost)}</b></span>{p.price && <span>Price ex. VAT {money(n(p.price) / 1.15)} · margin before labor {Math.round(((n(p.price) / 1.15 - cost) / (n(p.price) / 1.15)) * 100)}%</span>}<span className="text-muted">For 100 pcs: {rows.filter((r) => r.itemId).map((r) => `${fmtQty(r.qtyPerUnit * 100, items.data!.find((x) => x.id === r.itemId)?.unit)}`).join(' · ')}</span></div>
          <ErrorNote error={error} />
          <button type="button" disabled={busy} onClick={async () => { if (await run(() => api(`/admin/catalog/${p.id}/materials`, { method: 'PUT', body: { materials: rows.filter((r) => r.itemId && r.qtyPerUnit > 0) } }))) onDone(); }} className="a-btn a-btn-ink">Save bill of materials</button>
        </div>
      )}
    </Modal>
  );
}
