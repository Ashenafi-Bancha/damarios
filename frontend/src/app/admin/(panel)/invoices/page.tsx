'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Plus } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, Tabs, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, ExportButton, F, money, n, post, PrintButton, Status, Table } from '@/components/admin/erp';
import { BRAND } from '@/lib/brand';
import { gcDate } from '@/lib/format';

interface Inv { id: string; code: string; kind?: string; status: string; subtotal: string | number; tax: string | number; total: string | number; paid: string | number; dueDate?: string | null; notes: string; createdAt: string; overdue: boolean; isDemo: boolean; order: { id: string; code: string; title: string; total: string | number }; customer?: { name: string } | null }
interface Recv { id: string; code: string; title: string; stage: string; customer: string; total: number; invoiced: number; paid: number; balance: number; days: number; isDemo: boolean }
interface Pay { id: string; code: string; supplier: string; received: number; paid: number; balance: number; invoiceNo?: string | null; isDemo: boolean }
interface Cost { id: string; code: string; title: string; stage: string; customer?: { name: string } | null; revenue: number; revenueExVat: number; material: number; direct: number; cost: number; profit: number; margin: number; paid: number; balance: number }

export default function InvoicesPage() {
  const [tab, setTab] = useState<'invoices' | 'receivable' | 'payable' | 'costing'>('invoices');
  const inv = useApi<Inv[]>('/admin/finance/invoices');
  const recv = useApi<{ rows: Recv[]; total: number }>('/admin/finance/receivable');
  const pay = useApi<{ rows: Pay[]; total: number }>('/admin/finance/payable');
  const cost = useApi<Cost[]>(tab === 'costing' ? '/admin/finance/costing' : null);
  const [issue, setIssue] = useState<Recv | null | 'pick'>(null);
  const [view, setView] = useState<Inv | null>(null);
  const { busy, error, run } = useAction();
  const rows = inv.data ?? [];

  return (
    <>
      <PageHeader title="Invoices & costing" sub="Invoices per order, money owed to and by the business, and profit per order.">
        <ExportButton kind="invoices" />
        <button type="button" onClick={() => setIssue('pick')} className="a-btn a-btn-gold"><Plus className="h-4 w-4" />Issue invoice</button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open invoices" value={rows.filter((i) => i.status === 'ISSUED').length} note={money(rows.filter((i) => i.status === 'ISSUED').reduce((s, i) => s + n(i.total) - n(i.paid), 0))} />
        <Stat label="Overdue" value={rows.filter((i) => i.overdue).length} tone={rows.some((i) => i.overdue) ? 'bad' : 'good'} />
        <Stat label="Customers owe" value={money(recv.data?.total ?? 0)} />
        <Stat label="We owe suppliers" value={money(pay.data?.total ?? 0)} />
      </div>
      <ErrorNote error={error} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'invoices', name: 'Invoices' }, { id: 'receivable', name: 'Receivable' }, { id: 'payable', name: 'Payable' }, { id: 'costing', name: 'Order costing' }]} />
      {tab === 'invoices' && (
        <Card>{!inv.data ? <Loading /> : (
          <Table head={['Invoice', 'Order', 'Customer', 'Total', 'Paid', 'Due', 'Status']} empty={!rows.length}>
            {rows.map((i) => (
              <tr key={i.id} onClick={() => setView(i)} className="cursor-pointer hover:bg-paper">
                <td className="td"><b>{i.code}</b><DemoTag show={i.isDemo} /><span className="block text-xs text-muted">{gcDate(i.createdAt)}</span></td>
                <td className="td">{i.order.code}<span className="block text-xs text-muted">{i.order.title}</span></td>
                <td className="td">{i.customer?.name}</td>
                <td className="td font-semibold">{money(i.total)}</td>
                <td className="td">{money(i.paid)}</td>
                <td className={clsx('td', i.overdue && 'font-semibold text-[#B42318]')}>{i.dueDate ? gcDate(i.dueDate) : '—'}</td>
                <td className="td"><Status value={i.overdue ? 'DELAYED' : i.status}>{i.overdue ? 'Overdue' : undefined}</Status></td>
              </tr>
            ))}
          </Table>
        )}</Card>
      )}
      {tab === 'receivable' && (
        <Card>
          <Table head={['Order', 'Customer', 'Order total', 'Invoiced', 'Paid', 'Balance', 'Oldest open invoice', '']} empty={!recv.data?.rows.length}>
            {recv.data?.rows.map((r) => (
              <tr key={r.id}>
                <td className="td"><b>{r.code}</b><DemoTag show={r.isDemo} /><span className="block text-xs text-muted">{r.title}</span></td>
                <td className="td">{r.customer}</td><td className="td">{money(r.total)}</td><td className="td">{money(r.invoiced)}</td><td className="td">{money(r.paid)}</td>
                <td className="td font-semibold">{money(r.balance)}</td>
                <td className={clsx('td', r.days > 30 && 'font-semibold text-[#B42318]')}>{r.days ? `${r.days} days` : '—'}</td>
                <td className="td text-right">{r.invoiced < r.total - 0.01 && <button type="button" onClick={() => setIssue(r)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Invoice</button>}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-xs text-muted">Record customer payments on the order (Orders → open the order → Payment). Payments settle the oldest open invoices first.</p>
        </Card>
      )}
      {tab === 'payable' && (
        <Card>
          <Table head={['Purchase order', 'Supplier', 'Goods received', 'Paid', 'Balance', 'Supplier invoice']} empty={!pay.data?.rows.length}>
            {pay.data?.rows.map((p) => <tr key={p.id}><td className="td"><b>{p.code}</b><DemoTag show={p.isDemo} /></td><td className="td">{p.supplier}</td><td className="td">{money(p.received)}</td><td className="td">{money(p.paid)}</td><td className="td font-semibold">{money(p.balance)}</td><td className="td">{p.invoiceNo ?? '—'}</td></tr>)}
          </Table>
          <p className="mt-3 text-xs text-muted">Pay suppliers from Procurement → Purchase orders.</p>
        </Card>
      )}
      {tab === 'costing' && (
        <Card>
          {!cost.data ? <Loading /> : (
            <Table head={['Order', 'Revenue (ex. VAT)', 'Materials', 'Direct costs', 'Total cost', 'Profit', 'Margin']} empty={!cost.data.length}>
              {cost.data.map((c) => (
                <tr key={c.id}>
                  <td className="td"><b>{c.code}</b><span className="block text-xs text-muted">{c.customer?.name} · {c.title}</span></td>
                  <td className="td">{money(c.revenueExVat)}</td><td className="td">{money(c.material)}</td><td className="td">{money(c.direct)}</td><td className="td">{money(c.cost)}</td>
                  <td className={clsx('td font-semibold', c.profit < 0 && 'text-[#B42318]')}>{money(c.profit)}</td>
                  <td className="td"><span className={clsx('font-semibold', c.margin < 15 ? 'text-[#B42318]' : 'text-[#1E6B34]')}>{c.margin}%</span></td>
                </tr>
              ))}
            </Table>
          )}
          <p className="mt-3 text-xs text-muted">Materials are what was issued to production (or the bill of materials before issue). Direct costs are expenses tagged to the order. Labor and overhead are not yet allocated automatically.</p>
        </Card>
      )}
      {issue && <IssueModal pick={issue === 'pick' ? recv.data?.rows ?? [] : null} order={issue === 'pick' ? null : issue} onClose={() => setIssue(null)} onDone={() => { setIssue(null); inv.reload(); recv.reload(); setTab('invoices'); }} />}
      {view && (
        <Modal open onClose={() => setView(null)} title={`Invoice ${view.code}`} wide>
          <div id="print-area" className="flex flex-col gap-4 text-sm">
            <div className="flex items-start justify-between border-b border-[#DCE4F0] pb-4"><div><p className="font-display text-lg font-bold">{BRAND.name}</p><p className="text-muted">Wolaita Sodo, Ethiopia · +251 909 184 591</p></div><div className="text-right"><p className="font-display text-xl font-bold">INVOICE</p><p>{view.code}</p><p className="text-muted">{gcDate(view.createdAt)}{view.dueDate ? ` · due ${gcDate(view.dueDate)}` : ''}</p></div></div>
            <div><p className="text-xs text-muted">Bill to</p><p className="font-semibold">{view.customer?.name}</p><p>Order {view.order.code} · {view.order.title}</p></div>
            <table className="w-full"><tbody>
              <tr><td className="td">{view.notes || `Order ${view.order.code}`}</td><td className="td text-right">{money(view.subtotal)}</td></tr>
              <tr><td className="td">VAT</td><td className="td text-right">{money(view.tax)}</td></tr>
              <tr><td className="td font-bold">Total</td><td className="td text-right font-bold">{money(view.total)}</td></tr>
              <tr><td className="td">Paid</td><td className="td text-right">{money(view.paid)}</td></tr>
              <tr><td className="td font-semibold">Balance due</td><td className="td text-right font-semibold">{money(n(view.total) - n(view.paid))}</td></tr>
            </tbody></table>
            <p className="text-xs text-muted">Payment: telebirr, CBE Birr or bank transfer. Quote the invoice number.</p>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {view.status === 'ISSUED' && n(view.paid) === 0 && <button type="button" disabled={busy} onClick={() => run(async () => { await post(`/admin/finance/invoices/${view.id}/void`); setView(null); inv.reload(); })} className="a-btn a-btn-line">Void</button>}
            <PrintButton />
          </div>
        </Modal>
      )}
    </>
  );
}

function IssueModal({ pick, order, onClose, onDone }: { pick: Recv[] | null; order: Recv | null; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAction();
  const [orderId, setOrderId] = useState(order?.id ?? pick?.[0]?.id ?? '');
  const chosen = order ?? pick?.find((p) => p.id === orderId);
  return (
    <Modal open onClose={onClose} title="Issue invoice">
      <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post('/admin/finance/invoices', { orderId, amount: f.get('amount') || null, dueDays: Number(f.get('dueDays') || 14), notes: f.get('notes') || '' }))) onDone(); }} className="flex flex-col gap-3">
        {pick && <F label="Order"><select value={orderId} onChange={(e) => setOrderId(e.target.value)} className="a-input">{pick.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.customer} · {money(p.total - p.invoiced)} not invoiced</option>)}</select></F>}
        {chosen && <p className="text-sm text-muted">Order total {money(chosen.total)} · already invoiced {money(chosen.invoiced)}</p>}
        <F label="Amount incl. VAT (ETB)" hint="Leave empty to invoice everything not yet invoiced. For a 50% deposit enter half the total."><input name="amount" type="number" min={0} step="0.01" className="a-input" /></F>
        <F label="Payment due in (days)"><input name="dueDays" type="number" min={0} max={365} defaultValue={14} className="a-input" /></F>
        <F label="Description"><input name="notes" maxLength={500} placeholder="e.g. 50% deposit" className="a-input" /></F>
        <ErrorNote error={error} />
        <button type="submit" disabled={busy || !orderId} className="a-btn a-btn-ink">Issue invoice</button>
      </form>
    </Modal>
  );
}
