import Image from 'next/image';
import clsx from 'clsx';
import { BRAND, brandLine } from '@/lib/brand';

/**
 * The logo: the brand mark beside the name, set in serif capitals, with the brand line below.
 * Used across the website and admin, so the final logo from the brand kit can be swapped in here alone.
 *
 * tone: 'dark' for white text on navy, 'light' for navy text on white.
 * size: sm (menus), md (footer, login), lg (login brand panel).
 */
export default function BrandLogo({ tone = 'light', size = 'md', line = true, short = false, am = false, className }: {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  /** Show the brand line (Garment Production · Skill Training · Global Placement). */
  line?: boolean;
  /** "DAMARIO’S" over a small "APPAREL HUB", for tight spaces. */
  short?: boolean;
  am?: boolean;
  className?: string;
}) {
  const dark = tone === 'dark';
  const mark = { sm: 'h-9 w-auto sm:h-10', md: 'h-12 w-auto', lg: 'h-24 w-auto' }[size];
  const nameSize = { sm: 'text-[17px] sm:text-[19px]', md: 'text-[22px]', lg: 'text-[34px]' }[size];
  return (
    <span className={clsx('flex items-center gap-3', size === 'lg' && 'flex-col gap-5 text-center', className)}>
      <Image src={dark ? '/brand/logo-mark-white.png' : '/brand/logo-mark.png'} alt="" width={400} height={417} className={clsx('flex-none', mark)} priority={size === 'sm'} />
      <span className={clsx('flex min-w-0 flex-col', size === 'lg' && 'items-center')}>
        {short ? (
          <>
            <span className={clsx('font-serif font-semibold leading-none tracking-[.06em]', nameSize, dark ? 'text-white' : 'text-ink')}>{am ? BRAND.shortAm : BRAND.shortCaps}</span>
            <span className={clsx('mt-1 text-[9.5px] font-semibold uppercase leading-none tracking-[.32em] sm:text-[10px]', dark ? 'text-gold' : 'text-teal')}>{am ? 'አፓረል ሀብ' : 'Apparel Hub'}</span>
          </>
        ) : (
          <>
            <span className={clsx('font-serif font-semibold leading-tight tracking-[.05em]', nameSize, dark ? 'text-white' : 'text-ink')}>{am ? BRAND.nameAm : BRAND.nameCaps}</span>
            {line && (
              <span className={clsx('mt-1.5 text-[9.5px] font-semibold uppercase leading-snug tracking-[.18em]', size === 'lg' && 'text-[11px] tracking-[.24em]', dark ? 'text-gold' : 'text-teal')}>
                {brandLine(am)}
              </span>
            )}
          </>
        )}
      </span>
      <span className="sr-only">{BRAND.name}</span>
    </span>
  );
}
