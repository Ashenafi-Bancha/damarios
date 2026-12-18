import type { Metadata } from 'next';
import { PortalPage } from '@/components/public/pages/Portal';

export const metadata: Metadata = { title: 'My account', alternates: { canonical: '/portal' }, robots: { index: false } };

export default function Page() {
  return <PortalPage />;
}
