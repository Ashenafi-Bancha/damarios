import type { Metadata } from 'next';
import { NewsPage } from '@/components/public/pages/Pages';

export const metadata: Metadata = { title: 'News & insights', alternates: { canonical: '/news' } };

export default function Page() {
  return <NewsPage />;
}
