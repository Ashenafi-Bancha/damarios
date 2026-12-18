'use client';
/* eslint-disable @next/next/no-img-element -- uploaded photos of any size */

import { useEffect, useMemo, useState } from 'react';
import { Copy, FileText, Plus, Send, Trash2 } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, Tabs, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, ExportButton, F, money, n, post, PrintButton, Status, Table } from '@/components/admin/erp';
import { api } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { gcDate } from '@/lib/format';

interface Line { productId?: string | null; description: string; quantity: number; unitPrice: number | string }
interface Quote {
  id: string; code: string; title: string; status: string; validUntil: string; taxRate: number | string; discount: number | string; leadDays: number; notes: string; terms: string; token: string;
  preparedBy?: string | null; sentAt?: string | null; decidedAt?: string | null; decidedBy?: string | null; createdAt: string; isDemo: boolean;
  customer: { id: string; name: string; phone?: string | null; email?: string | null; address?: string | null }; request?: { code: string; name: string } | null; order?: { code: string; stage: string } | null;
  lines: (Line & { id: string })[]; subtotal: number; tax: number; total: number;
}
interface Req { id: string; type: string; code?: string | null; name: string; company?: string | null; product?: string | null; quantity?: string | null; message: string; status: string; createdAt: string; isDemo: boolean; details?: Record<string, string> | null; attachmentUrl?: string | null; attachments?: string[]; quotations: { id: string; code: string; status: string }[] }

