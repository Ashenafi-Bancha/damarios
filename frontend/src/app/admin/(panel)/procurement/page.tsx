'use client';

import { useState } from 'react';
import { Plus, Truck } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, Tabs, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, F, fmtQty, money, n, post, Status, Table } from '@/components/admin/erp';
import { gcDate } from '@/lib/format';

interface Item { id: string; name: string; unit: string; unitCost: string | number; quantity: string | number; reserved: string | number; supplier?: { id: string; name: string } | null }
interface PR { id: string; code: string; quantity: string | number; reason: string; status: string; requestedBy: string; decidedBy?: string | null; createdAt: string; isDemo: boolean; item: Item; workOrder?: { code: string; title: string } | null; purchaseOrder?: { code: string } | null }
interface PO {
  id: string; code: string; status: string; expectedDate?: string | null; notes: string; approvedBy?: string | null; invoiceNo?: string | null; paid: string | number; createdBy: string; createdAt: string; isDemo: boolean;
  supplier: { id: string; name: string }; total: number; receivedValue: number; balance: number;
  lines: { id: string; quantity: string | number; unitCost: string | number; received: string | number; item: { name: string; unit: string } }[];
  requests: { code: string }[]; receipts: { id: string; code: string; createdAt: string; receivedBy: string }[];
}

