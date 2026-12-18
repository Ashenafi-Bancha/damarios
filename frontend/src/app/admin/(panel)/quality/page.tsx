'use client';

import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, ExportButton, F, HBars, label, post, Status, Table } from '@/components/admin/erp';
import { api } from '@/lib/api';
import { gcDate } from '@/lib/format';

interface Row { id: string; code: string; stage: string; inspected: number; accepted: number; rejected: number; defectType?: string | null; notes: string; correctiveAction: string; rework: string; inspector: string; createdAt: string; isDemo: boolean; workOrder: { id: string; code: string; title: string; order?: { code: string } | null } }
interface Data {
  rows: Row[]; summary: { inspected: number; rejected: number; rate: number; pendingRework: number };
  defects: { type: string; count: number }[]; byStage: { stage: string; inspected: number; rejected: number; rate: number }[];
  waiting: { id: string; code: string; title: string; target: number; accepted: number; stage: string }[];
}
const STAGES = ['FABRIC', 'CUTTING', 'SEWING', 'FINISHING', 'FINAL'];
const DEFECTS = ['Uneven stitching', 'Skipped stitches', 'Broken seam', 'Wrong measurement', 'Fabric flaw', 'Shade difference', 'Stain', 'Logo off-center', 'Loose threads', 'Button / zipper fault', 'Pressing mark'];

export default function QualityPage() {
  const d = useApi<Data>('/admin/quality');
  const [form, setForm] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const data = d.data;

  return (
    <>
      <PageHeader title="Quality control" sub="Fabric, cutting, sewing, finishing and final inspections, defects and rework.">
        <ExportButton kind="quality" />
        <button type="button" onClick={() => setForm('')} className="a-btn a-btn-gold"><ClipboardCheck className="h-4 w-4" />Record inspection</button>
      </PageHeader>
      {!data ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Pieces inspected" value={data.summary.inspected.toLocaleString('en-US')} />
            <Stat label="Rejected" value={data.summary.rejected.toLocaleString('en-US')} />
            <Stat label="Rejection rate" value={`${data.summary.rate}%`} tone={data.summary.rate > 3 ? 'bad' : 'good'} note={data.summary.rate > 3 ? 'Above the 3% target' : 'Within the 3% target'} />
            <Stat label="Waiting for rework" value={data.summary.pendingRework} tone={data.summary.pendingRework ? 'warn' : 'muted'} />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <Card title="Ready to inspect">
              {data.waiting.length ? <ul className="flex flex-col gap-2">{data.waiting.map((w) => <li key={w.id}><button type="button" onClick={() => setForm(w.id)} className="w-full rounded-lg bg-paper px-3 py-2 text-left text-sm hover:bg-[#E6EEF8]"><b>{w.code}</b> · {w.title}<span className="block text-xs text-muted">{label(w.stage)} · {w.accepted}/{w.target} accepted</span></button></li>)}</ul> : <p className="text-sm text-muted">No production in progress.</p>}
            </Card>
            <Card title="Defects by type">{data.defects.length ? <HBars rows={data.defects.map((x) => ({ label: x.type, value: x.count }))} /> : <p className="text-sm text-muted">No defects recorded.</p>}</Card>
            <Card title="Rejection rate by stage"><HBars rows={data.byStage.map((s) => ({ label: `${label(s.stage)} (${s.inspected})`, value: s.rate }))} format={(v) => `${v}%`} /></Card>
          </div>
          <Card title="Inspections">
            <ErrorNote error={error} />
            <Table head={['Inspection', 'Production order', 'Stage', 'Result', 'Defect', 'Rework', 'Inspector']} empty={!data.rows.length}>
              {data.rows.map((r) => (
                <tr key={r.id}>
                  <td className="td"><b>{r.code}</b><DemoTag show={r.isDemo} /><span className="block text-xs text-muted">{gcDate(r.createdAt)}</span></td>
                  <td className="td">{r.workOrder.code}<span className="block text-xs text-muted">{r.workOrder.title}</span></td>
                  <td className="td">{label(r.stage)}</td>
                  <td className="td">{r.accepted}/{r.inspected}{r.rejected ? <span className="block text-xs text-[#B42318]">{r.rejected} rejected</span> : null}</td>
                  <td className="td">{r.defectType ?? '—'}{r.correctiveAction && <span className="block text-xs text-muted">{r.correctiveAction}</span>}</td>
                  <td className="td">{r.rework === 'PENDING' ? <button type="button" disabled={busy} onClick={() => run(async () => { await api(`/admin/quality/${r.id}`, { method: 'PATCH', body: { rework: 'DONE' } }); d.reload(); })} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Mark reworked</button> : <Status value={r.rework} />}</td>
                  <td className="td">{r.inspector}</td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}
      {form !== null && data && <InspectionForm data={data} workOrderId={form} onClose={() => setForm(null)} onDone={() => { setForm(null); d.reload(); }} />}
      <p className="text-xs text-muted">Final inspection needs the “quality release” approval right (Settings → Approvals). Re-inspect reworked pieces with a new final inspection.</p>
      {d.error && <ErrorNote error={d.error} />}
    </>
  );
}

function InspectionForm({ data, workOrderId, onClose, onDone }: { data: Data; workOrderId: string; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAction();
  const [inspected, setInspected] = useState(0);
  const [rejected, setRejected] = useState(0);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await run(() => post('/admin/quality', { workOrderId: f.get('workOrderId'), stage: f.get('stage'), inspected, accepted: inspected - rejected, rejected, defectType: f.get('defectType') || null, notes: f.get('notes') || '', correctiveAction: f.get('correctiveAction') || '' }))) onDone();
  }
  return (
    <Modal open onClose={onClose} title="Record inspection" wide>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <F label="Production order"><select name="workOrderId" required defaultValue={workOrderId} className="a-input">{data.waiting.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.title}</option>)}</select></F>
        <F label="Stage"><select name="stage" className="a-input" defaultValue="SEWING">{STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></F>
        <F label="Pieces inspected"><input type="number" min={1} required value={inspected || ''} onChange={(e) => setInspected(Number(e.target.value))} className="a-input" /></F>
        <F label="Rejected" hint={`Accepted: ${Math.max(0, inspected - rejected)}`}><input type="number" min={0} max={inspected} value={rejected} onChange={(e) => setRejected(Number(e.target.value))} className="a-input" /></F>
        {rejected > 0 && <>
          <F label="Defect type"><input name="defectType" list="defects" required maxLength={80} className="a-input" /><datalist id="defects">{DEFECTS.map((x) => <option key={x} value={x} />)}</datalist></F>
          <F label="Corrective action"><input name="correctiveAction" maxLength={1000} className="a-input" placeholder="Re-stitch, re-press, replace panel…" /></F>
        </>}
        <F label="Notes" className="sm:col-span-2"><input name="notes" maxLength={1000} className="a-input" /></F>
        <div className="sm:col-span-2"><ErrorNote error={error} /></div>
        <button type="submit" disabled={busy || !inspected} className="a-btn a-btn-ink sm:col-span-2">Save inspection</button>
      </form>
    </Modal>
  );
}
