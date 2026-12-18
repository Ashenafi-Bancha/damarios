import type { Metadata } from 'next';
import { ProductsPage } from '@/components/public/pages/Shop';

export const metadata: Metadata = { title: 'Products', description: 'Shop ready-made garments made in Ethiopia, or request a quotation for uniforms and bulk orders.', alternates: { canonical: '/products' } };

export default function Page() {
  return <ProductsPage />;
}
