'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Bell, CheckCircle2, Circle, FileText, GraduationCap, Loader2, LogOut, Package, Receipt, UserRound } from 'lucide-react';
import { useSite } from '../SiteContext';
import { QuoteTable, STATUS_LABEL, type Quote } from './Orders';
import { api } from '@/lib/api';
import { etb, gcDate } from '@/lib/format';
import { isPhone, PHONE_PATTERN } from '@/lib/forms';

interface Me { id: string; name: string; role: string }
const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const ORDER_STEPS = ['NEW', 'CONFIRMED', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY', 'DISPATCHED', 'DELIVERED'];

function useLabel() {
  const { lang } = useSite();
  return (s: string) => (STATUS_LABEL[s] ? STATUS_LABEL[s][lang === 'am' ? 1 : 0] : s.replace(/_/g, ' ').toLowerCase());
}

function Card({ title, icon: Icon, children, className }: { title: string; icon: typeof Package; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx('rounded-2xl border border-ivory-line bg-white p-5 md:p-7', className)}>
      <h2 className="mb-4 flex items-center gap-3 font-serif text-2xl"><Icon className="h-5 w-5 text-teal" strokeWidth={1.6} />{title}</h2>
      {children}
    </section>
  );
}

/** Customer and student accounts: sign in, create an account, and each person's own dashboard. */
export function PortalPage() {
  const { tx } = useSite();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const load = useCallback(() => api<Me>('/auth/me').then(setMe).catch(() => setMe(null)), []);
  useEffect(() => { load(); }, [load]);

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setMe(null);
  }

  if (me === undefined) return <section className="section"><div className="wrap"><Loader2 className="h-6 w-6 animate-spin text-teal" /></div></section>;
  if (!me) return <SignIn onDone={load} />;
  return (
    <section className="section pt-10 md:pt-14">
      <div className="wrap">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow text-teal">{tx('My account', 'የእኔ መለያ')}</p><h1 className="h2">{tx(`Welcome, ${me.name}`, `እንኳን ደህና መጡ፣ ${me.name}`)}</h1></div>
          <button type="button" onClick={logout} className="btn btn-line min-h-[44px]"><LogOut className="h-4 w-4" />{tx('Sign out', 'ውጣ')}</button>
        </div>
        {me.role === 'CUSTOMER' ? <CustomerDashboard /> : me.role === 'STUDENT' ? <StudentDashboard /> : (
          <div className="flex flex-col items-start gap-4 rounded-2xl bg-ivory-warm p-6">
            <p>{tx('You are signed in with a staff account.', 'በሠራተኛ መለያ ገብተዋል።')}</p>
            <Link href="/admin" className="btn btn-ink">{tx('Open the management system', 'የአስተዳደር ሥርዓቱን ይክፈቱ')}</Link>
          </div>
        )}
      </div>
    </section>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const { tx } = useSite();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      if (mode === 'login') {
        await api('/auth/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
      } else {
        if (!isPhone(String(f.get('phone')))) throw new Error(tx('Please check the phone number.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ።'));
        await api('/portal/register', { method: 'POST', body: { name: f.get('name'), company: f.get('company'), email: f.get('email'), phone: f.get('phone'), password: f.get('password'), country: f.get('country') || 'Ethiopia' } });
      }
      onDone();
    } catch (err) {
      setError(errText(err, tx('Could not sign in.', 'መግባት አልተቻለም።')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section pt-10 md:pt-16">
      <div className="wrap grid gap-12 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <p className="eyebrow text-teal">{tx('My account', 'የእኔ መለያ')}</p>
          <h1 className="h2">{tx('Your orders, quotations and training in one place.', 'ትዕዛዞችዎ፣ የዋጋ ማቅረቢያዎችዎ እና ስልጠናዎ በአንድ ቦታ።')}</h1>
          <ul className="flex flex-col gap-3 text-muted">
            {[tx('Follow production and delivery of every order', 'የእያንዳንዱን ትዕዛዝ ምርት እና ርክክብ ይከታተሉ'), tx('Approve quotations and see invoices and payments', 'የዋጋ ማቅረቢያዎችን ያጽድቁ፣ ደረሰኞችን እና ክፍያዎችን ይመልከቱ'), tx('Students: attendance, results, fees and certificate', 'ሠልጣኞች፡ መገኘት፣ ውጤት፣ ክፍያ እና ሰርተፊኬት')].map((x) => <li key={x} className="flex gap-3"><CheckCircle2 className="h-5 w-5 flex-none text-teal" />{x}</li>)}
          </ul>
          <p className="text-sm text-muted">{tx('Student accounts are created by the training office after enrollment. No account? You can still ', 'የሠልጣኝ መለያዎች ከምዝገባ በኋላ በስልጠና ቢሮ ይፈጠራሉ። መለያ የለዎትም? አሁንም ')}<Link href="/track" className="font-semibold text-teal underline underline-offset-4">{tx('track with your reference number', 'በቁጥርዎ መከታተል ይችላሉ')}</Link>.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-white p-6 md:p-8">
          <div role="tablist" className="mb-2 grid grid-cols-2 gap-2 rounded-full bg-ivory-warm p-1">
            {(['login', 'register'] as const).map((m) => <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(''); }} className={clsx('min-h-[42px] rounded-full text-sm font-semibold', mode === m ? 'bg-ink text-white' : 'text-ink')}>{m === 'login' ? tx('Sign in', 'ግባ') : tx('Create a customer account', 'የደንበኛ መለያ ይፍጠሩ')}</button>)}
          </div>
          {mode === 'register' && (
            <>
              <label className="field">{tx('Your name', 'ስምዎ')}<input className="input" name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
              <label className="field">{tx('Company / organization (optional)', 'ድርጅት (አማራጭ)')}<input className="input" name="company" maxLength={120} autoComplete="organization" /></label>
              <label className="field">{tx('Phone', 'ስልክ')}<input className="input" name="phone" required type="tel" pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" /></label>
              <label className="field">{tx('Country', 'አገር')}<input className="input" name="country" defaultValue="Ethiopia" maxLength={60} /></label>
            </>
          )}
          <label className="field">{tx('Email', 'ኢሜይል')}<input className="input" name="email" type="email" required maxLength={120} autoComplete="email" /></label>
          <label className="field">{tx('Password', 'የይለፍ ቃል')}<input className="input" name="password" type="password" required minLength={mode === 'register' ? 10 : 1} maxLength={200} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            {mode === 'register' && <span className="text-xs font-normal text-muted">{tx('At least 10 characters, with letters and numbers.', 'ቢያንስ 10 ፊደላት፣ ከፊደል እና ከቁጥር ጋር።')}</span>}</label>
          {error && <p role="alert" className="rounded-lg bg-[#FDECEA] px-4 py-3 text-sm text-[#8A1F17]">{error}</p>}
          <button type="submit" disabled={busy} className="btn btn-ink">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'login' ? tx('Sign in', 'ግባ') : tx('Create account', 'መለያ ፍጠር')}</button>
        </form>
      </div>
    </section>
  );
}