export default function ProcurementPage() {
  const [tab, setTab] = useState<'requests' | 'orders' | 'suppliers'>('requests');
  const prs = useApi<{ rows: PR[]; canApprove: boolean }>('/admin/procurement/requests');
  const pos = useApi<{ rows: PO[]; canApprove: boolean }>('/admin/procurement/orders');
  const suppliers = useApi<{ id: string; name: string; location: string; phone?: string; email?: string; supplies: string; rating?: number | null; isDemo: boolean }[]>('/admin/inventory/suppliers');
  const items = useApi<Item[]>('/admin/inventory/items');
  const { busy, error, run } = useAction();
  const [newPr, setNewPr] = useState(false);
  const [newPo, setNewPo] = useState(false);
  const [receive, setReceive] = useState<PO | null>(null);
  const [pay, setPay] = useState<PO | null>(null);
  const reload = () => { prs.reload(); pos.reload(); items.reload(); };
  const act = (path: string, body: unknown = {}) => run(async () => { await post(path, body); reload(); });

  const pending = prs.data?.rows.filter((r) => r.status === 'PENDING') ?? [];
  const approved = prs.data?.rows.filter((r) => r.status === 'APPROVED') ?? [];
  const openPos = pos.data?.rows.filter((p) => ['DRAFT', 'APPROVED', 'SENT', 'PARTIAL'].includes(p.status)) ?? [];

  return (
    <>
      <PageHeader title="Procurement" sub="Purchase requests → approval → purchase orders → goods received → supplier payment.">
        <button type="button" onClick={() => setNewPr(true)} className="a-btn a-btn-line"><Plus className="h-4 w-4" />Purchase request</button>
        <button type="button" onClick={() => setNewPo(true)} className="a-btn a-btn-gold"><Plus className="h-4 w-4" />Purchase order</button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Requests waiting for approval" value={pending.length} tone={pending.length ? 'warn' : 'muted'} />
        <Stat label="Approved, not yet ordered" value={approved.length} />
        <Stat label="Open purchase orders" value={openPos.length} note={money(openPos.reduce((s, p) => s + p.total, 0))} />
        <Stat label="Owed to suppliers" value={money(pos.data?.rows.reduce((s, p) => s + p.balance, 0) ?? 0)} />
      </div>
      <ErrorNote error={error} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'requests', name: 'Purchase requests', badge: pending.length }, { id: 'orders', name: 'Purchase orders' }, { id: 'suppliers', name: 'Suppliers' }]} />
      {tab === 'requests' && (
        <Card>
          {!prs.data ? <Loading /> : (
            <Table head={['Request', 'Material', 'Quantity', 'For', 'Status', '']} empty={!prs.data.rows.length}>
              {prs.data.rows.map((r) => (
                <tr key={r.id}>
                  <td className="td"><b>{r.code}</b><DemoTag show={r.isDemo} /><span className="block text-xs text-muted">{r.requestedBy} · {gcDate(r.createdAt)}</span></td>
                  <td className="td">{r.item.name}<span className="block text-xs text-muted">{r.item.supplier?.name ?? 'No supplier'}</span></td>
                  <td className="td">{fmtQty(r.quantity, r.item.unit)}<span className="block text-xs text-muted">≈ {money(n(r.quantity) * n(r.item.unitCost))}</span></td>
                  <td className="td">{r.workOrder ? `${r.workOrder.code}` : r.reason || '—'}</td>
                  <td className="td"><Status value={r.status} />{r.purchaseOrder && <span className="block text-xs text-muted">{r.purchaseOrder.code}</span>}</td>
                  <td className="td whitespace-nowrap text-right">
                    {r.status === 'PENDING' && prs.data!.canApprove && <><button type="button" disabled={busy} onClick={() => act(`/admin/procurement/requests/${r.id}/decision`, { decision: 'APPROVED' })} className="a-btn a-btn-ink min-h-[34px] px-3 text-xs">Approve</button> <button type="button" disabled={busy} onClick={() => act(`/admin/procurement/requests/${r.id}/decision`, { decision: 'REJECTED' })} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Reject</button></>}
                    {r.status === 'PENDING' && !prs.data!.canApprove && <span className="text-xs text-muted">Waiting for approval</span>}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      {tab === 'orders' && (
        <Card>
          {!pos.data ? <Loading /> : (
            <Table head={['Purchase order', 'Supplier', 'Lines', 'Value', 'Received / paid', 'Status', '']} empty={!pos.data.rows.length}>
              {pos.data.rows.map((p) => (
                <tr key={p.id}>
                  <td className="td"><b>{p.code}</b><DemoTag show={p.isDemo} /><span className="block text-xs text-muted">{gcDate(p.createdAt)}{p.expectedDate ? ` · expected ${gcDate(p.expectedDate)}` : ''}</span></td>
                  <td className="td">{p.supplier.name}{p.invoiceNo && <span className="block text-xs text-muted">Invoice {p.invoiceNo}</span>}</td>
                  <td className="td text-xs">{p.lines.map((l) => <span key={l.id} className="block">{l.item.name}: {fmtQty(l.received)}/{fmtQty(l.quantity, l.item.unit)}</span>)}</td>
                  <td className="td">{money(p.total)}</td>
                  <td className="td">{money(p.receivedValue)}<span className="block text-xs text-muted">paid {money(p.paid)}</span></td>
                  <td className="td"><Status value={p.status} /></td>
                  <td className="td whitespace-nowrap text-right">
                    {p.status === 'DRAFT' && pos.data!.canApprove && <button type="button" disabled={busy} onClick={() => act(`/admin/procurement/orders/${p.id}/approve`)} className="a-btn a-btn-ink min-h-[34px] px-3 text-xs">Approve</button>}
                    {p.status === 'APPROVED' && <button type="button" disabled={busy} onClick={() => act(`/admin/procurement/orders/${p.id}/send`)} className="a-btn a-btn-ink min-h-[34px] px-3 text-xs">Mark sent</button>}
                    {['APPROVED', 'SENT', 'PARTIAL'].includes(p.status) && <button type="button" onClick={() => setReceive(p)} className="a-btn a-btn-line ml-1 min-h-[34px] px-3 text-xs"><Truck className="h-3.5 w-3.5" />Receive</button>}
                    {p.balance > 0 && <button type="button" onClick={() => setPay(p)} className="a-btn a-btn-line ml-1 min-h-[34px] px-3 text-xs">Pay</button>}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      {tab === 'suppliers' && (
        <Card>
          <Table head={['Supplier', 'Location', 'Supplies', 'Contact', 'Rating']} empty={!suppliers.data?.length}>
            {suppliers.data?.map((s) => <tr key={s.id}><td className="td font-semibold">{s.name}<DemoTag show={s.isDemo} /></td><td className="td">{s.location}</td><td className="td">{s.supplies}</td><td className="td">{s.phone}<span className="block text-xs text-muted">{s.email}</span></td><td className="td">{s.rating ? '★'.repeat(s.rating) : '—'}</td></tr>)}
          </Table>
          <p className="mt-3 text-xs text-muted">Add or edit suppliers in Inventory → Suppliers.</p>
        </Card>
      )}

      {newPr && (
        <Modal open onClose={() => setNewPr(false)} title="New purchase request">
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post('/admin/procurement/requests', { itemId: f.get('itemId'), quantity: Number(f.get('quantity')), reason: f.get('reason') || '' }))) { setNewPr(false); reload(); } }} className="flex flex-col gap-3">
            <F label="Material"><select name="itemId" required className="a-input">{items.data?.map((i) => <option key={i.id} value={i.id}>{i.name} · {fmtQty(n(i.quantity) - n(i.reserved), i.unit)} free</option>)}</select></F>
            <F label="Quantity"><input name="quantity" type="number" step="0.01" min={0.01} required className="a-input" /></F>
            <F label="Reason"><input name="reason" maxLength={300} className="a-input" /></F>
            <ErrorNote error={error} />
            <button type="submit" disabled={busy} className="a-btn a-btn-ink">Send for approval</button>
          </form>
        </Modal>
      )}
      {newPo && <NewPo approved={approved} items={items.data ?? []} suppliers={suppliers.data ?? []} onClose={() => setNewPo(false)} onDone={() => { setNewPo(false); reload(); setTab('orders'); }} />}
      {receive && (
        <Modal open onClose={() => setReceive(null)} title={`Goods received · ${receive.code}`}>
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const lines = receive.lines.map((l) => ({ lineId: l.id, quantity: Number(f.get(l.id) || 0) })).filter((l) => l.quantity > 0); if (await run(() => post(`/admin/procurement/orders/${receive.id}/receive`, { lines, note: f.get('note') || '' }))) { setReceive(null); reload(); } }} className="flex flex-col gap-3">
            {receive.lines.map((l) => <F key={l.id} label={`${l.item.name} (${fmtQty(n(l.quantity) - n(l.received), l.item.unit)} outstanding)`}><input name={l.id} type="number" step="0.01" min={0} max={n(l.quantity) - n(l.received)} defaultValue={n(l.quantity) - n(l.received)} className="a-input" /></F>)}
            <F label="Note (delivery note no., condition)"><input name="note" maxLength={300} className="a-input" /></F>
            <ErrorNote error={error} />
            <button type="submit" disabled={busy} className="a-btn a-btn-ink">Receive into stock</button>
          </form>
        </Modal>
      )}
      {pay && (
        <Modal open onClose={() => setPay(null)} title={`Pay supplier · ${pay.code}`}>
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post(`/admin/procurement/orders/${pay.id}/pay`, { amount: Number(f.get('amount')), method: f.get('method'), invoiceNo: f.get('invoiceNo') || null }))) { setPay(null); reload(); } }} className="flex flex-col gap-3">
            <p className="text-sm text-muted">{pay.supplier.name} · received {money(pay.receivedValue)} · paid {money(pay.paid)}</p>
            <F label="Amount (ETB)"><input name="amount" type="number" step="0.01" min={0.01} max={pay.balance} defaultValue={pay.balance} required className="a-input" /></F>
            <F label="Method"><select name="method" className="a-input"><option value="BANK">Bank</option><option value="CASH">Cash</option><option value="TELEBIRR">telebirr</option><option value="CBE_BIRR">CBE Birr</option></select></F>
            <F label="Supplier invoice no."><input name="invoiceNo" defaultValue={pay.invoiceNo ?? ''} maxLength={60} className="a-input" /></F>
            <ErrorNote error={error} />
            <button type="submit" disabled={busy} className="a-btn a-btn-ink">Record payment</button>
          </form>
        </Modal>
      )}
    </>
  );
}

function NewPo({ approved, items, suppliers, onClose, onDone }: { approved: PR[]; items: Item[]; suppliers: { id: string; name: string }[]; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAction();
  const [picked, setPicked] = useState<string[]>(approved.map((p) => p.id));
  const [lines, setLines] = useState<{ itemId: string; quantity: number; unitCost: number }[]>([]);
  const firstSupplier = approved[0]?.item.supplier?.id ?? suppliers[0]?.id;
  return (
    <Modal open onClose={onClose} title="New purchase order" wide>
      <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post('/admin/procurement/orders', { supplierId: f.get('supplierId'), expectedDate: f.get('expectedDate') || null, notes: f.get('notes') || '', requestIds: picked, lines: lines.filter((l) => l.itemId && l.quantity > 0) }))) onDone(); }} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <F label="Supplier"><select name="supplierId" required defaultValue={firstSupplier} className="a-input">{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></F>
          <F label="Expected delivery"><input name="expectedDate" type="date" className="a-input" /></F>
        </div>
        {approved.length > 0 && (
          <fieldset><legend className="mb-2 text-[13px] font-semibold">Approved purchase requests</legend>
            {approved.map((p) => <label key={p.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked((x) => (e.target.checked ? [...x, p.id] : x.filter((y) => y !== p.id)))} />{p.code} · {p.item.name} · {fmtQty(p.quantity, p.item.unit)} · {money(n(p.quantity) * n(p.item.unitCost))}</label>)}
          </fieldset>
        )}
        <fieldset className="flex flex-col gap-2"><legend className="mb-1 text-[13px] font-semibold">Other lines</legend>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_110px_120px] gap-2">
              <select value={l.itemId} onChange={(e) => { const it = items.find((x) => x.id === e.target.value); setLines((ls) => ls.map((x, j) => (j === i ? { ...x, itemId: e.target.value, unitCost: n(it?.unitCost) } : x))); }} className="a-input"><option value="">Material…</option>{items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}</select>
              <input type="number" min={0} step="0.01" placeholder="Qty" value={l.quantity || ''} onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} className="a-input" />
              <input type="number" min={0} step="0.01" placeholder="Unit cost" value={l.unitCost || ''} onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, unitCost: Number(e.target.value) } : x)))} className="a-input" />
            </div>
          ))}
          <button type="button" onClick={() => setLines((l) => [...l, { itemId: '', quantity: 0, unitCost: 0 }])} className="a-btn a-btn-line self-start"><Plus className="h-4 w-4" />Add line</button>
        </fieldset>
        <F label="Notes"><input name="notes" maxLength={2000} className="a-input" /></F>
        <ErrorNote error={error} />
        <button type="submit" disabled={busy} className="a-btn a-btn-ink">Create purchase order</button>
      </form>
    </Modal>
  );
}
