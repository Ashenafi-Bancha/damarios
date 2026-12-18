'use client';

import { PageHeader } from '@/components/admin/ui';
import { ExportButton, PrintButton } from '@/components/admin/erp';
import Overview from '@/components/admin/Overview';

const EXPORTS: [string, string][] = [['orders', 'Orders'], ['quotations', 'Quotations'], ['production', 'Production'], ['inventory', 'Inventory'], ['quality', 'Quality'], ['finance', 'Finance'], ['invoices', 'Invoices'], ['training', 'Training'], ['employees', 'Employees']];

export default function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" sub="Sales, production, inventory, quality, finance, training and people, calculated from live records.">
        <PrintButton label="Print" />
      </PageHeader>
      <div className="flex flex-wrap gap-2 print:hidden">{EXPORTS.map(([k, l]) => <ExportButton key={k} kind={k} label={l} />)}</div>
      <p className="text-xs text-muted print:hidden">Exports download as CSV files that open in Excel. Each export respects the user’s module permissions.</p>
      <Overview full />
    </>
  );
}
