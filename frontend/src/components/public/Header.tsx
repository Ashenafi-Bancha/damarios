'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import BrandLogo from '@/components/BrandLogo';
import clsx from 'clsx';
import { Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { useSite } from './SiteContext';
import { useCart } from '@/lib/cart';
import type { Lang } from '@/lib/types';

const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: 'en', short: 'EN', name: 'English' },
  { id: 'am', short: 'አማ', name: 'አማርኛ' },
];

/** English / Amharic switch. */
function LangSwitch({ dark = false, className = '' }: { dark?: boolean; className?: string }) {
  const { lang, setLang, tx } = useSite();
  return (
    <div role="group" aria-label={tx('Language', 'ቋንቋ')}
      className={clsx('flex flex-none rounded-full border p-[3px]', dark ? 'border-white/30' : 'border-ivory-line bg-white', className)}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" onClick={() => setLang(l.id)} aria-pressed={lang === l.id} aria-label={l.name} lang={l.id}
          className={clsx('min-h-[36px] min-w-[42px] rounded-full px-2.5 text-[13px] font-semibold transition-colors',
            lang === l.id ? (dark ? 'bg-gold text-ink' : 'bg-ink text-white') : (dark ? 'text-white hover:text-gold' : 'text-ink hover:text-teal'))}>
          {l.short}
        </button>
      ))}
    </div>
  );
}

export default function Header() {
  const { tx, lang } = useSite();
  const { count } = useCart();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);
  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { href: '/about', name: tx('About', 'ስለ እኛ') },
    { href: '/products', name: tx('Products', 'ምርቶች') },
    { href: '/manufacturing', name: tx('Manufacturing', 'ማምረት') },
    { href: '/custom-orders', name: tx('Custom & bulk', 'ልዩ እና ጅምላ') },
    { href: '/training', name: tx('Training', 'ስልጠና') },
    { href: '/impact', name: tx('Impact', 'ተጽዕኖ') },
    { href: '/news', name: tx('News', 'ዜና') },
    { href: '/contact', name: tx('Contact', 'ያግኙን') },
  ];
  const menuLinks = [{ href: '/', name: tx('Home', 'መነሻ') }, ...links, { href: '/track', name: tx('Track an order', 'ትዕዛዝ ይከታተሉ') }, { href: '/portal', name: tx('My account', 'የእኔ መለያ') }];
  const active = (href: string) => pathname === href || (href !== '/' && pathname.startsWith(href + '/'));

  return (
    <>
      <header className={clsx('sticky top-0 z-40 border-b transition-all duration-300', scrolled ? 'border-ivory-line bg-ivory/85 backdrop-blur-md' : 'border-ivory-line bg-ivory')}>
        <div className={clsx('wrap flex items-center justify-between gap-5 transition-all duration-300', scrolled ? 'min-h-[68px]' : 'min-h-[86px]')}>
          <Link href="/" aria-label={tx('Damario’s Apparel Hub home', 'ዳማሪዮስ አፓረል ሀብ መነሻ')} className="flex items-center text-ink">
            {/* The short logo (mark + DAMARIO'S / APPAREL HUB): the full name and brand line are in the hero just below. */}
            <BrandLogo size="sm" short am={lang === 'am'} className={clsx('transition-transform duration-300', scrolled && 'scale-95')} />
          </Link>
          <nav aria-label={tx('Main', 'ዋና ማውጫ')} className="hidden items-center gap-5 xl:flex 2xl:gap-6">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={active(l.href) ? 'page' : undefined} className={clsx('group relative py-3.5 text-[13.5px] font-medium tracking-wide', active(l.href) ? 'text-teal' : 'text-ink')}>
                {l.name}
                <span className={clsx('absolute inset-x-0 bottom-2 h-px origin-left bg-teal transition-transform duration-300 group-hover:scale-x-100', active(l.href) ? 'scale-x-100' : 'scale-x-0')} />
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LangSwitch className="hidden sm:flex" />
            <Link href="/portal" aria-label={tx('My account', 'የእኔ መለያ')} title={tx('My account', 'የእኔ መለያ')}
              className="hidden h-11 w-11 flex-none items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory-warm sm:flex">
              <UserRound className="h-5 w-5" strokeWidth={1.6} />
            </Link>
            <Link href="/cart" aria-label={tx(`Cart, ${count} items`, `ጋሪ፣ ${count} ዕቃዎች`)} title={tx('Cart', 'ጋሪ')}
              className="relative flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory-warm">
              <ShoppingBag className="h-5 w-5" strokeWidth={1.6} />
              {count > 0 && <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-teal px-1 text-[10px] font-bold text-white">{count > 99 ? '99+' : count}</span>}
            </Link>
            <Link href="/custom-orders" className="btn btn-ink hidden min-h-[46px] px-[22px] lg:inline-flex">{tx('Request a quote', 'ዋጋ ይጠይቁ')}</Link>
            <button type="button" onClick={() => setOpen(true)} aria-label={tx('Menu', 'ማውጫ')} aria-expanded={open}
              className="flex h-12 w-12 flex-none items-center justify-center rounded-full border border-ink text-ink transition-colors hover:bg-ink hover:text-white xl:hidden">
              <Menu className="h-5 w-5" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 flex flex-col bg-ink text-white" role="dialog" aria-modal="true" aria-label={tx('Menu', 'ማውጫ')}
            initial={{ clipPath: 'circle(0% at 95% 5%)' }} animate={{ clipPath: 'circle(150% at 95% 5%)' }} exit={{ clipPath: 'circle(0% at 95% 5%)' }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <div className="wrap flex min-h-[86px] items-center justify-between">
              <BrandLogo size="sm" short tone="dark" am={lang === 'am'} />
              <button type="button" onClick={() => setOpen(false)} aria-label={tx('Close menu', 'ማውጫውን ዝጋ')} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/40">
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>
            <nav aria-label={tx('Menu', 'ማውጫ')} className="wrap flex flex-1 flex-col justify-center gap-0.5 overflow-y-auto pb-6">
              {menuLinks.map((l, i) => (
                <motion.div key={l.href} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + i * 0.04 }}>
                  <Link href={l.href} onClick={() => setOpen(false)}
                    className={clsx('flex items-baseline justify-between border-b border-ink-line py-2 font-serif text-[26px] leading-tight hover:text-gold sm:text-[40px]', active(l.href) && 'text-gold')}>
                    <span>{l.name}</span><span className="font-sans text-xs text-muted-dark">{String(i + 1).padStart(2, '0')}</span>
                  </Link>
                </motion.div>
              ))}
            </nav>
            <div className="wrap flex flex-wrap items-center gap-3 pb-8">
              <LangSwitch dark className="w-fit" />
              <Link href="/custom-orders" onClick={() => setOpen(false)} className="btn btn-gold min-h-[44px] px-5">{tx('Request a quote', 'ዋጋ ይጠይቁ')}</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
