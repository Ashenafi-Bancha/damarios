import type { Metadata } from 'next';
import { TrackPage } from '@/components/public/pages/Orders';

export const metadata: Metadata = { title: 'Track an order', description: 'Follow an order, quotation, inquiry or training application, and verify a certificate.', alternates: { canonical: '/track' }, robots: { index: false } };

export default function Page() {
  return <TrackPage />;
}
