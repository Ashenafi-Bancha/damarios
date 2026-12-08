import Image from 'next/image';
import clsx from 'clsx';
import { BRAND, brandLine } from '@/lib/brand';

/**
 * The logo: the owner's current DaMarios logo (the "d" mark with the DAMARIOS wordmark), with "APPAREL HUB"
 * and the brand line set beneath the wordmark. Used across the website and admin, so the logo is changed here alone.
 *
 * tone: 'dark' for use on navy, 'light' for use on white.
 * size: sm (menus), md (footer, 404), lg (login brand panel, centered).
 */

/** Where the DAMARIOS wordmark starts inside the logo image (its left edge as a share of the image width). */
const WORDMARK_START = '26.5%';

export default function BrandLogo({ tone = 'light', size = 'md', line = true, short = false, am = false, className }: {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  /** Show the brand line (Garment Production · Skill Training · Global Placement) under "APPAREL HUB". */
  line?: boolean;
  /** Only "APPAREL HUB" under the logo, for tight spaces such as the menu bar. */
  short?: boolean;
  am?: boolean;
  className?: string;
}) {
  const dark = tone === 'dark';
  const center = size === 'lg';
  const height = { sm: 'h-8 sm:h-9', md: 'h-11', lg: 'h-16 xl:h-20' }[size];
  const hub = { sm: 'text-[8.5px] sm:text-[9.5px] tracking-[.3em]', md: 'text-[11px] tracking-[.36em]', lg: 'text-[14px] tracking-[.4em]' }[size];
  return (
    <span className={clsx('inline-flex flex-col', center && 'items-center text-center', className)}>
      <Image src={dark ? '/brand/logo-compact-white.png' : '/brand/logo-compact.png'} alt={BRAND.name} width={1200} height={301}
        className={clsx('w-auto', height)} priority={size !== 'md'} />
      <span className={clsx('flex flex-col', !center && 'w-full')} style={center ? undefined : { paddingLeft: WORDMARK_START }}>
        <span className={clsx('mt-1 whitespace-nowrap font-semibold uppercase leading-none', hub, dark ? 'text-white' : 'text-teal')}>
          {am ? 'አፓረል ሀብ' : 'Apparel Hub'}
        </span>
        {!short && line && (
          <span className={clsx('mt-2 font-semibold uppercase leading-snug', size === 'lg' ? 'text-[11px] tracking-[.22em]' : 'text-[9px] tracking-[.16em]', dark ? 'text-gold' : 'text-muted')}>
            {brandLine(am)}
          </span>
        )}
      </span>
    </span>
  );
}
