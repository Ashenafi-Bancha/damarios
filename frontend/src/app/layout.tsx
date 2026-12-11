import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Inter, Noto_Sans_Ethiopic, Noto_Serif_Ethiopic, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';
import { INDEXABLE, SITE_URL } from '@/lib/siteUrl';
import { BRAND } from '@/lib/brand';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600'], style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const display = Space_Grotesk({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-display', display: 'swap' });
const ethiopic = Noto_Serif_Ethiopic({ subsets: ['ethiopic'], weight: ['500'], variable: '--font-ethiopic', display: 'swap' });
// Amharic letters in body text and buttons (Inter and the display font have no Ethiopic letters).
const ethiopicSans = Noto_Sans_Ethiopic({ subsets: ['ethiopic'], weight: ['400', '600'], variable: '--font-ethiopic-sans', display: 'swap', preload: false });

const ON_VERCEL = Boolean(process.env.VERCEL);

const DESCRIPTION = 'Damario’s Apparel Hub, a garment industry opening in Wolaita Sodo, Ethiopia: ethical garment production from Ethiopian handwoven fabric for local and international markets, skill training in fashion design, culinary arts and beautification, and global job placement for skilled graduates.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND.name} · Garment Production, Skill Training, Global Placement`, template: `%s · ${BRAND.short}` },
  description: DESCRIPTION,
  applicationName: BRAND.name,
  keywords: ['Damario’s Apparel Hub', 'Damarios', 'apparel Ethiopia', 'garment manufacturing Ethiopia', 'ethical garment production', 'skill training Ethiopia', 'job placement Ethiopia', 'workforce development', 'Made in Ethiopia', 'workwear Ethiopia', 'uniforms Ethiopia', 'custom garments', 'medical clothing', 'hotel uniforms', 'Wolaita garment industry', 'Ethiopian cotton', 'invest in Ethiopia', 'garment suppliers Ethiopia', 'Wolaita Sodo', 'Ethiopian garments', 'Ethiopian handweaving', 'Wolaita dinguza', 'Ethiopian spices', 'berbere', 'fashion design training Ethiopia', 'culinary training', 'beauty training'],
  alternates: { canonical: '/', languages: { en: '/', am: '/?lang=am' } },
  openGraph: {
    title: BRAND.name,
    description: 'Garment production · Skill training · Global placement. Heritage we weave, skills we pass on, from Wolaita Sodo, Ethiopia.',
    type: 'website',
    url: '/',
    siteName: BRAND.name,
    locale: 'en_US',
    alternateLocale: ['am_ET'],
    images: [{ url: '/images/shimena-loom.jpg', width: 506, height: 590, alt: 'Ethiopian handwoven fabric on a loom' }],
  },
  twitter: { card: 'summary_large_image', title: BRAND.name, description: DESCRIPTION, images: ['/images/shimena-loom.jpg'] },
  // Previews (Vercel demo, temporary addresses, local builds) stay out of search results.
  robots: INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#0B1F3F', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${display.variable} ${ethiopic.variable} ${ethiopicSans.variable}`}>
      <body>
        {children}
        {/* Vercel visitor counts and real-visitor speed: only for the preview hosted on Vercel. */}
        {ON_VERCEL && <Analytics />}
        {ON_VERCEL && <SpeedInsights />}
      </body>
    </html>
  );
}
