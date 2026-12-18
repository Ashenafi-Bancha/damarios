'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useScroll, useSpring } from 'framer-motion';
import SmoothScroll, { useSmoothScroll } from './SmoothScroll';
import { SiteContext } from './SiteContext';
import Header from './Header';
import { Footer, telUrl, tgUrl } from './Contact';
import { Grain, Intro } from './Cinema';
import { TelegramIcon, WhatsAppIcon } from './Icons';
import { CartProvider } from '@/lib/cart';
import { whatsappUrl } from '@/lib/forms';
import { labels } from '@/lib/i18n';
import { normalizeSite } from '@/lib/site';
import { api } from '@/lib/api';
import type { Lang, SiteData, TrainingDept } from '@/lib/types';

type Product = 'Garments' | 'Spices' | 'Both';

/** Where an in-page link goes when its section is on another page. */
export const SECTION_PAGE: Record<string, string> = {
  '#top': '/', '#about': '/about', '#vision': '/about', '#why': '/about', '#partners': '/impact',
  '#production': '/manufacturing', '#workwear': '/manufacturing', '#collection': '/products', '#enquiry': '/custom-orders',
  '#training': '/training', '#apply': '/training', '#placement': '/training', '#hire': '/training',
  '#impact': '/impact', '#gallery': '/impact', '#news': '/news', '#careers': '/news', '#contact': '/contact',
};

