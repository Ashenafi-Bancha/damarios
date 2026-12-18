'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { AlertTriangle } from 'lucide-react';
import { Bar, ErrorNote, Loading, Stat, useApi } from './ui';
import { Bars, Card, HBars, label, money } from './erp';
import { shortEtb, timeAgo } from '@/lib/format';

/** Every figure here is computed from records in the database; nothing is typed in. */
export interface OverviewData {
  sales?: { totalSales: number; confirmedOrders: number; openOrders: number; pendingQuotations: number; pendingQuoteValue: number; newInquiries: number; shopOrders: number; byStage: { stage: string; count: number }[]; monthly: { label: string; value: number }[]; topProducts: { name: string; qty: number }[] };
  production?: { active: number; delayed: number; shortage: number; avgProgress: number; piecesTarget: number; piecesDone: number; output: { label: string; sewing: number; packed: number }[]; orders: { id: string; code: string; title: string; order?: string; stage: string; progress: number; late: boolean }[] };
  inventory?: { materialValue: number; finishedValue: number; finishedPieces: number; reservedValue: number; lowStock: { id: string; name: string; available: number; unit: string; min: number }[] };
  quality?: { inspections: number; inspected: number; rejected: number; rate: number; pendingRework: number };
  finance?: { income: number; expense: number; monthly: { label: string; income: number; expense: number }[]; receivable: number; payable: number; openInvoices: number; overdueInvoices: number; productionCost: number; expensesByCategory: { category: string; amount: number }[] };
  training?: { applications: number; newApplications: number; accepted: number; activeTrainees: number; graduates: number; employed: number; employmentRate: number };
  people?: { staff: number; byDepartment: { department: string; count: number }[] };
  activity: { id: string; action: string; createdAt: string; user?: { name: string } | null }[];
  demoRecords: number;
}

export function useOverview(full = false) {
  return useApi<OverviewData>(full ? '/admin/reports/full' : '/admin/reports/overview');
}

export function DemoNotice({ count }: { count: number }) {
  if (!count) return null;
  return (
    <p className="flex items-center gap-2 rounded-xl border border-[#F1D9A6] bg-[#FFF8E8] px-4 py-3 text-sm text-[#6B4A00]">
      <AlertTriangle className="h-4 w-4 shrink-0" />Demonstration data is loaded ({count} demo orders). Figures include illustrative records marked “Demo”. Remove them in <Link href="/admin/demo" className="font-semibold underline">Demo center</Link> before going live.
    </p>
  );
}