interface Notice { id: string; title: string; body?: string | null; createdAt: string; readAt?: string | null }

function Notifications({ rows, kind }: { rows: Notice[]; kind: 'customer' | 'student' }) {
  const { tx } = useSite();
  const unread = rows.filter((n) => !n.readAt).length;
  useEffect(() => { if (unread) api(`/portal/${kind}/notifications/read`, { method: 'POST' }).catch(() => undefined); }, [unread, kind]);
  return (
    <Card title={tx(`Updates${unread ? ` (${unread} new)` : ''}`, `ማሳወቂያዎች${unread ? ` (${unread} አዲስ)` : ''}`)} icon={Bell}>
      {rows.length ? (
        <ul className="flex max-h-[360px] flex-col gap-3 overflow-y-auto">
          {rows.map((n) => <li key={n.id} className={clsx('rounded-xl p-3 text-sm', n.readAt ? 'bg-ivory-warm/60' : 'bg-ivory-warm')}><span className="block text-xs text-muted">{gcDate(n.createdAt)}</span><span className="font-semibold">{n.title}</span>{n.body && <span className="block text-muted">{n.body}</span>}</li>)}
        </ul>
      ) : <p className="text-sm text-muted">{tx('No updates yet.', 'ገና ማሳወቂያ የለም።')}</p>}
    </Card>
  );
}

interface CustomerData {
  profile: { name: string; phone?: string | null; email?: string | null; address?: string | null };
  orders: { id: string; code: string; title: string; stage: string; total: string | number; paid: number; balance: number; progress: number | null; dueDate?: string | null; createdAt: string; quantity: number;
    events: { id: string; text: string; createdAt: string }[]; shipments: { code: string; status: string; deliveredAt?: string | null }[] }[];
  quotations: (Quote & { id: string })[];
  invoices: { id: string; code: string; total: string | number; status: string; dueDate?: string | null; createdAt: string; notes?: string | null; order: { code: string } }[];
  notifications: Notice[];
}

