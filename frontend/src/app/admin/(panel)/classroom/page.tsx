'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Award, BriefcaseBusiness, Check } from 'lucide-react';
import { ErrorNote, Loading, Modal, PageHeader, Stat, Tabs, useAction, useApi } from '@/components/admin/ui';
import { Card, DemoTag, F, label, post, Status, Table } from '@/components/admin/erp';
import { useMe } from '@/components/admin/AdminShell';
import { api } from '@/lib/api';
import { gcDate } from '@/lib/format';

interface Cls { id: string; name: string; startDate?: string | null; status?: string; course: { name: string }; trainer?: { name: string } | null; _count: { enrollments: number } }
interface Results { attendancePct: number | null; sessions: number; theory: number | null; practical: number | null; average: number | null }
interface Enr { id: string; status: string; certificateNo?: string | null; certRequestedAt?: string | null; certRequestedBy?: string | null; student: { id: string; name: string; phone?: string | null; isDemo: boolean }; assessments: { id: string; kind: string; title: string; score: string | number; maxScore: string | number }[]; results: Results }
interface Grad { id: string; name: string; phone?: string | null; employmentStatus: string; employer?: string | null; jobTitle?: string | null; isDemo: boolean; enrollments: { certificateNo: string; certificateDate?: string | null; class: { course: { name: string } } }[]; placements: { id: string; employer: string; position: string; status: string; createdAt: string }[] }
const ATT = ['PRESENT', 'LATE', 'ABSENT', 'LEAVE'] as const;

export default function ClassroomPage() {
  const me = useMe();
  const [tab, setTab] = useState<'class' | 'certificates' | 'graduates'>('class');
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t === 'certificates' || t === 'graduates') setTab(t); }, []);
  const classes = useApi<Cls[]>('/admin/training/classes');
  const [classId, setClassId] = useState('');
  useEffect(() => { if (!classId && classes.data?.length) setClassId((classes.data.find((c) => c._count.enrollments > 0) ?? classes.data[0]).id); }, [classes.data, classId]);
  const isTrainer = me?.role === 'TRAINER';

  return (
    <>
      <PageHeader title="Classroom & graduates" sub={isTrainer ? 'Your classes: attendance, theory and practical assessments, certificate requests.' : 'Attendance, assessments, certificate approval, graduate placement and employer referrals.'} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'class', name: 'Class register' }, ...(isTrainer ? [] : [{ id: 'certificates' as const, name: 'Certificates' }, { id: 'graduates' as const, name: 'Graduates & placement' }])]} />
      {tab === 'class' && (
        <>
          <div className="flex flex-wrap gap-2">{classes.data?.map((c) => <button key={c.id} type="button" onClick={() => setClassId(c.id)} className={clsx('rounded-full border px-3.5 py-2 text-sm', c.id === classId ? 'border-ink bg-ink text-white' : 'border-[#C9D5E8] bg-white')}>{c.name} · {c.course.name} <span className="opacity-70">({c._count.enrollments})</span></button>)}</div>
          {classes.loading && <Loading />}
          {classes.data?.length === 0 && <p className="text-sm text-muted">No classes{isTrainer ? ' assigned to you' : ''} yet.</p>}
          {classId && <Register classId={classId} />}
        </>
      )}
      {tab === 'certificates' && <Certificates classes={classes.data ?? []} />}
      {tab === 'graduates' && <Graduates />}
    </>
  );
}

