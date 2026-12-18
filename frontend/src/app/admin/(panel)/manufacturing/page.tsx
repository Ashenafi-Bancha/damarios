'use client';

import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Factory, PackageCheck, Plus, Scissors } from 'lucide-react';
import { Bar, Empty, ErrorNote, Loading, Modal, PageHeader, Stat, Tabs, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, ExportButton, F, fmtQty, label, money, n, post, Status, Table } from '@/components/admin/erp';
import { useMe } from '@/components/admin/AdminShell';
import { gcDate, timeAgo } from '@/lib/format';

type Stage = 'CUTTING' | 'SEWING' | 'FINISHING' | 'PACKAGING';
interface MO {
  id: string; code: string; title: string; target: number; status: string; stage: string; materialStatus: string; accepted: number; rejected: number; wastage: number; registered: number; done: number;
  color?: string | null; sizes?: Record<string, number> | null; supervisor?: string | null; plannedStart?: string | null; dueDate?: string | null; progress: number; late: boolean; isDemo: boolean;
  stages: { stage: Stage; completed: number; rejected: number }[]; line?: { name: string } | null; product?: { name: string; sku?: string | null } | null;
  order?: { id: string; code: string; title: string; customer?: { name: string } | null } | null;
}
interface Detail extends MO {
  plan: { itemId: string; name: string; unit: string; perPiece: number; required: number; onHand: number; reserved: number; available: number; shortage: number; cost: number }[];
  entries: { id: string; stage: string; quantity: number; rejected: number; note: string; recordedBy: string; createdAt: string }[];
  inspections: { id: string; code: string; stage: string; inspected: number; accepted: number; rejected: number; defectType?: string | null; rework: string; inspector: string; createdAt: string }[];
  reservations: { id: string; quantity: string | number; status: string; item: { name: string; unit: string } }[];
  purchaseRequests: { id: string; code: string; status: string; quantity: string | number; item: { name: string; unit: string } }[];
}
interface QueueOrder { id: string; code: string; title: string; quantity: number; dueDate?: string | null; customer?: { name: string } | null; lines: { description: string; quantity: number; color?: string | null; size?: string | null; product?: { id: string; name: string } | null }[] }

const STAGES: Stage[] = ['CUTTING', 'SEWING', 'FINISHING', 'PACKAGING'];
const done = (mo: MO, s: Stage) => mo.stages.find((x) => x.stage === s)?.completed ?? 0;