export default function Overview({ full = false }: { full?: boolean }) {
  const { data, error, loading } = useOverview(full);
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorNote error={error} />;
  const { sales, production, inventory, quality, finance, training, people } = data;
  return (
    <div className="flex flex-col gap-5">
      <DemoNotice count={data.demoRecords} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {sales && <Stat label="Confirmed sales" value={shortEtb(sales.totalSales)} note={`${sales.confirmedOrders} orders · ${sales.openOrders} open`} />}
        {sales && <Stat label="Pending quotations" value={sales.pendingQuotations} note={money(sales.pendingQuoteValue)} />}
        {production && <Stat label="Production orders" value={production.active} note={`${production.delayed} delayed · ${production.shortage} short of material`} tone={production.delayed ? 'bad' : 'muted'} />}
        {quality && <Stat label="Rejection rate (90 days)" value={`${quality.rate}%`} note={`${quality.inspected.toLocaleString('en-US')} pieces inspected`} tone={quality.rate > 3 ? 'bad' : 'good'} />}
        {finance && <Stat label="Receivable" value={shortEtb(finance.receivable)} note={`${finance.overdueInvoices} overdue invoices`} tone={finance.overdueInvoices ? 'warn' : 'muted'} />}
        {finance && <Stat label="Payable to suppliers" value={shortEtb(finance.payable)} />}
        {inventory && <Stat label="Inventory value" value={shortEtb(inventory.materialValue)} note={`${shortEtb(inventory.reservedValue)} reserved · ${inventory.lowStock.length} low`} tone={inventory.lowStock.length ? 'warn' : 'muted'} />}
        {training && <Stat label="Graduate employment" value={`${training.employmentRate}%`} note={`${training.graduates} graduates · ${training.activeTrainees} in training`} tone="good" />}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {sales && <Card title="Sales by month (ETB)" action={<Link href="/admin/orders" className="text-sm font-semibold text-teal">Orders</Link>}><Bars rows={sales.monthly} format={shortEtb} /></Card>}
        {finance && <Card title="Income vs expenses" action={<span className="flex gap-3 text-xs"><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-teal" />Income</span><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#8CC4FF]" />Expenses</span></span>}><Bars rows={finance.monthly.map((m) => ({ label: m.label, value: m.income, value2: m.expense }))} format={shortEtb} /></Card>}
        {production && (
          <Card title="Production in progress" action={<Link href="/admin/manufacturing" className="text-sm font-semibold text-teal">Production orders</Link>}>
            {production.orders.length ? <ul className="flex flex-col gap-3">{production.orders.map((o) => (
              <li key={o.id}><Link href={`/admin/manufacturing?open=${o.id}`} className="block"><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate"><b>{o.code}</b> · {o.title}</span><span className={clsx('shrink-0 text-xs', o.late ? 'font-semibold text-[#B42318]' : 'text-muted')}>{o.late ? 'Late · ' : ''}{label(o.stage)} {o.progress}%</span></div><Bar pct={o.progress} color={o.late ? 'bg-[#D64545]' : 'bg-teal'} /></Link></li>
            ))}</ul> : <p className="text-sm text-muted">No production running.</p>}
          </Card>
        )}
        {production && <Card title="Daily output, last 14 days (pieces)" action={<span className="flex gap-3 text-xs"><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-teal" />Sewn</span><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#8CC4FF]" />Packed</span></span>}><Bars rows={production.output.map((d) => ({ label: d.label.split(' ').pop() ?? d.label, value: d.sewing, value2: d.packed }))} /></Card>}
        {sales && <Card title="Order pipeline"><HBars rows={sales.byStage.map((s) => ({ label: label(s.stage), value: s.count }))} /></Card>}
        {sales && sales.topProducts.length > 0 && <Card title="Top products (pieces ordered)"><HBars rows={sales.topProducts.map((p) => ({ label: p.name, value: p.qty }))} /></Card>}
        {inventory && (
          <Card title="Materials below reorder level" action={<Link href="/admin/procurement" className="text-sm font-semibold text-teal">Procurement</Link>}>
            {inventory.lowStock.length ? <ul className="flex flex-col gap-2 text-sm">{inventory.lowStock.map((i) => <li key={i.id} className="flex justify-between rounded-lg bg-[#FFF4F2] px-3 py-2"><span>{i.name}</span><span className="font-semibold text-[#B42318]">{i.available.toLocaleString('en-US')} / {i.min.toLocaleString('en-US')} {i.unit}</span></li>)}</ul> : <p className="text-sm text-muted">All materials above reorder level.</p>}
          </Card>
        )}
        {finance && finance.expensesByCategory.length > 0 && <Card title="Expenses by category (90 days)"><HBars rows={finance.expensesByCategory.map((c) => ({ label: c.category, value: c.amount }))} format={shortEtb} /></Card>}
        {training && (
          <Card title="Skills & youth" action={<Link href="/admin/classroom?tab=graduates" className="text-sm font-semibold text-teal">Graduates</Link>}>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[['Applications', training.applications], ['New', training.newApplications], ['In training', training.activeTrainees], ['Graduates', training.graduates], ['Employed', training.employed], ['Employment', `${training.employmentRate}%`]].map(([k, v]) => <div key={k} className="rounded-xl bg-paper p-3"><p className="font-display text-xl font-bold">{v}</p><p className="text-xs text-muted">{k}</p></div>)}
            </div>
          </Card>
        )}
        {people && <Card title={`Staff by department (${people.staff})`}><HBars rows={people.byDepartment.map((d) => ({ label: d.department || 'Unassigned', value: d.count }))} /></Card>}
        {full && (
          <Card title="Recent activity (audit trail)">
            <ul className="flex flex-col gap-2 text-sm">{data.activity.map((a) => <li key={a.id} className="flex justify-between gap-3"><span><b>{a.user?.name ?? 'System'}</b> {a.action}</span><span className="shrink-0 text-xs text-muted">{timeAgo(a.createdAt)}</span></li>)}</ul>
          </Card>
        )}
      </div>
    </div>
  );
}
