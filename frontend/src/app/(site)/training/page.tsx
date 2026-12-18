import type { Metadata } from 'next';
import { TrainingPage } from '@/components/public/pages/Pages';

export const metadata: Metadata = { title: 'Skills training', description: 'Practical garment and fashion training with certificates and job placement support.', alternates: { canonical: '/training' } };

export default function Page() {
  return <TrainingPage />;
}
