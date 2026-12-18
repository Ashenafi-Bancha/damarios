import PublicShell from '@/components/public/PublicShell';
import { getSite } from '@/lib/site';

export const revalidate = 60;

/** The public website: every page shares the header, footer, language and cart. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite('en');
  return <PublicShell initial={site}>{children}</PublicShell>;
}
