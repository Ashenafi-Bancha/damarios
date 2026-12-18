import type { Metadata } from 'next';
import { ImpactPage } from '@/components/public/pages/Pages';

export const metadata: Metadata = { title: 'Our impact', alternates: { canonical: '/impact' } };

export default function Page() {
  return <ImpactPage />;
}
