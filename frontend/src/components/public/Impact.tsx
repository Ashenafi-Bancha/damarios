'use client';

import { ArrowRight, Factory, Globe2, GraduationCap, Home, Landmark, Sprout } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';

/** Why Damario's matters for Wolaita's youth, farmers and economy (from the founder's vision for the garment industry). */
const POINTS = [
  {
    Icon: Home,
    en: ['Work with dignity at home', 'Wolaita’s educated, energetic young people can build their careers where they grew up, instead of leaving to look for work.'],
    am: ['በቀዬ በክብር መሥራት', 'የወላይታ የተማረና ንቁ ወጣት ሥራ ፍለጋ ከመሰደድ ይልቅ በትውልድ ቀዬው ሥራውን መገንባት ይችላል።'],
  },
  {
    Icon: Sprout,
    en: ['From cotton to clothing', 'Our garments start with cotton. Local farmers can supply it directly and share fairly in the value, linking the farm and the factory.'],
    am: ['ከጥጥ እስከ ልብስ', 'አልባሳታችን ከጥጥ ይጀምራሉ። የአካባቢው አርሶ አደሮች ምርታቸውን በቀጥታ በማቅረብ ፍትሐዊ ተጠቃሚ ይሆናሉ፤ እርሻና ኢንዱስትሪ ይተሳሰራሉ።'],
  },
  {
    Icon: GraduationCap,
    en: ['Skills that lead', 'Young people gain experience in industrial management, fashion design and quality control: the path to becoming tomorrow’s industry leaders and investors.'],
    am: ['የሚመራ ክህሎት', 'ወጣቶች በኢንዱስትሪ አመራር፣ በፋሽን ዲዛይንና በጥራት ቁጥጥር ልምድ በማግኘት የነገ የኢንዱስትሪ መሪዎችና ባለሀብቶች ለመሆን ይዘጋጃሉ።'],
  },
  {
    Icon: Factory,
    en: ['Made in Ethiopia', 'Clothing made here replaces imports and keeps the value, the jobs and the know-how inside the country.'],
    am: ['በኢትዮጵያ የተሠራ', 'እዚሁ የሚመረት ልብስ ከውጭ የሚገቡ ምርቶችን ይተካል፤ እሴቱ፣ ሥራውና ዕውቀቱ በአገር ውስጥ ይቀራሉ።'],
  },
  {
    Icon: Globe2,
    en: ['Wolaita’s heritage to the world', 'Traditional weaving meets modern design, carrying Wolaita’s identity and beauty to Ethiopian and international markets with pride.'],
    am: ['የወላይታ ቅርስ ለዓለም', 'ባህላዊ ሽመና ከዘመናዊ ዲዛይን ጋር ተዋሕዶ የወላይታን ማንነትና ውበት ለአገር ውስጥና ለዓለም አቀፍ ገበያ በኩራት ያደርሳል።'],
  },
  {
    Icon: Landmark,
    en: ['A door for investment', 'A successful garment industry in Wolaita Sodo shows what is possible, and opens the way for more businesses and investors to come.'],
    am: ['ለኢንቨስትመንት የተከፈተ በር', 'በወላይታ ሶዶ የሚሳካ የአልባሳት ኢንዱስትሪ ምን እንደሚቻል ያሳያል፤ ሌሎች ባለሀብቶችም ወደ አካባቢው እንዲመጡ መንገድ ይከፍታል።'],
  },
];

/** The value chain, farm to market. */
const CHAIN = {
  en: ['Cotton farmers', 'Weaving & fabric', 'Design', 'Garment production', 'Quality control', 'Ethiopia & the world'],
  am: ['የጥጥ አርሶ አደሮች', 'ሽመናና ጨርቅ', 'ዲዛይን', 'የአልባሳት ምርት', 'የጥራት ቁጥጥር', 'ኢትዮጵያ እና ዓለም'],
};

