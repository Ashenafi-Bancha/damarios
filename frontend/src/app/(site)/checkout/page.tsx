import type { Metadata } from 'next';
import { CheckoutPage } from '@/components/public/pages/Orders';

export const metadata: Metadata = { title: 'Checkout', alternates: { canonical: '/checkout' }, robots: { index: false } };

export default function Page() {
  return <CheckoutPage />;
}