export default function ManufacturingPage() {
  const me = useMe();
  const [tab, setTab] = useState<'open' | 'all' | 'queue'>('open');
  const list = useApi<MO[]>(`/admin/manufacturing${tab === 'all' ? '?status=all' : ''}`);
  const queue = useApi<QueueOrder[]>('/admin/manufacturing/queue/orders');
  const [openId, setOpenId] = useState<string | null>(null);
  const [plan, setPlan] = useState<QueueOrder | 'blank' | null>(null);

  useEffect(() => { const id = new URLSearchParams(window.location.search).get('open'); if (id) setOpenId(id); }, []);
  const rows = list.data ?? [];
  const active = rows.filter((r) => r.status !== 'DONE');
  const canPlan = me && !['PRODUCTION_SUPERVISOR', 'QUALITY_CONTROLLER'].includes(me.role);
  const refresh = () => { list.reload(); queue.reload(); };

  return (
    <>
      <PageHeader title="Production orders" sub="Plan, reserve materials, record each stage and register finished goods.">
        <ExportButton kind="production" />
        {canPlan && <button type="button" onClick={() => setPlan('blank')} className="a-btn a-btn-gold"><Plus className="h-4 w-4" />New production order</button>}
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active orders" value={active.length} />
        <Stat label="Delayed" value={active.filter((r) => r.late).length} tone={active.some((r) => r.late) ? 'bad' : 'good'} note={active.some((r) => r.late) ? 'Past the due date' : 'All on time'} />
        <Stat label="Material shortages" value={active.filter((r) => r.materialStatus === 'SHORTAGE').length} tone={active.some((r) => r.materialStatus === 'SHORTAGE') ? 'warn' : 'muted'} />
        <Stat label="Average progress" value={`${active.length ? Math.round(active.reduce((s, r) => s + r.progress, 0) / active.length) : 0}%`} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'open', name: 'In progress' }, { id: 'queue', name: 'Waiting to be planned', badge: queue.data?.length }, { id: 'all', name: 'All' }]} />
      {tab === 'queue' ? (
        <Card>
          {queue.loading ? <Loading /> : !queue.data?.length ? <Empty>Every confirmed order has a production order.</Empty> : (
            <ul className="divide-y divide-[#EEF2F8]">
              {queue.data.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><p className="font-semibold">{o.code} · {o.title}</p><p className="text-sm text-muted">{o.customer?.name} · {o.quantity} pcs{o.dueDate ? ` · due ${gcDate(o.dueDate)}` : ''}</p></div>
                  {canPlan && <button type="button" onClick={() => setPlan(o)} className="a-btn a-btn-ink"><Factory className="h-4 w-4" />Plan production</button>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <Card>
          <ErrorNote error={list.error} />
          {list.loading && !list.data ? <Loading /> : (
            <Table head={['Order', 'Product', 'Stage', 'Progress', 'Materials', 'Due']} empty={!rows.length}>
              {rows.map((r) => (
                <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer hover:bg-paper">
                  <td className="td"><span className="font-semibold">{r.code}</span><DemoTag show={r.isDemo} /><span className="block text-xs text-muted">{r.order ? `${r.order.code} · ${r.order.customer?.name ?? ''}` : 'Stock production'}</span></td>
                  <td className="td">{r.title}<span className="block text-xs text-muted">{r.target} pcs · {r.line?.name}</span></td>
                  <td className="td"><Status value={r.stage} /></td>
                  <td className="td w-[180px]"><div className="flex items-center gap-2"><div className="flex-1"><Bar pct={r.progress} color={r.late ? 'bg-[#D64545]' : 'bg-teal'} /></div><span className="text-xs font-semibold">{r.progress}%</span></div></td>
                  <td className="td"><Status value={r.materialStatus} /></td>
                  <td className="td">{r.dueDate ? <span className={clsx(r.late && 'font-semibold text-[#B42318]')}>{gcDate(r.dueDate)}</span> : '—'}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      {openId && <MoDetail id={openId} onClose={() => setOpenId(null)} onChange={refresh} />}
      {plan && <PlanModal order={plan === 'blank' ? null : plan} onClose={() => setPlan(null)} onDone={(id) => { setPlan(null); refresh(); setOpenId(id); }} />}
    </>
  );
}

function PlanModal({ order, onClose, onDone }: { order: QueueOrder | null; onClose: () => void; onDone: (id: string) => void }) {
  const lines = useApi<{ id: string; name: string }[]>('/admin/production/lines');
  const products = useApi<{ id: string; name: string; sku?: string | null; materials: unknown[] }[]>('/admin/catalog');
  const productLines = order?.lines.filter((l) => l.product) ?? [];
  const [pick, setPick] = useState(0);
  const first = productLines[pick];
  const { busy, error, run } = useAction();
  const [sizes, setSizes] = useState('');
  useEffect(() => { if (first?.size) setSizes(`${first.size}: ${first.quantity}`); }, [first]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const sizeMap: Record<string, number> = {};
    for (const part of sizes.split(',')) { const [k, v] = part.split(':').map((x) => x.trim()); if (k && v) sizeMap[k] = Number(v); }
    await run(async () => {
      const wo = await post<{ id: string }>('/admin/manufacturing', {
        orderId: order?.id ?? null, productId: f.get('productId') || null, lineId: f.get('lineId'), title: f.get('title'), target: Number(f.get('target')),
        color: f.get('color') || null, sizes: Object.keys(sizeMap).length ? sizeMap : null, supervisor: f.get('supervisor') || null, plannedStart: f.get('plannedStart') || null, dueDate: f.get('dueDate') || null,
      });
      onDone(wo.id);
    });
  }
  return (
    <Modal open onClose={onClose} title={order ? `Plan production · ${order.code}` : 'New production order'} wide>
      {productLines.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">{productLines.map((l, i) => <button key={i} type="button" onClick={() => setPick(i)} className={clsx('rounded-full border px-3 py-1.5 text-sm', i === pick ? 'border-ink bg-ink text-white' : 'border-[#C9D5E8]')}>{l.description} · {l.quantity}</button>)}</div>
      )}
      <form key={pick} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <F label="Product (bill of materials)">
          <select name="productId" className="a-input" defaultValue={first?.product?.id ?? ''}>
            <option value="">No product (no material plan)</option>
            {products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` · ${p.sku}` : ''}{p.materials.length ? '' : ' (no BOM)'}</option>)}
          </select>
        </F>
        <F label="Production line"><select name="lineId" required className="a-input">{lines.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></F>
        <F label="Title" className="sm:col-span-2"><input name="title" required minLength={2} maxLength={160} className="a-input" defaultValue={first ? `${first.description}${first.color ? ` · ${first.color}` : ''}` : order?.title ?? ''} /></F>
        <F label="Quantity (pieces)"><input name="target" type="number" min={1} required className="a-input" defaultValue={first?.quantity ?? order?.quantity ?? ''} /></F>
        <F label="Color"><input name="color" maxLength={60} className="a-input" defaultValue={first?.color ?? ''} /></F>
        <F label="Size breakdown" className="sm:col-span-2" hint="e.g. S: 60, M: 120, L: 90. Must add up to the quantity."><input value={sizes} onChange={(e) => setSizes(e.target.value)} className="a-input" /></F>
        <F label="Supervisor"><input name="supervisor" maxLength={120} className="a-input" /></F>
        <F label="Planned start"><input name="plannedStart" type="date" className="a-input" /></F>
        <F label="Due date"><input name="dueDate" type="date" className="a-input" defaultValue={order?.dueDate?.slice(0, 10) ?? ''} /></F>
        <div className="sm:col-span-2"><ErrorNote error={error} /></div>
        <button type="submit" disabled={busy} className="a-btn a-btn-ink sm:col-span-2">Create production order</button>
      </form>
    </Modal>
  );
}

function MoDetail({ id, onClose, onChange }: { id: string; onClose: () => void; onChange: () => void }) {
  const d = useApi<Detail>(`/admin/manufacturing/${id}`);
  const { busy, error, run } = useAction();
  const [msg, setMsg] = useState('');
  const [stage, setStage] = useState<Stage>('CUTTING');
  const mo = d.data;
  const act = async (path: string, body: unknown = {}, ok?: string) => {
    setMsg('');
    const r = await run(async () => {
      const res = await post<{ ok?: boolean; short?: { name: string; shortage: number; unit: string }[] }>(`/admin/manufacturing/${id}/${path}`, body);
      if (res && res.ok === false && res.short) setMsg(`Short: ${res.short.map((s) => `${s.name} ${fmtQty(s.shortage, s.unit)}`).join(', ')}. Raise purchase requests below.`);
      else if (ok) setMsg(ok);
    });
    if (r) { d.reload(); onChange(); }
  };
  const limits = useMemo(() => {
    if (!mo) return {} as Record<Stage, number>;
    const g = (s: Stage) => mo.stages.find((x) => x.stage === s);
    const good = (s: Stage) => (g(s)?.completed ?? 0) - (g(s)?.rejected ?? 0);
    return { CUTTING: mo.target - (g('CUTTING')?.completed ?? 0), SEWING: good('CUTTING') - (g('SEWING')?.completed ?? 0), FINISHING: good('SEWING') - (g('FINISHING')?.completed ?? 0), PACKAGING: mo.accepted - (g('PACKAGING')?.completed ?? 0) } as Record<Stage, number>;
  }, [mo]);

  return (
    <Modal open onClose={onClose} title={mo ? `${mo.code} · ${mo.title}` : 'Production order'} wide>
      {!mo ? <Loading /> : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Status value={mo.stage} /><Status value={mo.materialStatus} />{mo.late && <span className="flex items-center gap-1 font-semibold text-[#B42318]"><AlertTriangle className="h-4 w-4" />Late</span>}<DemoTag show={mo.isDemo} />
            <span className="text-muted">{mo.order ? `${mo.order.code} · ${mo.order.customer?.name}` : 'Stock production'} · {mo.line?.name}{mo.supervisor ? ` · ${mo.supervisor}` : ''}{mo.dueDate ? ` · due ${gcDate(mo.dueDate)}` : ''}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {[['Target', mo.target], ['Cut', done(mo, 'CUTTING')], ['Sewn', done(mo, 'SEWING')], ['Finished', done(mo, 'FINISHING')], ['QC accepted', mo.accepted], ['Packed', done(mo, 'PACKAGING')], ['In warehouse', mo.registered]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-paper p-3"><span className="block text-[11px] text-muted">{k}</span><span className="font-display text-xl font-bold">{v}</span></div>
            ))}
          </div>
          <div className="flex items-center gap-3"><div className="flex-1"><Bar pct={mo.progress} /></div><span className="text-sm font-semibold">{mo.progress}%</span><span className="text-xs text-muted">Rejected {mo.rejected} · wastage {mo.wastage}</span></div>
          {mo.sizes && <p className="text-sm text-muted">Sizes: {Object.entries(mo.sizes).map(([k, v]) => `${k} ${v}`).join(' · ')}{mo.color ? ` · ${mo.color}` : ''}</p>}

          <section>
            <h3 className="mb-2 font-display font-bold">Materials (bill of materials × {mo.target})</h3>
            {mo.plan.length === 0 ? <p className="text-sm text-muted">No bill of materials. Add one in Catalog & BOM.</p> : (
              <Table head={['Material', 'Per piece', 'Required', 'Available', 'Shortage', 'Cost']}>
                {mo.plan.map((p) => (
                  <tr key={p.itemId}><td className="td">{p.name}</td><td className="td">{fmtQty(p.perPiece, p.unit)}</td><td className="td">{fmtQty(p.required, p.unit)}</td><td className="td">{fmtQty(p.available, p.unit)}</td>
                    <td className={clsx('td', p.shortage > 0 && 'font-semibold text-[#B42318]')}>{p.shortage > 0 ? fmtQty(p.shortage, p.unit) : '—'}</td><td className="td">{money(p.cost)}</td></tr>
                ))}
              </Table>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {['NOT_PLANNED', 'SHORTAGE'].includes(mo.materialStatus) && mo.status !== 'DONE' && <button type="button" disabled={busy} onClick={() => act('reserve', {}, 'Materials reserved.')} className="a-btn a-btn-ink">Reserve materials</button>}
              {mo.plan.some((p) => p.shortage > 0) && <button type="button" disabled={busy} onClick={() => act('request-materials', {}, 'Purchase requests sent to procurement.')} className="a-btn a-btn-line">Request short materials</button>}
              {mo.materialStatus === 'RESERVED' && <button type="button" disabled={busy} onClick={() => act('issue', {}, 'Materials issued to cutting.')} className="a-btn a-btn-gold"><Scissors className="h-4 w-4" />Issue to cutting</button>}
            </div>
            {mo.purchaseRequests.length > 0 && <p className="mt-2 text-sm text-muted">Purchase requests: {mo.purchaseRequests.map((p) => `${p.code} (${fmtQty(p.quantity, p.item.unit)} ${p.item.name}, ${label(p.status)})`).join(' · ')}</p>}
          </section>

          {mo.materialStatus === 'ISSUED' && mo.status !== 'DONE' && (
            <section className="rounded-2xl border border-[#DCE4F0] p-4">
              <h3 className="mb-3 font-display font-bold">Record progress</h3>
              <div className="mb-3 flex flex-wrap gap-2">{STAGES.map((s) => <button key={s} type="button" onClick={() => setStage(s)} className={clsx('rounded-full border px-3 py-1.5 text-sm', s === stage ? 'border-ink bg-ink text-white' : 'border-[#C9D5E8]')}>{label(s)} <span className="opacity-70">· {Math.max(0, limits[s] ?? 0)} left</span></button>)}</div>
              <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act('stage', { stage, quantity: Number(f.get('quantity')), rejected: Number(f.get('rejected') || 0), note: f.get('note') || '' }, `${label(stage)} recorded.`); e.currentTarget.reset(); }} className="grid gap-3 sm:grid-cols-4">
                <F label="Good + rejected pieces"><input name="quantity" type="number" min={1} max={Math.max(1, limits[stage] ?? 1)} required className="a-input" /></F>
                <F label="Of which rejected"><input name="rejected" type="number" min={0} defaultValue={0} className="a-input" /></F>
                <F label="Note"><input name="note" maxLength={300} className="a-input" /></F>
                <button type="submit" disabled={busy} className="a-btn a-btn-ink self-end">Save</button>
              </form>
              {stage === 'PACKAGING' && mo.accepted === 0 && <p className="mt-2 text-xs text-muted">Packing needs pieces accepted at the final inspection (Quality control).</p>}
            </section>
          )}
          {done(mo, 'PACKAGING') > mo.registered && (
            <form onSubmit={(e) => { e.preventDefault(); act('register', { quantity: Number(new FormData(e.currentTarget).get('q')) }, 'Finished goods registered.'); }} className="flex flex-wrap items-end gap-3 rounded-2xl bg-[#F1FAF4] p-4">
              <PackageCheck className="h-6 w-6 text-[#1E6B34]" />
              <F label={`Register finished goods (${done(mo, 'PACKAGING') - mo.registered} packed)`}><input name="q" type="number" min={1} max={done(mo, 'PACKAGING') - mo.registered} defaultValue={done(mo, 'PACKAGING') - mo.registered} className="a-input w-32" /></F>
              <button type="submit" disabled={busy} className="a-btn a-btn-ink">Move to warehouse</button>
            </form>
          )}
          {msg && <p role="status" className="flex items-center gap-2 rounded-xl bg-paper px-4 py-3 text-sm"><CheckCircle2 className="h-4 w-4 text-teal" />{msg}</p>}
          <ErrorNote error={error} />

          <div className="grid gap-5 md:grid-cols-2">
            <section><h3 className="mb-2 font-display font-bold">Inspections</h3>
              {mo.inspections.length ? <ul className="flex flex-col gap-2 text-sm">{mo.inspections.map((i) => <li key={i.id} className="rounded-lg bg-paper px-3 py-2"><b>{i.code}</b> · {label(i.stage)} · {i.accepted}/{i.inspected} accepted{i.rejected ? ` · ${i.rejected} ${i.defectType}` : ''}{i.rework !== 'NONE' ? ` · rework ${label(i.rework).toLowerCase()}` : ''}<span className="block text-xs text-muted">{i.inspector} · {timeAgo(i.createdAt)}</span></li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
            </section>
            <section><h3 className="mb-2 font-display font-bold">Stage history</h3>
              {mo.entries.length ? <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto text-sm">{mo.entries.map((e) => <li key={e.id} className="rounded-lg bg-paper px-3 py-2">{label(e.stage)}: {e.quantity} pcs{e.rejected ? ` (${e.rejected} rejected)` : ''}{e.note ? ` · ${e.note}` : ''}<span className="block text-xs text-muted">{e.recordedBy} · {timeAgo(e.createdAt)}</span></li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
            </section>
          </div>
          {mo.reservations.length > 0 && <p className="text-xs text-muted">Reserved/issued: {mo.reservations.map((r) => `${r.item.name} ${fmtQty(r.quantity, r.item.unit)} (${label(r.status)})`).join(' · ')}</p>}
          <p className="text-xs text-muted">Planned material cost: {money(mo.plan.reduce((s, p) => s + n(p.cost), 0))}</p>
        </div>
      )}
    </Modal>
  );
}
