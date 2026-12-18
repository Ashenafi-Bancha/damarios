import type { Metadata } from 'next';
import { CustomOrderPage } from '@/components/public/pages/Orders';

export const metadata: Metadata = { title: 'Custom & bulk orders', description: 'Request a quotation for uniforms, branded garments and bulk orders.', alternates: { canonical: '/custom-orders' } };

export default function Page() {
  return <CustomOrderPage />;
}
