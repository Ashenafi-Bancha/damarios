'use client';

import clsx from 'clsx';
import { Download, Printer } from 'lucide-react';
import { api } from '@/lib/api';
import { etb } from '@/lib/format';
import { Pill } from './ui';

/** Shared pieces for the ERP screens. */

export const post = <T = unknown>(path: string, body: unknown = {}) => api<T>(path, { method: 'POST', body });
export const n = (v: unknown) => Number(v ?? 0);
export const fmtQty = (v: unknown, unit = '') => `${n(v).toLocaleString('en-US', { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;
export const money = (v: unknown) => etb(n(v));

const TONE: Record<string, string> = {
  NEW: 'blue', DRAFT: 'gray', SENT: 'yellow', APPROVED: 'green', REJECTED: 'red', EXPIRED: 'gray', PENDING: 'yellow', ORDERED: 'purple', CANCELLED: 'gray',
  PARTIAL: 'orange', RECEIVED: 'green', CONFIRMED: 'teal', QUOTED: 'purple', IN_PRODUCTION: 'blue', QUALITY_CHECK: 'purple', READY: 'green', DISPATCHED: 'teal', DELIVERED: 'green',
  PACKED: 'yellow', RETURNED: 'red', ISSUED: 'yellow', PAID: 'green', VOID: 'gray', SHORTAGE: 'red', RESERVED: 'teal', NOT_PLANNED: 'gray',
  PLANNED: 'gray', ON_TRACK: 'blue', DELAYED: 'red', DONE: 'green', OPERATIONAL: 'green', MAINTENANCE: 'yellow', OUT_OF_SERVICE: 'red', RETIRED: 'gray',
  NONE: 'gray', ENROLLED: 'blue', COMPLETED: 'green', DROPPED: 'gray', ACCEPTED: 'green', REFERRED: 'blue', INTERVIEW: 'yellow', PLACED: 'green', NOT_PLACED: 'gray',
  SEEKING: 'yellow', EMPLOYED: 'green', SELF_EMPLOYED: 'teal', IN_TRAINING: 'blue', FURTHER_STUDY: 'purple', CONTACTED: 'yellow', CONVERTED: 'green', CLOSED: 'gray',
};
export const label = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
export function Status({ value, children }: { value: string; children?: React.ReactNode }) {
  return <Pill tone={TONE[value] ?? 'gray'}>{children ?? label(value)}</Pill>;
}

/** Marks illustrative records so nobody takes them for real business. */
export function DemoTag({ show }: { show?: boolean }) {
  if (!show) return null;
  return <span title="Demonstration record" className="ml-1.5 rounded bg-[#FFF4DC] px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-[#6B4A00]">Demo</span>;
}

/** Downloads a CSV for Excel (reports/export). */
export function ExportButton({ kind, label: text = 'Export to Excel' }: { kind: string; label?: string }) {
  return <a href={`/api/admin/reports/export/${kind}`} className="a-btn a-btn-line"><Download className="h-4 w-4" />{text}</a>;
}

export function PrintButton({ label: text = 'Print / PDF' }: { label?: string }) {
  return <button type="button" onClick={() => window.print()} className="a-btn a-btn-line print:hidden"><Printer className="h-4 w-4" />{text}</button>;
}

/** A small labelled input for the ERP forms. */
export function F({ label: text, children, className, hint }: { label: string; children: React.ReactNode; className?: string; hint?: string }) {
  return <label className={clsx('flex flex-col gap-1.5 text-[13px] font-semibold', className)}>{text}{children}{hint && <span className="text-xs font-normal text-muted">{hint}</span>}</label>;
}

/** Simple bar chart (no chart library). */
export function Bars({ rows, format = (v: number) => v.toLocaleString('en-US'), color = 'bg-teal', height = 140 }: { rows: { label: string; value: number; value2?: number }[]; format?: (v: number) => string; color?: string; height?: number }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.value, r.value2 ?? 0)));
  return (
    <div className="flex items-end gap-2" style={{ height: height + 34 }}>
      {rows.map((r) => (
        <div key={r.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="flex w-full items-end justify-center gap-0.5" style={{ height }}>
            <div title={format(r.value)} className={clsx('w-full max-w-[28px] rounded-t', color)} style={{ height: `${(r.value / max) * 100}%`, minHeight: r.value ? 3 : 0 }} />
            {r.value2 !== undefined && <div title={format(r.value2)} className="w-full max-w-[28px] rounded-t bg-[#8CC4FF]" style={{ height: `${(r.value2 / max) * 100}%`, minHeight: r.value2 ? 3 : 0 }} />}
          </div>
          <span className="w-full truncate text-center text-[11px] text-muted">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

/** A horizontal list of values as bars, e.g. defects by type. */
export function HBars({ rows, format = (v: number) => v.toLocaleString('en-US') }: { rows: { label: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
          <span className="truncate">{r.label}</span><span className="font-semibold">{format(r.value)}</span>
          <span className="col-span-2 h-2 rounded-full bg-[#ECF1F8]"><span className="block h-2 rounded-full bg-teal" style={{ width: `${(r.value / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

export function Card({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={clsx('card', className)}>
      {(title || action) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="font-display text-lg font-bold">{title}</h2>}{action}</div>}
      {children}
    </section>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr>{head.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="py-8 text-center text-sm text-muted">Nothing here yet.</p>}
    </div>
  );
}
