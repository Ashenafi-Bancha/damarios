import type { Metadata } from 'next';
import { ProductPage } from '@/components/public/pages/Shop';
import { getSite } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const site = await getSite('en');
  const p = site.products.find((x) => x.slug === slug || x.id === slug);
  if (!p) return { title: 'Product' };
  return { title: p.name, description: p.description.slice(0, 160), alternates: { canonical: `/products/${p.slug || p.id}` }, openGraph: p.imageUrl ? { images: [p.imageUrl] } : undefined };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProductPage slug={decodeURIComponent(slug)} />;
}
