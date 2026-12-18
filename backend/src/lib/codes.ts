/**
 * Readable reference numbers: orders DM-0101, employees DM-E001, students DM-S2026-0001, certificates DM-CERT-2026-0001,
 * quotations QT-2026-0001, production orders MO-2026-0001, purchase orders PO-2026-0001 and so on.
 *
 * The next number is one more than the highest already used with that prefix (not a row count, which repeats
 * after deletions). If two people save at the same moment and get the same number, the database's unique
 * index rejects the second one and it is retried with the next number.
 */
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

type Field = 'code' | 'certificateNo';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = any;

async function highest(db: Client, table: string, field: Field, prefix: string): Promise<number> {
  const rows: Record<string, string | null>[] = await db[table].findMany({ where: { [field]: { startsWith: prefix } }, select: { [field]: true } });
  let max = 0;
  for (const r of rows) {
    const n = parseInt((r[field] ?? '').slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max;
}

export interface CodeSpec { table: string; field?: Field; prefix: string; pad: number; start?: number }

/** Creates a record with the next free code, retrying if someone else took it at the same moment. */
export async function withNextCode<T>(opts: CodeSpec, create: (code: string) => Promise<T>): Promise<T> {
  const field = opts.field ?? 'code';
  for (let attempt = 0; attempt < 5; attempt++) {
    const n = Math.max(await highest(prisma, opts.table, field, opts.prefix), opts.start ?? 0) + 1 + attempt;
    try {
      return await create(`${opts.prefix}${String(n).padStart(opts.pad, '0')}`);
    } catch (e) {
      const clash = e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
      if (!clash || attempt === 4) throw e;
    }
  }
  throw new Error('Could not find a free code');
}

/** The next code, read inside a transaction (for records created as part of a bigger step). */
export async function nextCode(db: Client, opts: CodeSpec): Promise<string> {
  const n = Math.max(await highest(db, opts.table, opts.field ?? 'code', opts.prefix), opts.start ?? 0) + 1;
  return `${opts.prefix}${String(n).padStart(opts.pad, '0')}`;
}

const year = () => new Date().getFullYear();
export const ORDER_CODE = { table: 'order', prefix: 'DM-', pad: 4, start: 100 };
export const EMPLOYEE_CODE = { table: 'employee', prefix: 'DM-E', pad: 3 };
export const studentCode = () => ({ table: 'student', prefix: `DM-S${year()}-`, pad: 4 });
export const certificateCode = () => ({ table: 'enrollment', field: 'certificateNo' as const, prefix: `DM-CERT-${year()}-`, pad: 4 });
export const inquiryCode = () => ({ table: 'request', prefix: `INQ-${year()}-`, pad: 4 });
export const applicationCode = () => ({ table: 'trainingApplication', prefix: `APP-${year()}-`, pad: 4 });
export const quotationCode = () => ({ table: 'quotation', prefix: `QT-${year()}-`, pad: 4 });
export const productionCode = () => ({ table: 'workOrder', prefix: `MO-${year()}-`, pad: 4 });
export const purchaseRequestCode = () => ({ table: 'purchaseRequest', prefix: `PR-${year()}-`, pad: 4 });
export const purchaseOrderCode = () => ({ table: 'purchaseOrder', prefix: `PO-${year()}-`, pad: 4 });
export const receiptCode = () => ({ table: 'goodsReceipt', prefix: `GRN-${year()}-`, pad: 4 });
export const inspectionCode = () => ({ table: 'inspection', prefix: `QC-${year()}-`, pad: 4 });
export const shipmentCode = () => ({ table: 'shipment', prefix: `DN-${year()}-`, pad: 4 });
export const invoiceCode = () => ({ table: 'invoice', prefix: `INV-${year()}-`, pad: 4 });
export const assetCode = () => ({ table: 'asset', prefix: 'AS-', pad: 3 });