function Register({ classId }: { classId: string }) {
  const roster = useApi<{ class: Cls; rows: Enr[] }>(`/admin/training/classes/${classId}/roster`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const att = useApi<{ enrollmentId: string; status: string }[]>(`/admin/training/attendance?classId=${classId}&date=${date}`);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [assess, setAssess] = useState<Enr | null>(null);
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  useEffect(() => { const m: Record<string, string> = {}; att.data?.forEach((a) => { m[a.enrollmentId] = a.status; }); setMarks(m); setSaved(false); }, [att.data]);
  const rows = roster.data?.rows ?? [];

  return (
    <Card title="Register" action={<div className="flex items-center gap-2"><input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="a-input" /><button type="button" onClick={() => setMarks(Object.fromEntries(rows.map((r) => [r.id, 'PRESENT'])))} className="a-btn a-btn-line">All present</button></div>}>
      <ErrorNote error={error || roster.error} />
      {!roster.data ? <Loading /> : (
        <>
          <Table head={['Trainee', 'Attendance today', 'Attendance %', 'Theory', 'Practical', 'Average', '']} empty={!rows.length}>
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="td font-semibold">{e.student.name}<DemoTag show={e.student.isDemo} />{e.certificateNo && <span className="block text-xs font-normal text-teal">Certificate {e.certificateNo}</span>}</td>
                <td className="td"><div className="flex gap-1">{ATT.map((s) => <button key={s} type="button" onClick={() => setMarks((m) => ({ ...m, [e.id]: s }))} title={label(s)} className={clsx('h-8 min-w-8 rounded-md border px-2 text-xs font-semibold', marks[e.id] === s ? (s === 'PRESENT' ? 'border-[#1E6B34] bg-[#1E6B34] text-white' : s === 'LATE' ? 'border-[#B7791F] bg-[#B7791F] text-white' : 'border-[#B42318] bg-[#B42318] text-white') : 'border-[#C9D5E8] bg-white')}>{s[0]}</button>)}</div></td>
                <td className="td">{e.results.attendancePct ?? '—'}{e.results.attendancePct !== null && '%'}<span className="block text-xs text-muted">{e.results.sessions} sessions</span></td>
                <td className="td">{e.results.theory ?? '—'}{e.results.theory !== null && '%'}</td>
                <td className="td">{e.results.practical ?? '—'}{e.results.practical !== null && '%'}</td>
                <td className={clsx('td font-semibold', e.results.average !== null && e.results.average < 50 && 'text-[#B42318]')}>{e.results.average ?? '—'}{e.results.average !== null && '%'}</td>
                <td className="td whitespace-nowrap text-right">
                  <button type="button" onClick={() => setAssess(e)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs">Add result</button>
                  {!e.certificateNo && !e.certRequestedAt && <button type="button" disabled={busy} onClick={() => run(async () => { await post(`/admin/training/enrollments/${e.id}/request-certificate`); roster.reload(); })} className="a-btn a-btn-line ml-1 min-h-[34px] px-3 text-xs">Request certificate</button>}
                  {!e.certificateNo && e.certRequestedAt && <span className="ml-2 text-xs text-muted">Certificate requested</span>}
                </td>
              </tr>
            ))}
          </Table>
          {rows.length > 0 && <div className="mt-4 flex items-center gap-3"><button type="button" disabled={busy || !Object.keys(marks).length} onClick={async () => { if (await run(() => post('/admin/training/attendance', { classId, date, records: Object.entries(marks).map(([enrollmentId, status]) => ({ enrollmentId, status })) }))) { setSaved(true); roster.reload(); } }} className="a-btn a-btn-ink">Save attendance</button>{saved && <span className="flex items-center gap-1 text-sm text-[#1E6B34]"><Check className="h-4 w-4" />Saved</span>}</div>}
        </>
      )}
      {assess && (
        <Modal open onClose={() => setAssess(null)} title={`Result · ${assess.student.name}`}>
          {assess.assessments.length > 0 && <ul className="mb-4 flex flex-col gap-1 text-sm">{assess.assessments.map((a) => <li key={a.id} className="flex justify-between rounded bg-paper px-3 py-1.5"><span>{label(a.kind)} · {a.title}</span><span>{Number(a.score)}/{Number(a.maxScore)}</span></li>)}</ul>}
          <form onSubmit={async (ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); if (await run(() => post('/admin/training/assessments', { enrollmentId: assess.id, kind: f.get('kind'), title: f.get('title'), score: Number(f.get('score')), maxScore: Number(f.get('maxScore')) }))) { setAssess(null); roster.reload(); } }} className="grid gap-3 sm:grid-cols-2">
            <F label="Kind"><select name="kind" className="a-input"><option value="PRACTICAL">Practical</option><option value="THEORY">Theory</option></select></F>
            <F label="Title"><input name="title" required minLength={2} maxLength={120} placeholder="e.g. Shirt collar assembly" className="a-input" /></F>
            <F label="Score"><input name="score" type="number" min={0} step="0.5" required className="a-input" /></F>
            <F label="Out of"><input name="maxScore" type="number" min={1} defaultValue={100} className="a-input" /></F>
            <div className="sm:col-span-2"><ErrorNote error={error} /></div>
            <button type="submit" disabled={busy} className="a-btn a-btn-ink sm:col-span-2">Save result</button>
          </form>
        </Modal>
      )}
    </Card>
  );
}

