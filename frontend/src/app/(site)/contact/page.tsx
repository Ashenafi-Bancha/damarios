import type { Metadata } from 'next';
import { ContactPage } from '@/components/public/pages/Pages';

export const metadata: Metadata = { title: 'Contact us', alternates: { canonical: '/contact' } };

export default function Page() {
  return <ContactPage />;
}