function Shell({ initial, children }: { initial: SiteData; children: React.ReactNode }) {
  const [site, setSite] = useState(initial);
  const [lang, setLangState] = useState<Lang>('en');
  const [dept, setDept] = useState<TrainingDept>('FASHION');
  const [courseId, setCourseId] = useState('');
  const [enquiryProduct, setEnquiryProduct] = useState<Product>('Garments');
  const { scrollTo } = useSmoothScroll();
  const router = useRouter();
  const pathname = usePathname();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  useEffect(() => {
    let saved: string | null = new URLSearchParams(window.location.search).get('lang');
    if (saved !== 'am' && saved !== 'en') { try { saved = localStorage.getItem('dm-lang'); } catch { saved = null; } }
    if (saved === 'am') setLangState('am');
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'am' ? 'am' : 'en';
    if (lang === 'en') { setSite(initial); return; }
    let live = true;
    api<Partial<SiteData>>(`/public/site?lang=${lang}`)
      .then((d) => { if (live) setSite(normalizeSite({ ...d, content: { ...initial.content, ...(d.content ?? {}) } })); })
      .catch(() => { /* keep the English content */ });
    return () => { live = false; };
  }, [lang, initial]);

  // A link to a section on another page (#apply from the home page, say) opens that page at the section.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const hash = a.getAttribute('href')!;
      if (hash.length < 2 || document.querySelector(hash)) return;
      const page = SECTION_PAGE[hash];
      if (!page) return;
      e.preventDefault();
      router.push(page === '/' ? '/' : `${page}${hash}`);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);

  // Opening a page at a section (/training#apply): wait for it to render, then glide to it.
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.length < 2) { window.scrollTo(0, 0); return; }
    const t = setTimeout(() => { if (document.querySelector(hash)) scrollTo(hash); }, 350);
    return () => clearTimeout(t);
  }, [pathname, scrollTo]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem('dm-lang', l); } catch { /* ignore */ }
  }, []);

  const go = useCallback((hash: string) => {
    if (document.querySelector(hash)) scrollTo(hash);
    else router.push(`${SECTION_PAGE[hash] ?? '/'}${hash}`);
  }, [router, scrollTo]);
  const changeDept = useCallback((d: TrainingDept) => { setDept(d); setCourseId(''); }, []);
  const startApply = useCallback((d: TrainingDept, id?: string) => { setDept(d); setCourseId(id ?? ''); go('#apply'); }, [go]);
  const startEnquiry = useCallback((p: Product) => { setEnquiryProduct(p); go('#enquiry'); }, [go]);

  const t = labels(lang);
  const tx = useCallback((en: string, am: string) => (lang === 'am' ? am : en), [lang]);
  const ctx = useMemo(() => ({
    site, lang, setLang, t, tx, dept, setDept: changeDept, startApply, courseId, setCourseId, startEnquiry, enquiryProduct, setEnquiryProduct,
  }), [site, lang, setLang, t, tx, dept, changeDept, startApply, courseId, startEnquiry, enquiryProduct]);

  return (
    <SiteContext.Provider value={ctx}>
      {pathname === '/' && <Intro />}
      <Grain />
      <motion.div aria-hidden="true" className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gold" style={{ scaleX: progress }} />
      <div id="top">
        <Header />
        <main>{children}</main>
        <Footer />
      </div>
      {whatsappUrl(site.contact?.whatsapp) && (
        <a href={whatsappUrl(site.contact?.whatsapp)!} target="_blank" rel="noopener noreferrer" aria-label={tx('Chat with Damario’s on WhatsApp', 'ዳማሪዮስን በዋትስአፕ ያነጋግሩ')}
          className="fixed bottom-[96px] right-6 z-40 hidden h-[60px] w-[60px] items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_rgba(0,0,0,.25)] transition-transform hover:scale-110 md:flex">
          <WhatsAppIcon className="h-7 w-7" />
        </a>
      )}
      <a href={tgUrl(site.contact?.telegram)} target="_blank" rel="noopener noreferrer" aria-label={tx('Chat with Damario’s on Telegram', 'ዳማሪዮስን በቴሌግራም ያነጋግሩ')}
        className="fixed bottom-6 right-6 z-40 hidden h-[60px] w-[60px] items-center justify-center rounded-full bg-gold text-ink shadow-[0_10px_30px_rgba(0,0,0,.25)] transition-transform hover:scale-110 md:flex">
        <TelegramIcon className="h-6 w-6" />
      </a>
      <nav aria-label={tx('Quick actions', 'ፈጣን አገናኞች')} className="fixed inset-x-3 bottom-3.5 z-40 grid grid-cols-3 gap-1.5 rounded-full bg-ink p-1.5 shadow-[0_12px_30px_rgba(0,0,0,.3)] md:hidden">
        <a href={telUrl(site.contact?.phone)} className="flex min-h-[48px] items-center justify-center rounded-full text-[13px] font-semibold text-white">{t.call}</a>
        <a href="/custom-orders" className="flex min-h-[48px] items-center justify-center rounded-full text-[13px] font-semibold text-white">{tx('Quote', 'ዋጋ')}</a>
        <a href="/training#apply" className="flex min-h-[48px] items-center justify-center rounded-full bg-gold text-[13px] font-semibold text-ink">{t.applyShort}</a>
      </nav>
      {site.offline && process.env.NODE_ENV === 'development' && (
        <p className="fixed bottom-20 left-3 z-40 rounded-full bg-[#FFF4DC] px-3 py-1.5 text-xs font-semibold text-[#6B4A00] shadow md:bottom-6 md:left-6">
          Sample content: the API is not connected
        </p>
      )}
    </SiteContext.Provider>
  );
}

/** The frame every public page shares: language, cart, header, footer and quick actions stay as the visitor moves between pages. */
export default function PublicShell({ initial, children }: { initial: SiteData; children: React.ReactNode }) {
  return (
    <SmoothScroll>
      <CartProvider>
        <Shell initial={initial}>{children}</Shell>
      </CartProvider>
    </SmoothScroll>
  );
}

/** A page's opening band, under the header. */
export function PageHero({ eyebrow, title, body, image, children }: { eyebrow: string; title: string; body?: string; image?: string; children?: React.ReactNode }) {
  return (
    <section className="dark relative overflow-hidden bg-ink text-white">
      {image && (
        <div aria-hidden="true" className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className="h-full w-full object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-deep via-ink/85 to-ink/40" />
        </div>
      )}
      <div className="wrap relative py-16 md:py-24">
        <p className="eyebrow text-gold">{eyebrow}</p>
        <h1 className="h2 max-w-[860px] text-white">{title}</h1>
        {body && <p className="lead mt-5 text-muted-mist">{body}</p>}
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
