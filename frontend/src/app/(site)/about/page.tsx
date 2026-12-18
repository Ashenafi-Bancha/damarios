import type { Metadata } from 'next';
import { AboutPage } from '@/components/public/pages/Pages';

export const metadata: Metadata = { title: 'About us', description: 'Damario’s Apparel Hub: a garment manufacturing and skills development hub in Wolaita Sodo, Ethiopia.', alternates: { canonical: '/about' } };

export default function Page() {
  return <AboutPage />;
}