function Certificates({ classes }: { classes: Cls[] }) {
  const [pending, setPending] = useState<(Enr & { className: string; course: string })[] | null>(null);
  const { busy, error, run } = useAction();
  const load = async () => {
    const all: (Enr & { className: string; course: string })[] = [];
    for (const c of classes) {
      const r = await api<{ rows: Enr[] }>(`/admin/training/classes/${c.id}/roster`).catch(() => ({ rows: [] as Enr[] }));
      r.rows.filter((e) => !e.certificateNo && e.certRequestedAt).forEach((e) => all.push({ ...e, className: c.name, course: c.course.name }));
    }
    setPending(all);
  };
  useEffect(() => { if (classes.length) load(); else setPending([]); }, [classes]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card title="Certificate requests">
      <p className="mb-3 text-sm text-muted">A certificate needs: no unpaid balance, an assessment average of at least 50%, and the “certificate” approval right. Issued certificates can be checked on the public site (Track → Verify certificate).</p>
      <ErrorNote error={error} />
      {!pending ? <Loading /> : (
        <Table head={['Trainee', 'Class', 'Attendance', 'Average', 'Requested by', '']} empty={!pending.length}>
          {pending.map((e) => (
            <tr key={e.id}>
              <td className="td font-semibold">{e.student.name}<DemoTag show={e.student.isDemo} /></td>
              <td className="td">{e.className}<span className="block text-xs text-muted">{e.course}</span></td>
              <td className="td">{e.results.attendancePct ?? '—'}%</td>
              <td className="td">{e.results.average ?? '—'}%</td>
              <td className="td">{e.certRequestedBy}<span className="block text-xs text-muted">{e.certRequestedAt && gcDate(e.certRequestedAt)}</span></td>
              <td className="td text-right"><button type="button" disabled={busy} onClick={() => run(async () => { await post(`/admin/training/enrollments/${e.id}/certificate`); await load(); })} className="a-btn a-btn-ink min-h-[34px] px-3 text-xs"><Award className="h-3.5 w-3.5" />Approve & issue</button></td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function Graduates() {
  const g = useApi<Grad[]>('/admin/training/graduates');
  const [refer, setRefer] = useState<Grad | null>(null);
  const { busy, error, run } = useAction();
  const rows = g.data ?? [];
  const employed = rows.filter((r) => ['EMPLOYED', 'SELF_EMPLOYED'].includes(r.employmentStatus)).length;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Graduates" value={rows.length} />
        <Stat label="Employed or self-employed" value={employed} tone="good" />
        <Stat label="Employment rate" value={`${rows.length ? Math.round((employed / rows.length) * 100) : 0}%`} />
        <Stat label="Looking for work" value={rows.filter((r) => r.employmentStatus === 'SEEKING').length} tone="warn" />
      </div>
      <Card title="Graduates">
        <ErrorNote error={error || g.error} />
        <Table head={['Graduate', 'Certificate', 'Employment', 'Placements', '']} empty={!rows.length}>
          {rows.map((s) => (
            <tr key={s.id}>
              <td className="td font-semibold">{s.name}<DemoTag show={s.isDemo} /><span className="block text-xs font-normal text-muted">{s.phone}</span></td>
              <td className="td">{s.enrollments.map((e) => <span key={e.certificateNo} className="block">{e.certificateNo} · {e.class.course.name}</span>)}</td>
              <td className="td"><Status value={s.employmentStatus} />{s.employer && <span className="block text-xs text-muted">{s.jobTitle} at {s.employer}</span>}</td>
              <td className="td text-xs">{s.placements.map((p) => (
                <span key={p.id} className="mb-1 flex items-center gap-2">{p.employer} · {p.position} <Status value={p.status} />
                  {p.status !== 'PLACED' && p.status !== 'NOT_PLACED' && <select aria-label="Update placement" disabled={busy} defaultValue="" onChange={(e) => { const v = e.target.value; if (v) run(async () => { await api(`/admin/training/placements/${p.id}`, { method: 'PATCH', body: { status: v } }); g.reload(); }); }} className="rounded border border-[#C9D5E8] px-1 py-0.5"><option value="">Update…</option><option value="INTERVIEW">Interview</option><option value="PLACED">Placed</option><option value="NOT_PLACED">Not placed</option></select>}
                </span>
              ))}</td>
              <td className="td text-right"><button type="button" onClick={() => setRefer(s)} className="a-btn a-btn-line min-h-[34px] px-3 text-xs"><BriefcaseBusiness className="h-3.5 w-3.5" />Refer to employer</button></td>
            </tr>
          ))}
        </Table>
      </Card>
      {refer && (
        <Modal open onClose={() => setRefer(null)} title={`Refer ${refer.name}`}>
          <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => post('/admin/training/placements', { studentId: refer.id, employer: f.get('employer'), position: f.get('position'), location: f.get('location') || '', status: 'REFERRED' }))) { setRefer(null); g.reload(); } }} className="flex flex-col gap-3">
            <F label="Employer"><input name="employer" required minLength={2} maxLength={160} className="a-input" /></F>
            <F label="Position"><input name="position" required minLength={2} maxLength={120} defaultValue="Machine operator" className="a-input" /></F>
            <F label="Location"><input name="location" maxLength={120} className="a-input" /></F>
            <ErrorNote error={error} />
            <button type="submit" disabled={busy} className="a-btn a-btn-ink">Send referral</button>
          </form>
        </Modal>
      )}
    </>
  );
}
