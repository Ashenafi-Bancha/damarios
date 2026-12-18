'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FlaskConical, RotateCcw, Trash2 } from 'lucide-react';
import { ErrorNote, Loading, PageHeader, Pill, Stat, useAction, useApi } from '@/components/admin/ui';
import { Card, post, Table } from '@/components/admin/erp';
import { roleName } from '@/components/admin/AdminShell';
import { gcDate } from '@/lib/format';

interface Demo { loaded: boolean; loadedAt: string | null; allowed: boolean; counts: { orders: number; customers: number; students: number }; password: string | null; accounts: { email: string; name: string; role: string; title: string; start: string; active: boolean }[] }

/** The guided story a presenter can follow. Each step opens the screen where it happens. */
const TOUR: { title: string; who: string; steps: { text: string; href: string }[] }[] = [
  {
    title: '1 · A hotel orders 500 uniforms', who: 'Sales → Production → Quality → Dispatch → Finance',
    steps: [
      { text: 'The website brief arrives as inquiry INQ-… with sizes, colours and logo', href: '/custom-orders' },
      { text: 'Sales prepares a quotation from the inquiry; a manager approves and sends it', href: '/admin/quotations' },
      { text: 'The customer approves online; sales order DM-0101 is created automatically', href: '/admin/orders' },
      { text: 'Production plans two production orders; twill is short, so a purchase request is raised', href: '/admin/manufacturing' },
      { text: 'Procurement approves, orders and receives the fabric; materials are reserved and issued', href: '/admin/procurement' },
      { text: 'Cutting, sewing, finishing and QC are recorded, with a rework loop', href: '/admin/quality' },
      { text: 'Finished goods are packed, a delivery note is printed and signed', href: '/admin/dispatch' },
      { text: 'Deposit and balance invoices, payments and the order’s profit margin', href: '/admin/invoices' },
    ],
  },
  {
    title: '2 · A young woman becomes a machine operator', who: 'Training → Placement',
    steps: [
      { text: 'Tigist applies on the website (APP-…) and is accepted into a class', href: '/admin/training' },
      { text: 'The trainer records attendance and practical results', href: '/admin/classroom' },
      { text: 'The training manager approves her certificate; anyone can verify it online', href: '/admin/classroom?tab=certificates' },
      { text: 'She is referred to an employer and placed; the impact figures update', href: '/admin/classroom?tab=graduates' },
    ],
  },
  {
    title: '3 · Shop, portals and reporting', who: 'Customer, student and management',
    steps: [
      { text: 'Buy a ready-made product: cart, checkout, order reference', href: '/products' },
      { text: 'Track any reference (DM-, INQ-, APP-, QT-) with the phone number', href: '/track' },
      { text: 'Sign in to the customer or student portal with a demo account', href: '/portal' },
      { text: 'Management report and Excel exports, all computed from the records', href: '/admin/reports' },
    ],
  },
];

export default function DemoPage() {
  const d = useApi<Demo>('/admin/demo');
  const { busy, error, run } = useAction();
  const [done, setDone] = useState('');
  const demo = d.data;

  return (
    <>
      <PageHeader title="Demo center" sub="Load a linked set of illustrative records and role accounts to present the platform, then remove them without touching real data." />
      <ErrorNote error={error || d.error} />
      {!demo ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Status" value={demo.loaded ? 'Loaded' : 'Not loaded'} note={demo.loadedAt ? `since ${gcDate(demo.loadedAt)}` : undefined} tone={demo.loaded ? 'warn' : 'muted'} />
            <Stat label="Demo orders" value={demo.counts.orders} />
            <Stat label="Demo customers" value={demo.counts.customers} />
            <Stat label="Demo trainees" value={demo.counts.students} />
          </div>
          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={busy || !demo.allowed} onClick={async () => { setDone(''); if (await run(() => post('/admin/demo/load'))) { setDone('Demonstration data loaded.'); d.reload(); } }} className="a-btn a-btn-ink">{demo.loaded ? <RotateCcw className="h-4 w-4" /> : <FlaskConical className="h-4 w-4" />}{demo.loaded ? 'Reset demo data' : 'Load demo data'}</button>
              {demo.loaded && <button type="button" disabled={busy} onClick={async () => { if (!window.confirm('Remove every demonstration record and demo account? Real records are not touched.')) return; setDone(''); if (await run(() => post('/admin/demo/remove'))) { setDone('Demonstration data removed.'); d.reload(); } }} className="a-btn a-btn-line"><Trash2 className="h-4 w-4" />Remove demo data</button>}
              {busy && <span className="text-sm text-muted">Working… this takes a few seconds.</span>}
              {done && <span className="text-sm font-semibold text-[#1E6B34]">{done}</span>}
            </div>
            <p className="mt-3 text-sm text-muted">Only the super administrator can load or remove it. Every demo record carries a “Demo” tag and is deleted by Remove; records you create yourself are never deleted. {!demo.allowed && 'Demo data is switched off on this server (set ALLOW_DEMO_DATA=true to allow it).'} While demo data is loaded, new website submissions are also tagged as demo.</p>
          </Card>
          <Card title="Demo accounts">
            {demo.password ? <p className="mb-3 text-sm">Every demo account uses the password <code className="rounded bg-paper px-2 py-0.5 font-semibold">{demo.password}</code>. These accounts exist only while demo data is loaded and must never be used for real work.</p> : <p className="mb-3 text-sm text-muted">Load the demo data to create these accounts.</p>}
            <Table head={['Role', 'Name', 'Email', 'Opens', '']}>
              {demo.accounts.map((a) => (
                <tr key={a.email}>
                  <td className="td font-semibold">{a.role === 'CUSTOMER' ? 'Customer portal' : a.role === 'STUDENT' ? 'Student portal' : roleName(a.role)}</td>
                  <td className="td">{a.name}</td>
                  <td className="td"><code className="text-xs">{a.email}</code></td>
                  <td className="td text-xs">{a.start}</td>
                  <td className="td">{a.active ? <Pill tone="green">Active</Pill> : <Pill tone="gray">Not created</Pill>}</td>
                </tr>
              ))}
            </Table>
            <p className="mt-3 text-xs text-muted">Sign out and sign in as a role to see exactly what that person sees: menus, buttons and approvals follow the role’s permissions (Users &amp; roles).</p>
          </Card>
          <div className="grid gap-5 lg:grid-cols-3">
            {TOUR.map((t) => (
              <Card key={t.title} title={t.title}>
                <p className="-mt-2 mb-3 text-xs text-muted">{t.who}</p>
                <ol className="flex flex-col gap-2">{t.steps.map((s, i) => <li key={i}><Link href={s.href} target={s.href.startsWith('/admin') ? undefined : '_blank'} className="group flex items-start gap-3 rounded-lg p-2 text-sm hover:bg-paper"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">{i + 1}</span><span className="flex-1">{s.text}</span><ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted group-hover:text-teal" /></Link></li>)}</ol>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
