'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { BRAND, brandLine } from '@/lib/brand';

const Hero3D = dynamic(() => import('./Hero3D'), { ssr: false });

/** Splits the headline into words that rise in one after another (pure CSS, so it works before JavaScript loads). Words in *stars* show in gold italics. */
function RiseText({ text }: { text: string }) {
  const words = text.split(' ');
  return (
    <>
      {words.map((w, i) => {
        const gold = w.includes('*');
        return (
          <span key={i} className="inline-block overflow-hidden pb-2 align-top">
            <span className={'inline-block animate-rise ' + (gold ? 'italic text-gold' : '')} style={{ animationDelay: `${0.15 + i * 0.07}s` }}>
              {w.replace(/\*/g, '')}&nbsp;
            </span>
          </span>
        );
      })}
    </>
  );
}

const fade = (delay: number) => ({ className: 'animate-fadeup', style: { animationDelay: `${delay}s` } });

export default function Hero() {
  const { t, tx, lang } = useSite();
  const am = lang === 'am';
  const hero = useBlock('hero');
  const reduce = useReducedMotion();
  // The 3D scene loads only on larger screens without data saver, to keep phones fast on mobile data.
  const [use3D, setUse3D] = useState(false);
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    setUse3D(window.innerWidth >= 768 && !conn?.saveData);
  }, []);

  return (
    <section aria-label={tx('Welcome', 'እንኳን ደህና መጡ')} className="dark relative overflow-hidden bg-ink text-white">
      {/* A garment production floor behind everything, toned navy so the text stays easy to read. */}
      <Image src="/images/damarios-garment-production-center03.jpg" alt="" fill priority sizes="100vw" className="object-cover object-center opacity-90" />
      <div className="pointer-events-none absolute inset-0 bg-[#062B57]/35 mix-blend-multiply" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full bg-[radial-gradient(ellipse_at_85%_30%,rgba(96,165,250,.35),transparent_55%)] opacity-90 lg:w-[55%]">
        {!reduce && use3D && <Hero3D />}
      </div>
      {/* Dark on the text side (left on wide screens, everywhere on phones), the photo clear on the right. */}
      <div className="pointer-events-none absolute inset-0 bg-ink/75 md:bg-transparent md:bg-gradient-to-r md:from-ink md:from-25% md:via-ink/70 md:to-ink/5" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink from-5% via-transparent via-40% to-ink/30" />

      <div className="wrap relative pb-20 pt-16 md:pb-24 md:pt-20">
        <div className="mb-12 flex flex-wrap items-end gap-x-16 gap-y-8 md:mb-14">
          <div className="flex min-w-0 flex-[1.3_1_520px] flex-col gap-6">
            {/* The organization's name as the page heading (text only), with a light-blue line drawing in beside it. */}
            <h1 className={'m-0 flex items-center gap-5 ' + fade(0.05).className} style={fade(0.05).style}>
              <span className="flex min-w-0 flex-col">
                {am ? (
                  <>
                    <span className="font-ethiopic text-[30px] font-medium leading-none text-white md:text-[44px]">{BRAND.nameAm}</span>
                    <span className="mt-2.5 text-[13px] font-semibold leading-snug tracking-[.04em] text-gold md:text-[16px]">{brandLine(true)}</span>
                  </>
                ) : (
                  <>
                    <span className="font-serif text-[30px] font-semibold leading-none tracking-[.06em] text-white sm:text-[38px] md:text-[48px]">{BRAND.nameCaps}</span>
                    <span className="mt-2.5 text-[10.5px] font-semibold uppercase leading-snug tracking-[.2em] text-gold md:text-[12.5px] md:tracking-[.28em]">{brandLine()}</span>
                  </>
                )}
              </span>
              <span aria-hidden="true" className="hidden h-px min-w-[40px] flex-1 origin-left animate-draw bg-gradient-to-r from-gold to-transparent sm:block" style={{ animationDelay: '.5s' }} />
            </h1>
            <p className={'m-0 font-serif font-medium tracking-tight ' + (am ? 'text-[40px] leading-[1.15] sm:text-[56px] lg:text-[68px]' : 'text-[50px] leading-[.97] sm:text-[70px] lg:text-[88px]')}>
              <RiseText key={lang} text={hero.headline} />
            </p>
          </div>
          <div className={'flex min-w-0 flex-[1_1_380px] flex-col gap-6 ' + fade(0.55).className} style={fade(0.55).style}>
            <a href="#impact" className="group flex max-w-[540px] items-center gap-4 rounded-xl border border-white/15 bg-white/[.06] p-3 pr-5 backdrop-blur-sm transition-colors hover:border-gold/60 md:gap-6 md:p-3.5 md:pr-7">
              <span className="relative block h-[150px] w-[128px] flex-none overflow-hidden rounded-lg md:h-[220px] md:w-[188px]">
                <Image src="/images/shimena-loom.jpg" alt={tx('Handwoven fabric on a loom', 'በሽመና መሣሪያ ላይ ያለ የእጅ ሽመና ጨርቅ')} fill sizes="(min-width: 768px) 188px, 128px" priority className="object-cover transition-transform duration-700 group-hover:scale-110" />
              </span>
              <span className="flex min-w-0 flex-col gap-2 md:gap-2.5">
                <span className="w-fit rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-ink md:text-xs">{tx('COMING SOON', 'በቅርቡ')}</span>
                <span className="font-serif text-2xl leading-tight text-white md:text-[32px]">{tx('Garment industry opening in Wolaita Sodo', 'የአልባሳት ኢንዱስትሪ በወላይታ ሶዶ')}</span>
                <span className="hidden text-sm leading-relaxed text-muted-mist sm:block">{tx('Wolaita’s weaving heritage and educated youth, with modern technology.', 'የወላይታ የሽመና ቅርስና የተማረ ወጣት ከዘመናዊ ቴክኖሎጂ ጋር።')}</span>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold">{tx('Why it matters', 'ለምን አስፈላጊ ነው')} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span>
              </span>
            </a>
            <p className="lead text-muted-mist">{hero.body}</p>
            <div className="flex flex-wrap gap-3">
              <a href="#production" className="btn btn-gold">{t.ourProduction}</a>
              <a href="#training" className="btn btn-ghost">{t.training}</a>
              <a href="#placement" className="btn btn-ghost">{tx('Global placement', 'ዓለም አቀፍ የሥራ ምደባ')}</a>
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <a href="#production" className={'group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[10px] p-7 text-white transition-transform duration-300 hover:-translate-y-1 md:min-h-[340px] md:p-8 ' + fade(0.75).className} style={fade(0.75).style}>
            <Image src="/images/damarios-garment-production-center02.jpg" alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/10" />
            <span className="relative text-xs font-semibold tracking-widest2 text-gold">01 · {am ? t.production : t.production.toUpperCase()}</span>
            <span className="relative mb-3 mt-2.5 font-serif text-[38px] leading-none md:text-[42px]">{tx('Garment production', 'የአልባሳት ምርት')}</span>
            <span className="relative max-w-[440px] leading-relaxed text-muted-mist">{tx('Ethically made in Wolaita Sodo for local and international markets.', 'በወላይታ ሶዶ በሥነ ምግባር ለአገር ውስጥ እና ለዓለም አቀፍ ገበያ የሚመረቱ።')}</span>
            <span className="relative mt-5 inline-flex items-center gap-2.5 font-semibold">{t.ourProduction} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
          </a>
          <a href="#training" className={'group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[10px] p-7 text-white transition-transform duration-300 hover:-translate-y-1 md:min-h-[340px] md:p-8 ' + fade(0.85).className} style={fade(0.85).style}>
            <Image src="/images/hero-training.jpg" alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-[#003F87] via-teal/70 to-teal/20" />
            <span className="relative text-xs font-semibold tracking-widest2 text-gold">02 · {am ? t.training : t.training.toUpperCase()}</span>
            <span className="relative mb-3 mt-2.5 font-serif text-[38px] leading-none md:text-[42px]">{tx('Skill training', 'የክህሎት ስልጠና')}</span>
            <span className="relative max-w-[440px] leading-relaxed text-[#D6E4F5]">{tx('Fashion design · Culinary arts · Beautification (makeup & hairdressing)', 'ፋሽን ዲዛይን · የምግብ ዝግጅት · የውበት ሙያ (ሜካፕ እና የፀጉር ሥራ)')}</span>
            <span className="relative mt-5 inline-flex items-center gap-2.5 font-semibold">{t.seeCourses} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
          </a>
          <a href="#placement" className={'group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[10px] p-7 text-white transition-transform duration-300 hover:-translate-y-1 md:min-h-[340px] md:p-8 ' + fade(0.95).className} style={fade(0.95).style}>
            <Image src="/images/news-graduation.jpg" alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-ink-deep via-ink/70 to-ink/15" />
            <span className="relative text-xs font-semibold tracking-widest2 text-gold">03 · {tx('GLOBAL PLACEMENT', 'ዓለም አቀፍ የሥራ ምደባ')}</span>
            <span className="relative mb-3 mt-2.5 font-serif text-[38px] leading-none md:text-[42px]">{tx('From skills to careers', 'ከክህሎት ወደ ሥራ')}</span>
            <span className="relative max-w-[440px] leading-relaxed text-muted-mist">{tx('We connect skilled graduates with employers in Ethiopia and abroad.', 'የሠለጠኑ ምሩቃንን በኢትዮጵያ እና በውጭ አገር ካሉ ቀጣሪዎች ጋር እናገናኛለን።')}</span>
            <span className="relative mt-5 inline-flex items-center gap-2.5 font-semibold">{tx('How placement works', 'የሥራ ምደባ እንዴት ይሠራል')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
          </a>
        </div>
      </div>
    </section>
  );
}
