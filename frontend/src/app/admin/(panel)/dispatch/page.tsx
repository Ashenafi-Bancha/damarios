'use client';

import { useState } from 'react';
import { PackageCheck, Truck } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, F, post, PrintButton, Status, Table } from '@/components/admin/erp';
import { BRAND } from '@/lib/brand';
import { gcDate } from '@/lib/format';

interface Shipment { id: string; code: string; quantity: number; packages: number; carrier: string; address: string; status: string; dispatchedAt?: string | null; deliveredAt?: string | null; receivedBy?: string | null; notes: string; createdAt: string; isDemo: boolean; order: { id: string; code: string; title: string; quantity: number; customer?: { name: string; phone?: string | null } | null } }
interface Ready { id: string; code: string; title: string; quantity: number; shipped: number; dueDate?: string | null; deliveryAddress?: string | null; customer?: { name: string } | null; isDemo: boolean }

export default function DispatchPage() {
  const d = useApi<{ rows: Shipment[]; ready: Ready[] }>('/admin/dispatch');
  const { busy, error, run } = useAction();
  const [pack, setPack] = useState<Ready | null>(null);
  const [note, setNote] = useState<Shipment | null>(null);
  const [deliver, setDeliver] = useState<Shipment | null>(null);
  const rows = d.data?.rows ?? [];

  return (
    <>
      <PageHeader title="Dispatch & delivery" sub="Pack finished orders, print delivery notes, record dispatch and the customer’s signature." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ready to dispatch" value={d.data?.ready.length ?? '—'} />
        <Stat label="Packed" value={rows.filter((r) => r.status === 'PACKED').length} />
        <Stat label="On the way" value={rows.filter((r) => r.status === 'DISPATCHED').length} />
        <Stat label="Delivered" value={rows.filter((r) => r.status === 'DELIVERED').length} tone="good" />
      </div>
      <ErrorNote error={error || d.error} />
      <Card title="Ready to dispatch">
        {!d.data ? <Loading /> : d.data.ready.length === 0 ? <p className="text-sm text-muted">No finished orders waiting.</p> : (
          <ul className="divide-y divide-[#EEF2F8]">
            {d.data.ready.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="font-semibold">{o.code} · {o.title}<DemoTag show={o.isDemo} /></p><p className="text-sm text-muted">{o.customer?.name} · {o.shipped}/{o.quantity} pcs shipped{o.dueDate ? ` · due ${gcDate(o.dueDate)}` : ''}</p></div>
                <button type="button" onClick={() => setPack(o)} className="a-btn a-btn-ink"><PackageCheck className="h-4 w-4" />Pack & create delivery note</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Delivery notes">
        <Table head={['Delivery note', 'Order', 'Pieces', 'Carrier', 'Status', '']} empty={!rows.length}>
          {rows.map((s) => (
            <tr key={s.id}>
              <td className="td"><b>{s.code}</b><DemoTag show={s.isDemo} /><span className="block text-xs text-muted">{gcDate(s.createdAt)}</span></td>
              <td className="td">{s.order.code}<span className="block text-xs text-muted">{s.order.customer?.name}</span></td>
              <td className="td">{s.quantity} pcs · {s.packages} pkg</td>
              <td className="td">{s.carrier || '—'}</td>
              <td className="td"><Status value={s.status} />{s.deliveredAt && <span className="block text-xs text-muted">{gcDate(s.deliveredAt)} · {s.receivedBy}</span>}</td>
              <td className="td whitespace-nowrap text-right">
                <button type="button" onClick={() => setNote(s)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Delivery note</button>
                {s.status === 'PACKED' && <button type="button" disabled={busy} onClick={() => run(async () => { await post(`/admin/dispatch/${s.id}/status`, { status: 'DISPATCHED' }); d.reload(); })} className="a-btn a-btn-ink ml-1 min-h-[34px] px-3 text-xs"><Truck className="h-3.5 w-3.5" />Dispatch</button>}
                {s.status === 'DISPATCHED' && <button type="button" onClick={() => setDeliver(s)} className="a-btn a-btn-ink ml-1 min-h-[34px] px-3 text-xs">Delivered</button>}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {pack && (
        <Modal open onClose={() => setPack(null)} title={`Pack · ${pack.code}`}>
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post('/admin/dispatch', { orderId: pack.id, quantity: Number(f.get('quantity')), packages: Number(f.get('packages')), carrier: f.get('carrier') || '', address: f.get('address') || '', notes: f.get('notes') || '' }))) { setPack(null); d.reload(); } }} className="flex flex-col gap-3">
            <F label="Pieces in this delivery"><input name="quantity" type="number" min={1} max={pack.quantity - pack.shipped} defaultValue={pack.quantity - pack.shipped} required className="a-input" /></F>
            <F label="Packages / cartons"><input name="packages" type="number" min={1} defaultValue={1} required className="a-input" /></F>
            <F label="Carrier / vehicle"><input name="carrier" maxLength={120} className="a-input" /></F>
            <F label="Delivery address"><input name="address" maxLength={300} defaultValue={pack.deliveryAddress ?? ''} className="a-input" /></F>
            <F label="Notes"><input name="notes" maxLength={500} className="a-input" /></F>
            <ErrorNote error={error} />
            <button type="submit" disabled={busy} className="a-btn a-btn-ink">Create delivery note</button>
          </form>
        </Modal>
      )}
      {deliver && (
        <Modal open onClose={() => setDeliver(null)} title={`Delivered · ${deliver.code}`}>
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post(`/admin/dispatch/${deliver.id}/status`, { status: f.get('status'), receivedBy: f.get('receivedBy') || null }))) { setDeliver(null); d.reload(); } }} className="flex flex-col gap-3">
            <F label="Result"><select name="status" className="a-input"><option value="DELIVERED">Delivered and signed for</option><option value="RETURNED">Returned</option></select></F>
            <F label="Received by"><input name="receivedBy" maxLength={120} className="a-input" /></F>
            <ErrorNote error={error} />
            <button type="submit" disabled={busy} className="a-btn a-btn-ink">Save</button>
          </form>
        </Modal>
      )}
      {note && (
        <Modal open onClose={() => setNote(null)} title={`Delivery note ${note.code}`} wide>
          <div id="print-area" className="flex flex-col gap-4 text-sm">
            <div className="flex items-start justify-between border-b border-[#DCE4F0] pb-4"><div><p className="font-display text-lg font-bold">{BRAND.name}</p><p className="text-muted">Wolaita Sodo, Ethiopia</p></div><div className="text-right"><p className="font-display text-xl font-bold">DELIVERY NOTE</p><p>{note.code}</p><p className="text-muted">{gcDate(note.createdAt)}</p></div></div>
            <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-muted">Deliver to</p><p className="font-semibold">{note.order.customer?.name}</p><p>{note.address}</p><p>{note.order.customer?.phone}</p></div><div><p className="text-xs text-muted">Order</p><p className="font-semibold">{note.order.code}</p><p>{note.order.title}</p></div></div>
            <table className="w-full"><thead><tr><th className="th">Description</th><th className="th">Pieces</th><th className="th">Packages</th></tr></thead><tbody><tr><td className="td">{note.order.title}</td><td className="td">{note.quantity}</td><td className="td">{note.packages}</td></tr></tbody></table>
            {note.notes && <p>{note.notes}</p>}
            <div className="mt-8 grid grid-cols-2 gap-10 text-xs text-muted"><div className="border-t border-[#9AA8BF] pt-2">Dispatched by · carrier {note.carrier}</div><div className="border-t border-[#9AA8BF] pt-2">Received by (name, signature, date){note.receivedBy ? `: ${note.receivedBy}` : ''}</div></div>
          </div>
          <div className="mt-5 flex justify-end"><PrintButton /></div>
        </Modal>
      )}
    </>
  );
}