function CustomerDashboard() {
  const { tx } = useSite();
  const label = useLabel();
  const [d, setD] = useState<CustomerData | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<CustomerData>('/portal/customer').then(setD).catch((e) => setError(errText(e, 'Could not load'))), []);
  useEffect(() => { load(); }, [load]);

  async function decide(id: string, decision: 'APPROVED' | 'REJECTED') {
    setBusy(true);
    try { await api(`/portal/customer/quotations/${id}/decision`, { method: 'POST', body: { decision } }); await load(); } catch (e) { setError(errText(e, 'Could not save')); } finally { setBusy(false); }
  }

  if (error && !d) return <p role="alert" className="text-[#8A1F17]">{error}</p>;
  if (!d) return <Loader2 className="h-6 w-6 animate-spin text-teal" />;
  const pending = d.quotations.filter((q) => q.status === 'SENT');
  const due = d.invoices.filter((i) => i.status === 'ISSUED').reduce((s, i) => s + Number(i.total), 0);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-3 gap-3">
          {[[tx('Orders', 'ትዕዛዞች'), d.orders.length], [tx('Quotations to answer', 'መልስ የሚጠብቁ'), pending.length], [tx('Balance due', 'ቀሪ ክፍያ'), etb(d.orders.reduce((s, o) => s + o.balance, 0))]].map(([k, v]) => (
            <div key={String(k)} className="rounded-2xl bg-ink p-4 text-white md:p-5"><span className="block text-xs text-muted-mist">{k}</span><span className="font-serif text-2xl md:text-3xl">{v}</span></div>
          ))}
        </div>
        {pending.length > 0 && (
          <Card title={tx('Quotations waiting for you', 'እርስዎን የሚጠብቁ የዋጋ ማቅረቢያዎች')} icon={FileText} className="border-teal">
            {pending.map((q) => (
              <div key={q.id} className="border-b border-ivory-line pb-5 last:border-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{q.code} · {q.title}</span><span className="text-sm text-muted">{tx('Valid until', 'የሚያገለግልበት')} {gcDate(q.validUntil)}</span></div>
                <QuoteTable q={q} />
                <div className="mt-4 flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={() => decide(q.id, 'APPROVED')} className="btn btn-ink min-h-[46px]">{tx('Approve', 'አጽድቅ')}</button><button type="button" disabled={busy} onClick={() => decide(q.id, 'REJECTED')} className="btn btn-line min-h-[46px]">{tx('Decline', 'አልቀበልም')}</button></div>
              </div>
            ))}
          </Card>
        )}
        <Card title={tx('My orders', 'ትዕዛዞቼ')} icon={Package}>
          {d.orders.length === 0 ? <p className="text-sm text-muted">{tx('No orders yet.', 'ገና ትዕዛዝ የለም።')} <Link href="/products" className="font-semibold text-teal">{tx('Explore products', 'ምርቶችን ይመልከቱ')}</Link></p> : (
            <ul className="flex flex-col divide-y divide-ivory-line">
              {d.orders.map((o) => {
                const at = ORDER_STEPS.indexOf(o.stage);
                return (
                  <li key={o.id} className="py-4">
                    <button type="button" onClick={() => setOpen(open === o.id ? null : o.id)} aria-expanded={open === o.id} className="flex w-full flex-wrap items-center justify-between gap-2 text-left">
                      <span><span className="block text-xs text-muted">{o.code} · {gcDate(o.createdAt)}</span><span className="font-semibold">{o.title}</span></span>
                      <span className="rounded-full bg-ivory-warm px-3 py-1 text-xs font-semibold text-teal">{label(o.stage)}</span>
                    </button>
                    <div className="mt-3 flex gap-1" aria-hidden="true">{ORDER_STEPS.map((s, i) => <span key={s} className={clsx('h-1.5 flex-1 rounded-full', i <= at ? 'bg-teal' : 'bg-ivory-warm')} />)}</div>
                    {open === o.id && (
                      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                        <div className="flex flex-col gap-1">
                          <span>{tx('Total', 'ድምር')}: <b>{etb(o.total)}</b></span><span>{tx('Paid', 'የተከፈለ')}: {etb(o.paid)}</span><span>{tx('Balance', 'ቀሪ')}: {etb(o.balance)}</span>
                          {o.progress !== null && <span>{tx('Production', 'ምርት')}: {o.progress}%</span>}
                          {o.dueDate && <span>{tx('Planned delivery', 'የታቀደ ርክክብ')}: {gcDate(o.dueDate)}</span>}
                          {o.shipments.map((s) => <span key={s.code}>{s.code} · {label(s.status)}{s.deliveredAt ? ` · ${gcDate(s.deliveredAt)}` : ''}</span>)}
                        </div>
                        <ul className="flex flex-col gap-2 border-l-2 border-ivory-line pl-4">{[...o.events].reverse().slice(0, 8).map((e) => <li key={e.id}><span className="block text-xs text-muted">{gcDate(e.createdAt)}</span>{e.text}</li>)}</ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
      <div className="flex flex-col gap-6">
        <Notifications rows={d.notifications} kind="customer" />
        <Card title={tx('Invoices', 'ደረሰኞች')} icon={Receipt}>
          {due > 0 && <p className="mb-3 rounded-xl bg-[#FFF4DC] p-3 text-sm text-[#6B4A00]">{tx(`Open invoices: ${etb(due)}`, `ያልተከፈሉ ደረሰኞች፡ ${etb(due)}`)}</p>}
          {d.invoices.length ? <ul className="flex flex-col gap-2 text-sm">{d.invoices.map((i) => <li key={i.id} className="flex justify-between gap-3"><span>{i.code}<span className="block text-xs text-muted">{i.order.code}{i.notes ? ` · ${i.notes}` : ''}</span></span><span className="text-right">{etb(i.total)}<span className={clsx('block text-xs', i.status === 'PAID' ? 'text-[#17643A]' : 'text-[#6B4A00]')}>{label(i.status)}</span></span></li>)}</ul> : <p className="text-sm text-muted">{tx('No invoices yet.', 'ገና ደረሰኝ የለም።')}</p>}
        </Card>
        <Card title={tx('Profile', 'መገለጫ')} icon={UserRound}>
          <dl className="flex flex-col gap-1 text-sm"><dt className="font-semibold">{d.profile.name}</dt><dd className="text-muted">{d.profile.phone}</dd><dd className="text-muted">{d.profile.email}</dd><dd className="text-muted">{d.profile.address}</dd></dl>
          <Link href="/custom-orders" className="btn btn-line mt-4 min-h-[44px] w-full">{tx('Request a new quotation', 'አዲስ ዋጋ ይጠይቁ')}</Link>
        </Card>
      </div>
    </div>
  );
}

interface StudentData {
  profile: { name: string; code: string; employmentStatus: string; employer?: string | null; jobTitle?: string | null; placements: { id: string; employer: string; position: string; status: string; startDate?: string | null }[] };
  enrollments: { id: string; status: string; fee: string | number; paid: number; balance: number; sessions: number; attendancePct?: number | null; result?: string | null; certificateNo?: string | null; certificateDate?: string | null; certRequestedAt?: string | null;
    class: { name: string; schedule?: string | null; instructor?: string | null; startDate?: string | null; endDate?: string | null; course: { name: string; duration: string } };
    assessments: { id: string; kind: string; title: string; score: string | number; maxScore: string | number; date: string }[]; recentAttendance: { date: string; status: string }[] }[];
  notifications: Notice[];
}

function StudentDashboard() {
  const { tx } = useSite();
  const label = useLabel();
  const [d, setD] = useState<StudentData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api<StudentData>('/portal/student').then(setD).catch((e) => setError(errText(e, 'Could not load'))); }, []);
  if (error) return <p role="alert" className="text-[#8A1F17]">{error}</p>;
  if (!d) return <Loader2 className="h-6 w-6 animate-spin text-teal" />;
  const EMP: Record<string, string> = { IN_TRAINING: tx('In training', 'በስልጠና ላይ'), SEEKING: tx('Looking for work', 'ሥራ በመፈለግ ላይ'), EMPLOYED: tx('Employed', 'ተቀጥሯል'), SELF_EMPLOYED: tx('Self-employed', 'የግል ሥራ'), FURTHER_STUDY: tx('Further study', 'ተጨማሪ ትምህርት') };
  return (
    <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
      <div className="flex flex-col gap-6">
        {d.enrollments.map((e) => (
          <Card key={e.id} title={e.class.course.name} icon={GraduationCap}>
            <p className="-mt-2 mb-4 text-sm text-muted">{e.class.name}{e.class.schedule ? ` · ${e.class.schedule}` : ''}{e.class.instructor ? ` · ${e.class.instructor}` : ''}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[[tx('Status', 'ሁኔታ'), label(e.status)], [tx('Attendance', 'መገኘት'), e.attendancePct != null ? `${e.attendancePct}%` : '—'], [tx('Result', 'ውጤት'), e.result || '—'], [tx('Fee balance', 'ቀሪ ክፍያ'), etb(e.balance)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-ivory-warm p-3"><span className="block text-xs text-muted">{k}</span><span className="font-semibold">{v}</span></div>
              ))}
            </div>
            {e.certificateNo ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFE3CD] bg-[#F1FAF4] p-4 text-sm">
                <span className="flex items-center gap-2 font-semibold text-[#17643A]"><CheckCircle2 className="h-5 w-5" />{tx('Certificate', 'ሰርተፊኬት')} {e.certificateNo}{e.certificateDate ? ` · ${gcDate(e.certificateDate)}` : ''}</span>
                <Link href="/track?tab=certificate" className="font-semibold text-teal underline underline-offset-4">{tx('Verification page', 'ማረጋገጫ ገጽ')}</Link>
              </div>
            ) : e.certRequestedAt ? <p className="mt-4 text-sm text-muted">{tx('Your trainer has requested your certificate. It is waiting for approval.', 'አሠልጣኝዎ ሰርተፊኬትዎን ጠይቀዋል፤ ማጽደቅን በመጠበቅ ላይ ነው።')}</p> : null}
            {e.assessments.length > 0 && (
              <table className="mt-5 w-full text-sm">
                <thead><tr className="text-left text-muted"><th className="pb-2 font-semibold">{tx('Assessment', 'ምዘና')}</th><th className="pb-2 font-semibold">{tx('Type', 'ዓይነት')}</th><th className="pb-2 text-right font-semibold">{tx('Score', 'ውጤት')}</th></tr></thead>
                <tbody>{e.assessments.map((a) => <tr key={a.id} className="border-t border-ivory-line"><td className="py-2">{a.title}<span className="block text-xs text-muted">{gcDate(a.date)}</span></td><td className="py-2">{a.kind === 'THEORY' ? tx('Theory', 'ንድፈ ሐሳብ') : tx('Practical', 'ተግባር')}</td><td className="py-2 text-right font-semibold">{Number(a.score)} / {Number(a.maxScore)}</td></tr>)}</tbody>
              </table>
            )}
            {e.recentAttendance.length > 0 && (
              <div className="mt-5"><p className="mb-2 text-xs text-muted">{tx('Recent attendance', 'የቅርብ ጊዜ መገኘት')}</p>
                <div className="flex flex-wrap gap-1.5">{e.recentAttendance.map((a) => <span key={a.date} title={`${gcDate(a.date)} · ${a.status}`} className={clsx('flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-semibold', a.status === 'PRESENT' ? 'bg-[#E3F4EA] text-[#17643A]' : a.status === 'LATE' ? 'bg-[#FFF4DC] text-[#6B4A00]' : 'bg-[#FDECEA] text-[#8A1F17]')}>{new Date(a.date).getDate()}</span>)}</div>
              </div>
            )}
          </Card>
        ))}
        {d.enrollments.length === 0 && <p className="text-muted">{tx('No classes yet.', 'ገና ክፍል የለም።')}</p>}
      </div>
      <div className="flex flex-col gap-6">
        <Notifications rows={d.notifications} kind="student" />
        <Card title={tx('Career', 'ሙያ')} icon={UserRound}>
          <p className="text-sm"><b>{d.profile.code}</b> · {EMP[d.profile.employmentStatus] ?? d.profile.employmentStatus}</p>
          {d.profile.employer && <p className="text-sm text-muted">{d.profile.jobTitle} · {d.profile.employer}</p>}
          <ul className="mt-3 flex flex-col gap-2 text-sm">{d.profile.placements.map((p) => <li key={p.id} className="flex items-center gap-2">{p.status === 'PLACED' ? <CheckCircle2 className="h-4 w-4 text-teal" /> : <Circle className="h-4 w-4 text-muted" />}{p.position} · {p.employer}</li>)}</ul>
        </Card>
      </div>
    </div>
  );
}
