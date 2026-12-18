'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { BRAND, brandLine } from '@/lib/brand';

/** Background photos, shown one after another with a slow crossfade and a gentle zoom. */
const SLIDES = [
  { src: '/images/damarios-garment-production-center03.jpg', en: 'Garment production', am: 'የአልባሳት ምርት' },
  { src: '/images/dept-fashion.jpg', en: 'Skill training', am: 'የክህሎት ስልጠና' },
  { src: '/images/damarios-garment-production-center02.jpg', en: 'Made in Ethiopia', am: 'በኢትዮጵያ የተሠራ' },
  { src: '/images/damarios-garment-production-center01.jpg', en: 'Modern technology', am: 'ዘመናዊ ቴክኖሎጂ' },
];
const SLIDE_MS = 7000;

/** Splits the headline into words that rise in one after another (pure CSS). Words in *stars* show in light-blue italics. */
function RiseText({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-2 align-top">
          <span className={'inline-block animate-rise ' + (w.includes('*') ? 'italic text-gold' : '')} style={{ animationDelay: `calc(${0.35 + i * 0.08}s + var(--intro))` }}>
            {w.replace(/\*/g, '')}&nbsp;
          </span>
        </span>
      ))}
    </>
  );
}

/** Entrance animation, started after the opening curtain on a first visit (--intro, see globals.css). */
const fade = (delay: number) => ({ className: 'animate-fadeup', style: { animationDelay: `calc(${delay}s + var(--intro))` } });

export default function Hero() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const hero = useBlock('hero');
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  // As the visitor scrolls past, the photos push in and the text drifts up and fades: a slow camera move.
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] });
  const bgScale = useTransform(scrollYProgress, [0, 1], [1, 1.18]);
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '-28%']);
  const textOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  useEffect(() => {
    const id = window.setInterval(() => setActive((i) => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => window.clearInterval(id);
  }, []);

  const pillars = am ? BRAND.pillarsAm : BRAND.pillars;
  const links = ['/manufacturing', '/training', '/training#placement'];

  return (
    <section ref={section} aria-label={tx('Welcome', 'እንኳን ደህና መጡ')} className="dark relative isolate flex min-h-[calc(100svh-86px)] flex-col overflow-hidden bg-ink-deep text-white">
      {/* Slideshow */}
      <motion.div aria-hidden="true" className="absolute inset-0 -z-10" style={reduce ? undefined : { scale: bgScale }}>
        {SLIDES.map((s, i) => (
          <div key={s.src} className="absolute inset-0 transition-opacity ease-in-out" style={{ opacity: i === active ? 1 : 0, transitionDuration: '2200ms' }}>
            <Image
              // A new key each time the slide comes back restarts its slow zoom.
              key={i === active ? `on-${s.src}` : s.src}
              src={s.src} alt="" fill sizes="100vw" priority={i === 0} loading={i === 0 ? undefined : 'eager'}
              className={'object-cover ' + (reduce ? '' : 'animate-kenburns')}
            />
          </div>
        ))}
        {/* Navy tone: dark behind the text, lighter toward the right so the photos breathe. */}
        <div className="absolute inset-0 bg-ink/45 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-deep/95 via-ink/70 to-ink/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-deep via-transparent to-ink-deep/40" />
      </motion.div>

      <motion.div className="wrap relative flex flex-1 flex-col justify-center py-16 md:py-24" style={reduce ? undefined : { y: textY, opacity: textOpacity }}>
        <div className="max-w-[760px]">
          <p className={'flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[.3em] text-gold md:text-xs ' + fade(0.05).className} style={fade(0.05).style}>
            <span className="h-px w-10 bg-gold" />
            {tx('Coming soon · Wolaita Sodo', 'በቅርቡ · ወላይታ ሶዶ')}
          </p>

          <h1 className={'mt-6 ' + fade(0.15).className} style={fade(0.15).style}>
            {am ? (
              <span className="block font-ethiopic text-[30px] font-medium leading-tight md:text-[42px]">{BRAND.nameAm}</span>
            ) : (
              <span className="block font-serif text-[26px] font-semibold leading-none tracking-[.12em] sm:text-[32px] md:text-[38px]">{BRAND.nameCaps}</span>
            )}
            <span className="mt-3 block text-[10.5px] font-medium uppercase tracking-[.24em] text-white/70 md:text-xs">{brandLine(am)}</span>
          </h1>

          <p className={'mt-8 font-serif font-medium tracking-tight ' + (am ? 'text-[34px] leading-[1.18] sm:text-[46px] lg:text-[56px]' : 'text-[44px] leading-[1] sm:text-[62px] lg:text-[78px]')}>
            <RiseText key={lang} text={hero.headline} />
          </p>

          <p className={'mt-7 max-w-[560px] text-[17px] leading-relaxed text-white/80 md:text-lg ' + fade(0.9).className} style={fade(0.9).style}>{hero.body}</p>

          <div className={'mt-10 flex flex-wrap gap-3 ' + fade(1.05).className} style={fade(1.05).style}>
            <Link href="/products" className="btn btn-gold">{tx('Explore products', 'ምርቶችን ይመልከቱ')}</Link>
            <Link href="/custom-orders" className="btn btn-ghost">{tx('Request a quote', 'ዋጋ ይጠይቁ')}</Link>
            <Link href="/training#apply" className="btn btn-ghost border-transparent">{tx('Apply for training', 'ለስልጠና ያመልክቱ')} <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </motion.div>

      {/* The three pillars, and which photo is showing. */}
      <div className={'wrap relative pb-8 md:pb-10 ' + fade(1.2).className} style={fade(1.2).style}>
        <div className="flex flex-wrap items-end justify-between gap-6 border-t border-white/15 pt-5">
          <nav aria-label={tx('What we do', 'የምንሠራው')} className="flex flex-wrap gap-x-8 gap-y-2">
            {pillars.map((p, i) => (
              <a key={p} href={links[i]} className="group flex items-baseline gap-2 text-sm text-white/75 transition-colors hover:text-white">
                <span className="font-serif text-gold">0{i + 1}</span>
                <span className="border-b border-transparent group-hover:border-gold">{p}</span>
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-4" aria-hidden="true">
            <span className="hidden text-xs uppercase tracking-[.2em] text-white/60 sm:block">{am ? SLIDES[active].am : SLIDES[active].en}</span>
            <div className="flex gap-1.5">
              {SLIDES.map((s, i) => (
                <span key={s.src} className="relative h-[2px] w-8 overflow-hidden bg-white/20 md:w-10">
                  {i === active && <span key={`bar-${active}`} className="absolute inset-0 origin-left bg-gold" style={{ animation: reduce ? undefined : `draw ${SLIDE_MS}ms linear both` }} />}
                  {i < active && <span className="absolute inset-0 bg-white/50" />}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
