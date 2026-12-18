import type { Metadata } from 'next';
import { QuotePage } from '@/components/public/pages/Orders';

export const metadata: Metadata = { title: 'Quotation', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <QuotePage token={token} />;
}
