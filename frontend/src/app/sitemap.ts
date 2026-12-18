import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteUrl';
import { getSite } from '@/lib/site';

const PAGES: [string, number][] = [['/', 1], ['/products', 0.9], ['/custom-orders', 0.9], ['/manufacturing', 0.8], ['/training', 0.9], ['/about', 0.7], ['/impact', 0.6], ['/news', 0.6], ['/contact', 0.7]];

/** sitemap.xml: the public pages (English and Amharic) and every published product. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const site = await getSite('en');
  return [
    ...PAGES.map(([path, priority]) => ({
      url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: 'weekly' as const, priority,
      alternates: { languages: { en: `${SITE_URL}${path}`, am: `${SITE_URL}${path}?lang=am` } },
    })),
    ...site.products.filter((p) => p.slug && p.division !== 'SPICE').map((p) => ({ url: `${SITE_URL}/products/${p.slug}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
