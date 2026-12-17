'use client';

import Image from 'next/image';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import { ScrubText, Tilt } from './Cinema';

/** The founder's plan for Ethiopian weaving (ሽመና), from her announcement: the challenge, and three answers to it. */
const CHALLENGES = {
  en: ['Lack of modern design', 'Outdated technology', 'Weak links to wider markets'],
  am: ['የዘመናዊ ዲዛይን እጥረት', 'ኋላ ቀር ቴክኖሎጂ', 'ደካማ የገበያ ትስስር'],
};
const PILLARS = {
  en: [
    { n: '01', title: 'Design innovation', body: 'Keeping traditional weaving intact while blending it with today’s international fashion.' },
    { n: '02', title: 'Local talent', body: 'Growing the skills of local artisans, modernising their workplaces, and making sure they get the respect and pay they deserve.' },
    { n: '03', title: 'Market linkage', body: 'Quality production, sold digitally to customers in Ethiopia and to the diaspora abroad.' },
  ],
  am: [
    { n: '01', title: 'የዲዛይን ፈጠራ', body: 'ባህላዊውን ሽመና ሳይበረዝ በመጠበቅ ከዘመኑ ዓለም አቀፍ ፋሽን ጋር ማዋሐድ።' },
    { n: '02', title: 'የአገር ውስጥ ተሰጥኦ', body: 'የአገር ውስጥ የእጅ ባለሙያዎችን ክህሎት ማሳደግ፣ የሥራ ቦታቸውን ማዘመን፣ እና የሚገባቸውን ክብርና ክፍያ እንዲያገኙ ማድረግ።' },
    { n: '03', title: 'የገበያ ትስስር', body: 'ጥራት ያለው ምርት በዲጂታል መንገድ በኢትዮጵያ ላሉ ደንበኞች እና በውጭ ለሚኖሩ ኢትዮጵያውያን ማቅረብ።' },
  ],
};

export function Vision() {
  const { lang, tx } = useSite();
  const vision = useBlock('vision');
  if (!vision.visible || !vision.headline) return null;
  return (
    <section id="vision" aria-label={tx('Our vision', 'ራዕያችን')} className="section dark relative overflow-hidden bg-ink text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_0%,rgba(96,165,250,.22),transparent_55%)]" />
      <div className="wrap relative">
        <div className="flex flex-wrap items-center gap-12 lg:gap-16">
          <Reveal className="flex min-w-0 flex-[1.2_1_460px] flex-col gap-6">
            <p className="eyebrow m-0 text-gold">{tx('Our vision · ሽመና', 'ራዕያችን · ሽመና')}</p>
            <Headline text={vision.headline} />
            <blockquote className="border-l-2 border-gold pl-5">
              <ScrubText text={`“${vision.body}”`} className="font-serif text-[22px] italic leading-snug text-white md:text-[28px]" />
            </blockquote>
            <div className="rounded-lg border border-ink-line bg-ink-soft/60 p-5 md:p-6">
              <p className="text-xs font-semibold tracking-[.2em] text-gold">{tx('THE CHALLENGE', 'ተግዳሮቱ')}</p>
              <p className="mt-2 leading-relaxed text-muted-mist">{tx('Weaving in Ethiopia has great talent and potential, but three things have held it back:', 'የኢትዮጵያ ሽመና ትልቅ ተሰጥኦ እና እምቅ አቅም አለው፤ ነገር ግን ሦስት ነገሮች ወደ ኋላ አስቀርተውታል፦')}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {CHALLENGES[lang === 'am' ? 'am' : 'en'].map((c) => <li key={c} className="rounded-full border border-ink-line px-3.5 py-1.5 text-sm text-white">{c}</li>)}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="relative min-w-0 flex-[1_1_340px]">
            {/* From the loom to the runway: the handwoven cloth, and a modern design that carries its pattern. */}
            <div className="relative mx-auto w-full max-w-[460px] pb-14 pr-16 sm:pr-24">
              <div className="relative aspect-[506/590] w-full overflow-hidden rounded-lg">
                <Image src="/images/shimena-loom.jpg" alt={tx('Handwoven fabric with a pink pattern on a wooden loom', 'በእንጨት የሽመና መሣሪያ ላይ ሮዝ ጥለት ያለው የእጅ ሽመና ጨርቅ')} fill sizes="(min-width: 1024px) 380px, 80vw" className="object-cover" />
              </div>
              <div className="absolute bottom-0 right-0 aspect-[524/720] w-[46%] overflow-hidden rounded-lg border-4 border-ink shadow-2xl">
                <Image src="/images/cultural-design-in-fashion.jpg" alt={tx('A modern white outfit trimmed with a traditional Ethiopian woven pattern', 'በባህላዊ የኢትዮጵያ ሽመና ጥለት ያጌጠ ዘመናዊ ነጭ አልባሳት')} fill sizes="(min-width: 1024px) 210px, 40vw" className="object-cover" />
              </div>
            </div>
            <p className="mx-auto mt-3 max-w-[460px] text-sm text-muted-dark">{tx('From the loom to modern fashion: Ethiopian handweaving, the heart of the Damario’s collection.', 'ከሽመና መሣሪያ ወደ ዘመናዊ ፋሽን፦ የዳማሪዮስ ስብስብ ልብ የሆነው የኢትዮጵያ የእጅ ሽመና።')}</p>
          </Reveal>
        </div>

        <Reveal className="mt-14">
          <p className="text-xs font-semibold tracking-[.2em] text-gold">{tx('OUR SOLUTION', 'መፍትሔያችን')}</p>
          <ol className="mt-5 grid gap-5 md:grid-cols-3">
            {PILLARS[lang === 'am' ? 'am' : 'en'].map((p) => (
              <li key={p.n}>
                <Tilt className="h-full" max={7}>
                  <div className="h-full rounded-lg border border-ink-line bg-white/[.03] p-6 transition-colors duration-300 hover:border-gold/50 hover:bg-white/[.06] md:p-7">
                    <span className="block font-serif text-4xl text-gold [transform:translateZ(35px)]">{p.n}</span>
                    <h3 className="mt-3 font-serif text-[28px] leading-tight [transform:translateZ(20px)]">{p.title}</h3>
                    <p className="mt-2 leading-relaxed text-muted-mist">{p.body}</p>
                  </div>
                </Tilt>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}
