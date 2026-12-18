'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Bell } from 'lucide-react';
import { api } from '@/lib/api';
import { DEMO } from '@/lib/demo';
import { timeAgo } from '@/lib/format';

interface Notice { id: string; title: string; body?: string | null; link?: string | null; createdAt: string; readAt?: string | null; isDemo?: boolean }

/** Work waiting for this person (new inquiries, shortages, approvals…), for the modules they can open. */
export default function NotificationBell() {
  const [rows, setRows] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (DEMO) return;
    api<{ rows: Notice[]; unread: number }>('/admin/notifications').then((d) => { setRows(d.rows); setUnread(d.unread); }).catch(() => undefined);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function toggle() {
    setOpen((o) => !o);
    if (!open && unread) { setUnread(0); api('/admin/notifications/read', { method: 'POST' }).catch(() => undefined); }
  }

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} className="relative flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#C9D5E8] hover:bg-paper">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-teal px-1 text-[11px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#DCE4F0] px-4 py-3"><span className="font-semibold">Notifications</span><Link href="/admin/orders?tab=requests" onClick={() => setOpen(false)} className="text-xs font-semibold text-teal">Website requests</Link></div>
          <ul className="max-h-[420px] overflow-y-auto">
            {rows.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">Nothing new.</li>}
            {rows.map((n) => {
              const body = <><span className="block text-sm font-medium leading-snug">{n.title}</span>{n.body && <span className="mt-0.5 block text-xs text-muted">{n.body}</span>}<span className="mt-1 block text-[11px] text-muted">{timeAgo(n.createdAt)}{n.isDemo ? ' · demo' : ''}</span></>;
              const cls = clsx('block border-b border-[#EEF2F8] px-4 py-3 hover:bg-paper', !n.readAt && 'bg-[#F2F7FD]');
              return <li key={n.id}>{n.link ? <Link href={n.link} onClick={() => setOpen(false)} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
