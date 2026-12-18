import type { Metadata } from 'next';
import { CartPage } from '@/components/public/pages/Shop';

export const metadata: Metadata = { title: 'Cart', alternates: { canonical: '/cart' }, robots: { index: false } };

export default function Page() {
  return <CartPage />;
}
