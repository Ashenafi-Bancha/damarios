'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Plus, Wrench } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, F, label, money, n, post, Status, Table } from '@/components/admin/erp';
import { api } from '@/lib/api';
import { gcDate } from '@/lib/format';

interface Log { id: string; date: string; kind: string; cost: string | number; description: string; technician: string }
interface Asset { id: string; code: string; name: string; kind: string; location: string; serialNo?: string | null; status: string; purchaseDate?: string | null; value: string | number; nextService?: string | null; notes: string; isDemo: boolean; logs: Log[] }
const STATUSES = ['OPERATIONAL', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'];
const day = (d?: string | null) => (d ? d.slice(0, 10) : '');

export default function AssetsPage() {
  const list = useApi<Asset[]>('/admin/assets/items');
  const [edit, setEdit] = useState<Asset | 'new' | null>(null);
  const [log, setLog] = useState<Asset | null>(null);
  const { busy, error, run } = useAction();
  const rows = list.data ?? [];
  const dueSoon = (a: Asset) => !!a.nextService && new Date(a.nextService).getTime() < Date.now() + 14 * 86400000;

  return (
    <>
      <PageHeader title="Assets & machines" sub="Sewing machines and equipment, their condition, service schedule and repair costs.">
        <button type="button" onClick={() => setEdit('new')} className="a-btn a-btn-gold"><Plus className="h-4 w-4" />Add asset</button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Machines & equipment" value={rows.filter((a) => a.status !== 'RETIRED').length} note={money(rows.reduce((s, a) => s + n(a.value), 0))} />
        <Stat label="Working" value={rows.filter((a) => a.status === 'OPERATIONAL').length} tone="good" />
        <Stat label="In maintenance / out of service" value={rows.filter((a) => ['MAINTENANCE', 'OUT_OF_SERVICE'].includes(a.status)).length} tone={rows.some((a) => a.status === 'OUT_OF_SERVICE') ? 'bad' : 'muted'} />
        <Stat label="Service due in 14 days" value={rows.filter((a) => a.status !== 'RETIRED' && dueSoon(a)).length} tone={rows.some(dueSoon) ? 'warn' : 'muted'} />
      </div>
      <Card>
        <ErrorNote error={list.error || error} />
        {!list.data ? <Loading /> : (
          <Table head={['Asset', 'Type', 'Location', 'Status', 'Next service', 'Last repair', '']} empty={!rows.length}>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="td"><b>{a.code}</b> {a.name}<DemoTag show={a.isDemo} />{a.serialNo && <span className="block text-xs text-muted">S/N {a.serialNo}</span>}</td>
                <td className="td">{a.kind}</td>
                <td className="td">{a.location}</td>
                <td className="td"><Status value={a.status} /></td>
                <td className={clsx('td', dueSoon(a) && 'font-semibold text-[#6B4A00]')}>{a.nextService ? gcDate(a.nextService) : '—'}</td>
                <td className="td text-xs">{a.logs[0] ? <>{a.logs[0].kind} · {gcDate(a.logs[0].date)}<span className="block text-muted">{a.logs[0].description}</span></> : '—'}</td>
                <td className="td whitespace-nowrap text-right"><button type="button" onClick={() => setLog(a)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs"><Wrench className="h-3.5 w-3.5" />Service / repair</button> <button type="button" onClick={() => setEdit(a)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Edit</button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit === 'new' ? 'Add asset' : `Edit ${edit.code}`}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const body = { name: f.get('name'), kind: f.get('kind'), location: f.get('location') || '', serialNo: f.get('serialNo') || null, status: f.get('status'), purchaseDate: f.get('purchaseDate') || null, value: Number(f.get('value') || 0), nextService: f.get('nextService') || null, notes: f.get('notes') || '' };
            if (await run(() => (edit === 'new' ? post('/admin/assets/items', body) : api(`/admin/assets/items/${edit.id}`, { method: 'PATCH', body })))) { setEdit(null); list.reload(); }
          }} className="grid gap-3 sm:grid-cols-2">
            {(() => { const a = edit === 'new' ? null : edit; return <>
              <F label="Name"><input name="name" required minLength={2} maxLength={120} defaultValue={a?.name} className="a-input" /></F>
              <F label="Type"><input name="kind" list="kinds" defaultValue={a?.kind ?? 'Sewing machine'} className="a-input" /><datalist id="kinds">{['Sewing machine', 'Overlock', 'Coverstitch', 'Buttonhole', 'Cutting machine', 'Embroidery machine', 'Steam iron', 'Generator', 'Vehicle'].map((k) => <option key={k} value={k} />)}</datalist></F>
              <F label="Location"><input name="location" maxLength={120} defaultValue={a?.location} className="a-input" /></F>
              <F label="Serial no."><input name="serialNo" maxLength={80} defaultValue={a?.serialNo ?? ''} className="a-input" /></F>
              <F label="Status"><select name="status" defaultValue={a?.status ?? 'OPERATIONAL'} className="a-input">{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></F>
              <F label="Value (ETB)"><input name="value" type="number" min={0} defaultValue={a ? n(a.value) : 0} className="a-input" /></F>
              <F label="Purchased"><input name="purchaseDate" type="date" defaultValue={day(a?.purchaseDate)} className="a-input" /></F>
              <F label="Next service"><input name="nextService" type="date" defaultValue={day(a?.nextService)} className="a-input" /></F>
              <F label="Notes" className="sm:col-span-2"><input name="notes" maxLength={2000} defaultValue={a?.notes} className="a-input" /></F>
            </>; })()}
            <div className="sm:col-span-2"><ErrorNote error={error} /></div>
            <button type="submit" disabled={busy} className="a-btn a-btn-ink sm:col-span-2">Save</button>
          </form>
        </Modal>
      )}
      {log && (
        <Modal open onClose={() => setLog(null)} title={`Service / repair · ${log.code} ${log.name}`}>
          {log.logs.length > 0 && <ul className="mb-4 flex max-h-48 flex-col gap-1 overflow-y-auto text-sm">{log.logs.map((l) => <li key={l.id} className="rounded bg-paper px-3 py-1.5">{gcDate(l.date)} · {l.kind}{n(l.cost) ? ` · ${money(l.cost)}` : ''}<span className="block text-xs text-muted">{l.description}{l.technician ? ` · ${l.technician}` : ''}</span></li>)}</ul>}
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post(`/admin/assets/items/${log.id}/logs`, { date: f.get('date') || undefined, kind: f.get('kind'), cost: Number(f.get('cost') || 0), description: f.get('description') || '', technician: f.get('technician') || '', nextService: f.get('nextService') || null, status: f.get('status') || undefined }))) { setLog(null); list.reload(); } }} className="grid gap-3 sm:grid-cols-2">
            <F label="Date"><input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="a-input" /></F>
            <F label="Kind"><select name="kind" className="a-input"><option>Service</option><option>Repair</option><option>Breakdown</option><option>Inspection</option></select></F>
            <F label="Cost (ETB)" hint="Recorded as a Maintenance expense in Finance."><input name="cost" type="number" min={0} defaultValue={0} className="a-input" /></F>
            <F label="Technician"><input name="technician" maxLength={120} className="a-input" /></F>
            <F label="What was done" className="sm:col-span-2"><input name="description" maxLength={1000} className="a-input" /></F>
            <F label="Machine status now"><select name="status" defaultValue="OPERATIONAL" className="a-input">{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></F>
            <F label="Next service"><input name="nextService" type="date" className="a-input" /></F>
            <div className="sm:col-span-2"><ErrorNote error={error} /></div>
            <button type="submit" disabled={busy} className="a-btn a-btn-ink sm:col-span-2">Save</button>
          </form>
        </Modal>
      )}
    </>
  );
}