export function Impact() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const block = useBlock('impact');
  if (!block.visible) return null;

  return (
    <section id="impact" className="section">
      <div className="wrap">
        <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[640px]">
            <p className="eyebrow text-teal">{tx('Why it matters · Opening soon in Wolaita Sodo', 'ለምን አስፈላጊ ነው · በቅርቡ በወላይታ ሶዶ')}</p>
            <Headline text={block.headline || tx('Made in Wolaita. *Built for the future.*', 'በወላይታ የተመረተ፣ *ለነገ የተገነባ*።')} />
          </div>
          <p className="lead max-w-[520px] text-muted">{block.body}</p>
        </Reveal>

        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {POINTS.map(({ Icon, en, am: a }, i) => {
            const [title, text] = am ? a : en;
            return (
              <li key={en[0]}>
                <Reveal delay={(i % 3) * 0.06} className="h-full">
                  <div className="flex h-full flex-col gap-3 rounded-[10px] border border-ivory-line bg-white p-6 md:p-7">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-tint text-teal"><Icon className="h-[22px] w-[22px]" /></span>
                    <h3 className="font-serif text-[26px] leading-tight">{title}</h3>
                    <p className="leading-relaxed text-muted">{text}</p>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ul>

        {/* Farm to market */}
        <Reveal className="mt-12 rounded-xl bg-ink p-6 text-white md:p-9">
          <p className="text-xs font-semibold tracking-[.2em] text-gold">{tx('FROM COTTON TO CLOTHING', 'ከጥጥ እስከ ልብስ')}</p>
          <ol className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-3">
            {(am ? CHAIN.am : CHAIN.en).map((step, i, all) => (
              <li key={step} className="flex items-center gap-2">
                <span className="rounded-full border border-ink-line bg-white/[.06] px-4 py-2 text-sm font-medium md:text-[15px]">
                  <span className="mr-1.5 font-serif text-gold">{i + 1}</span>{step}
                </span>
                {i < all.length - 1 && <ArrowRight aria-hidden="true" className="h-4 w-4 flex-none text-gold/70" />}
              </li>
            ))}
          </ol>
          <blockquote className="mt-7 border-l-2 border-gold pl-5 font-serif text-[22px] italic leading-snug md:text-[26px]">
            {tx('“A young person with work is an engine of peace, stability and growth.”', '“ሥራ ያለው ወጣት የሰላም፣ የመረጋጋትና የልማት ሞተር ነው።”')}
          </blockquote>
        </Reveal>

        {/* Be part of it */}
        <Reveal className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-xl border border-ivory-line bg-ivory-warm p-6 md:p-9">
          <div className="max-w-[560px]">
            <h3 className="font-serif text-[30px] leading-tight md:text-[34px]">{tx('Be part of it', 'የዚህ ጉዞ አካል ይሁኑ')}</h3>
            <p className="mt-2 leading-relaxed text-muted">
              {tx('Great projects succeed when the community makes them its own. Stand with Damario’s, and help build Wolaita’s industrial future together.',
                'ትላልቅ ፕሮጀክቶች የሚሳኩት ማኅበረሰቡ በባለቤትነት ስሜት ሲደግፋቸው ነው። ከዳማሪዮስ ጎን በመቆም የወላይታን የኢንዱስትሪ የወደፊት ጉዞ በጋራ እንገንባ።')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a href="#apply" className="btn btn-ink">{tx('Train with us', 'ከእኛ ጋር ይሠልጥኑ')}</a>
            <a href="#placement" className="btn btn-line">{tx('Start a career', 'ሥራ ይጀምሩ')}</a>
            <a href="#hire" className="btn btn-line">{tx('Hire our graduates', 'ምሩቃኖቻችንን ይቅጠሩ')}</a>
            <a href="#contact" className="btn btn-line">{tx('Partner or invest', 'አጋር ወይም ባለሀብት ይሁኑ')}</a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
