import type { Metadata } from 'next';
import { ManufacturingPage } from '@/components/public/pages/Pages';

export const metadata: Metadata = { title: 'Manufacturing', description: 'How Damario’s makes garments: eight steps from design to delivery, with quality control at every stage.', alternates: { canonical: '/manufacturing' } };

export default function Page() {
  return <ManufacturingPage />;
}