export default function QuotationsPage() {
  const [status, setStatus] = useState<'all' | 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED' | 'EXPIRED'>('all');
  const list = useApi<{ rows: Quote[]; canApprove: boolean }>(`/admin/quotations${status === 'all' ? '' : `?status=${status}`}`);
  const all = useApi<Req[]>('/admin/requests?status=NEW');
  // Employer, supplier and partnership messages are not sales inquiries.
  const reqs = { ...all, data: all.data?.filter((r) => !['PLACEMENT', 'SUPPLIER', 'PARTNERSHIP'].includes(r.type)) };
  const [open, setOpen] = useState<Quote | null>(null);
  const [create, setCreate] = useState<{ request?: Req } | null>(null);
  const rows = list.data?.rows ?? [];
  const reload = () => { list.reload(); reqs.reload(); };

  return (
    <>
      <PageHeader title="Quotations" sub="Prepared by sales, approved by a manager, approved by the customer online or recorded here. Approval creates the sales order.">
        <ExportButton kind="quotations" />
        <button type="button" onClick={() => setCreate({})} className="a-btn a-btn-gold"><Plus className="h-4 w-4" />New quotation</button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="New inquiries to quote" value={reqs.data?.length ?? '—'} tone={reqs.data?.length ? 'warn' : 'muted'} />
        <Stat label="Drafts waiting for approval" value={rows.filter((q) => q.status === 'DRAFT').length} />
        <Stat label="Sent, waiting for customer" value={rows.filter((q) => q.status === 'SENT').length} note={money(rows.filter((q) => q.status === 'SENT').reduce((s, q) => s + q.total, 0))} />
        <Stat label="Approved (win rate)" value={rows.filter((q) => q.status === 'APPROVED').length} note={`${Math.round((rows.filter((q) => q.status === 'APPROVED').length / Math.max(1, rows.filter((q) => ['APPROVED', 'REJECTED', 'EXPIRED'].includes(q.status)).length)) * 100)}% of decided`} tone="good" />
      </div>
      {!!reqs.data?.length && (
        <Card title="New inquiries">
          <ul className="divide-y divide-[#EEF2F8]">
            {reqs.data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0"><p className="font-semibold">{r.code} · {r.company || r.name}<DemoTag show={r.isDemo} /></p><p className="truncate text-sm text-muted">{[r.product, r.quantity].filter(Boolean).join(' · ')} — {r.message}</p></div>
                <button type="button" onClick={() => setCreate({ request: r })} className="a-btn a-btn-ink"><FileText className="h-4 w-4" />Prepare quotation</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Tabs value={status} onChange={setStatus} tabs={[{ id: 'all', name: 'All' }, { id: 'DRAFT', name: 'Draft' }, { id: 'SENT', name: 'Sent' }, { id: 'APPROVED', name: 'Approved' }, { id: 'REJECTED', name: 'Declined' }, { id: 'EXPIRED', name: 'Expired' }]} />
      <Card>
        <ErrorNote error={list.error} />
        {!list.data ? <Loading /> : (
          <Table head={['Quotation', 'Customer', 'Total', 'Valid until', 'Status', 'Order']} empty={!rows.length}>
            {rows.map((q) => (
              <tr key={q.id} onClick={() => setOpen(q)} className="cursor-pointer hover:bg-paper">
                <td className="td"><b>{q.code}</b><DemoTag show={q.isDemo} /><span className="block text-xs text-muted">{q.title}</span></td>
                <td className="td">{q.customer.name}{q.request && <span className="block text-xs text-muted">from {q.request.code}</span>}</td>
                <td className="td font-semibold">{money(q.total)}</td>
                <td className="td">{gcDate(q.validUntil)}</td>
                <td className="td"><Status value={q.status} /></td>
                <td className="td">{q.order ? <span>{q.order.code}<span className="block text-xs text-muted">{q.order.stage.toLowerCase().replace(/_/g, ' ')}</span></span> : '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {open && <QuoteModal q={open} canApprove={!!list.data?.canApprove} onClose={() => setOpen(null)} onChange={async () => { reload(); setOpen(await api<Quote>(`/admin/quotations/${open.id}`)); }} onOpen={(q) => { reload(); setOpen(q); }} />}
      {create && <QuoteForm request={create.request} onClose={() => setCreate(null)} onDone={(q) => { setCreate(null); reload(); setOpen(q); }} />}
    </>
  );
}

function QuoteForm({ request, onClose, onDone }: { request?: Req; onClose: () => void; onDone: (q: Quote) => void }) {
  const customers = useApi<{ id: string; name: string; isDemo?: boolean }[]>('/admin/customers');
  const products = useApi<{ id: string; name: string; price?: string | number | null; materialCost: number }[]>('/admin/catalog');
  const [customerId, setCustomerId] = useState('');
  const [lines, setLines] = useState<Line[]>([{ description: request ? [request.product, request.details?.colors].filter(Boolean).join(', ') : '', quantity: Number(String(request?.quantity ?? '').replace(/[^\d]/g, '')) || 1, unitPrice: 0 }]);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(15);
  const { busy, error, run } = useAction();

  useEffect(() => { if (request) run(async () => { const c = await post<{ id: string }>(`/admin/requests/${request.id}/customer`); setCustomerId(c.id); customers.reload(); }); }, [request]); // eslint-disable-line react-hooks/exhaustive-deps
  const subtotal = lines.reduce((s, l) => s + n(l.quantity) * n(l.unitPrice), 0);
  const total = Math.max(0, subtotal - discount) * (1 + taxRate / 100);
  const cost = useMemo(() => lines.reduce((s, l) => s + n(l.quantity) * (products.data?.find((p) => p.id === l.productId)?.materialCost ?? 0), 0), [lines, products.data]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await run(async () => {
      const q = await post<Quote>('/admin/quotations', { customerId, requestId: request?.id ?? null, title: f.get('title'), validUntil: f.get('validUntil') || null, taxRate, discount, leadDays: Number(f.get('leadDays') || 30), notes: f.get('notes') || '', terms: f.get('terms'), lines: lines.map((l) => ({ ...l, unitPrice: n(l.unitPrice), quantity: n(l.quantity), productId: l.productId || null })) });
      onDone(q);
    });
  }
  const valid = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  return (
    <Modal open onClose={onClose} title={request ? `Quotation for ${request.code}` : 'New quotation'} wide>
      {request && <div className="mb-4 rounded-xl bg-paper p-3 text-sm"><p className="font-semibold">{request.company || request.name}: {request.product} · {request.quantity}</p><p className="text-muted">{request.message}</p>{request.details && <p className="mt-1 text-xs text-muted">{Object.entries(request.details).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>}
        {(request.attachmentUrl || request.attachments?.length) ? <div className="mt-2 flex gap-2">{[request.attachmentUrl, ...(request.attachments ?? [])].filter(Boolean).map((u) => <a key={u!} href={u!} target="_blank" rel="noreferrer"><img src={u!} alt="Attachment" className="h-14 w-14 rounded object-cover" /></a>)}</div> : null}</div>}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <F label="Customer"><select required value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="a-input"><option value="">Choose…</option>{customers.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></F>
          <F label="Title"><input name="title" required minLength={2} maxLength={160} defaultValue={request ? `${request.product ?? 'Garments'}${request.quantity ? `, ${request.quantity}` : ''}` : ''} className="a-input" /></F>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Lines</span>
          {lines.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[180px_1fr_90px_120px_36px]">
              <select value={l.productId ?? ''} onChange={(e) => { const p = products.data?.find((x) => x.id === e.target.value); setLines((ls) => ls.map((x, j) => (j === i ? { ...x, productId: e.target.value || null, description: x.description || p?.name || '', unitPrice: x.unitPrice || n(p?.price) } : x))); }} className="a-input"><option value="">Product (optional)</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <input required minLength={2} maxLength={200} placeholder="Description" value={l.description} onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} className="a-input" />
              <input type="number" min={1} required value={l.quantity} onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} className="a-input" aria-label="Quantity" />
              <input type="number" min={0} step="0.01" required value={l.unitPrice} onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, unitPrice: e.target.value } : x)))} className="a-input" aria-label="Unit price" />
              <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} disabled={lines.length === 1} aria-label="Remove line" className="flex items-center justify-center text-muted disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => setLines((l) => [...l, { description: '', quantity: 1, unitPrice: 0 }])} className="a-btn a-btn-line self-start"><Plus className="h-4 w-4" />Add line</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <F label="Discount (ETB)"><input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="a-input" /></F>
          <F label="VAT %"><input type="number" min={0} max={50} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className="a-input" /></F>
          <F label="Lead time (days)"><input name="leadDays" type="number" min={1} max={365} defaultValue={30} className="a-input" /></F>
          <F label="Valid until"><input name="validUntil" type="date" defaultValue={valid} className="a-input" /></F>
        </div>
        <div className="flex flex-wrap justify-between gap-3 rounded-xl bg-paper p-3 text-sm"><span>Subtotal {money(subtotal)} · total incl. VAT <b>{money(total)}</b></span>{cost > 0 && <span className="text-muted">Material cost (BOM) {money(cost)} · margin before labor {Math.round(((Math.max(0, subtotal - discount) - cost) / Math.max(1, subtotal - discount)) * 100)}%</span>}</div>
        <F label="Terms"><textarea name="terms" rows={2} maxLength={3000} defaultValue="50% deposit on approval, balance before dispatch. Prices in Ethiopian birr, VAT included as shown." className="a-input" /></F>
        <F label="Internal notes"><input name="notes" maxLength={3000} className="a-input" /></F>
        <ErrorNote error={error} />
        <button type="submit" disabled={busy || !customerId} className="a-btn a-btn-ink">Save draft</button>
      </form>
    </Modal>
  );
}

function QuoteModal({ q, canApprove, onClose, onChange, onOpen }: { q: Quote; canApprove: boolean; onClose: () => void; onChange: () => void; onOpen: (q: Quote) => void }) {
  const { busy, error, run } = useAction();
  const [by, setBy] = useState('');
  const link = typeof window !== 'undefined' ? `${window.location.origin}/quote/${q.token}` : '';
  return (
    <Modal open onClose={onClose} title={`${q.code} · ${q.title}`} wide>
      <div className="mb-4 flex flex-wrap items-center gap-2"><Status value={q.status} /><DemoTag show={q.isDemo} />{q.order && <span className="text-sm">Order {q.order.code}</span>}<span className="text-sm text-muted">Prepared by {q.preparedBy}{q.decidedBy ? ` · decided by ${q.decidedBy}` : ''}</span></div>
      <div id="print-area" className="flex flex-col gap-4 text-sm">
        <div className="flex items-start justify-between border-b border-[#DCE4F0] pb-4"><div><p className="font-display text-lg font-bold">{BRAND.name}</p><p className="text-muted">Wolaita Sodo, Ethiopia · +251 909 184 591</p></div><div className="text-right"><p className="font-display text-xl font-bold">QUOTATION</p><p>{q.code}</p><p className="text-muted">{gcDate(q.createdAt)} · valid until {gcDate(q.validUntil)}</p></div></div>
        <div><p className="text-xs text-muted">For</p><p className="font-semibold">{q.customer.name}</p><p>{q.customer.address}</p><p>{[q.customer.phone, q.customer.email].filter(Boolean).join(' · ')}</p></div>
        <table className="w-full"><thead><tr><th className="th">Description</th><th className="th text-right">Qty</th><th className="th text-right">Unit price</th><th className="th text-right">Amount</th></tr></thead>
          <tbody>{q.lines.map((l) => <tr key={l.id}><td className="td">{l.description}</td><td className="td text-right">{l.quantity}</td><td className="td text-right">{money(l.unitPrice)}</td><td className="td text-right">{money(n(l.unitPrice) * l.quantity)}</td></tr>)}</tbody></table>
        <div className="ml-auto w-64 text-sm"><p className="flex justify-between"><span>Subtotal</span><span>{money(q.subtotal)}</span></p>{n(q.discount) > 0 && <p className="flex justify-between"><span>Discount</span><span>− {money(q.discount)}</span></p>}<p className="flex justify-between"><span>VAT {n(q.taxRate)}%</span><span>{money(q.tax)}</span></p><p className="flex justify-between border-t pt-1 font-bold"><span>Total</span><span>{money(q.total)}</span></p></div>
        <p><b>Lead time:</b> {q.leadDays} days. <b>Terms:</b> {q.terms}</p>
      </div>
      {q.notes && <p className="mt-3 rounded-lg bg-paper p-3 text-xs text-muted">Internal: {q.notes}</p>}
      <ErrorNote error={error} />
      <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-[#DCE4F0] pt-4">
        {q.status === 'DRAFT' && (canApprove
          ? <button type="button" disabled={busy} onClick={() => run(async () => { await post(`/admin/quotations/${q.id}/send`); onChange(); })} className="a-btn a-btn-ink"><Send className="h-4 w-4" />Approve & send to customer</button>
          : <span className="text-sm text-muted">Waiting for a manager to approve and send.</span>)}
        {q.status === 'DRAFT' && <button type="button" disabled={busy} onClick={() => run(async () => { await api(`/admin/quotations/${q.id}`, { method: 'DELETE' }); onClose(); onChange(); })} className="a-btn a-btn-line">Delete draft</button>}
        {q.status === 'SENT' && <>
          <button type="button" onClick={() => navigator.clipboard?.writeText(link)} className="a-btn a-btn-line"><Copy className="h-4 w-4" />Copy customer link</button>
          <F label="Customer’s answer received by phone or letter, from"><input value={by} onChange={(e) => setBy(e.target.value)} placeholder="Name and role" className="a-input" /></F>
          <button type="button" disabled={busy || by.length < 2} onClick={() => run(async () => { await post(`/admin/quotations/${q.id}/decision`, { decision: 'APPROVED', by }); onChange(); })} className="a-btn a-btn-ink">Record approval → order</button>
          <button type="button" disabled={busy || by.length < 2} onClick={() => run(async () => { await post(`/admin/quotations/${q.id}/decision`, { decision: 'REJECTED', by }); onChange(); })} className="a-btn a-btn-line">Record decline</button>
        </>}
        {['SENT', 'REJECTED', 'EXPIRED'].includes(q.status) && <button type="button" disabled={busy} onClick={() => run(async () => onOpen(await post<Quote>(`/admin/quotations/${q.id}/revise`)))} className="a-btn a-btn-line">Revise (new draft)</button>}
        <span className="ml-auto"><PrintButton /></span>
      </div>
    </Modal>
  );
}
