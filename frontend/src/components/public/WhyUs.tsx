'use client';

import { Factory, Scissors, ShieldCheck, Users } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import { Tilt } from './Cinema';

/** The lead reason (from the owner), then supporting points. */
const LEAD = {
  en: ['Uncompromising quality and durability', 'Quality is at the heart of everything we produce. We use advanced technology and premium materials so that every garment is not only stylish but durable enough for daily professional use. Rigorous quality control means you can trust Damario’s to deliver reliable, long-lasting apparel your team will be proud to wear.'],
  am: ['ፍጹም ጥራትና ጽናት', 'ጥራት የምናመርተው ሁሉ ልብ ነው። እያንዳንዱ ልብስ ውብ ብቻ ሳይሆን ለዕለት ተዕለት የሙያ ሥራ የሚቆይ እንዲሆን ዘመናዊ ቴክኖሎጂና ምርጥ ግብዓቶችን እንጠቀማለን። ጥብቅ የጥራት ቁጥጥራችን ቡድንዎ በኩራት የሚለብሰውን አስተማማኝና ረጅም ዕድሜ ያለው አልባሳት እንድናቀርብ ያስችለናል።'],
};

const POINTS = [
  { Icon: Scissors, en: ['Made to your needs', 'Custom garments of any complexity, in your design, colors, sizes and quantities.'], am: ['ለእርስዎ ፍላጎት የተሠራ', 'ውስብስብነቱ ምንም ቢሆን፣ በእርስዎ ዲዛይን፣ ቀለም፣ መጠንና ብዛት የሚሠሩ አልባሳት።'] },
  { Icon: Users, en: ['A skilled team', 'Garment workers and designers trained in our own center, by working professionals.'], am: ['ብቁ ቡድን', 'በራሳችን ማዕከል በሙያተኞች የሠለጠኑ የልብስ ሠራተኞችና ዲዛይነሮች።'] },
  { Icon: Factory, en: ['Made in Ethiopia', 'Produced in Wolaita Sodo, with a local value chain from cotton to finished garment.'], am: ['በኢትዮጵያ የተሠራ', 'ከጥጥ እስከ የተጠናቀቀ ልብስ በአካባቢው እሴት ሰንሰለት በወላይታ ሶዶ የሚመረት።'] },
];

/** Why choose us: quality and durability first, then what supports it. */
export function WhyUs() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const block = useBlock('why');
  if (!block.visible) return null;
  const [leadTitle, leadText] = am ? LEAD.am : LEAD.en;

  return (
    <section id="why" className="section">
      <div className="wrap">
        <Reveal className="mb-10">
          <p className="eyebrow text-teal">{tx('Why choose us', 'ለምን እኛን ይመርጣሉ')}</p>
          <Headline text={block.headline || tx('Built to *last*.', 'እንዲቆይ *የተሠራ*።')} />
          {block.body && <p className="lead mt-4 text-muted">{block.body}</p>}
        </Reveal>

        <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <Reveal className="h-full">
            <Tilt className="h-full" max={5}>
              <div className="relative flex h-full flex-col gap-4 overflow-hidden rounded-xl bg-ink p-7 text-white md:p-10">
                <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(140,196,255,.28),transparent_65%)]" />
                <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gold text-ink [transform:translateZ(40px)]"><ShieldCheck className="h-7 w-7" /></span>
                <h3 className="relative font-serif text-[32px] leading-tight [transform:translateZ(25px)] md:text-[38px]">{leadTitle}</h3>
                <p className="relative text-[16px] leading-relaxed text-muted-mist md:text-[17px]">{leadText}</p>
              </div>
            </Tilt>
          </Reveal>
          <ul className="flex flex-col gap-4">
            {POINTS.map(({ Icon, en, am: a }, i) => {
              const [title, text] = am ? a : en;
              return (
                <li key={en[0]}>
                  <Reveal delay={0.06 * (i + 1)}>
                    <Tilt max={6}>
                    <div className="flex gap-4 rounded-xl border border-ivory-line bg-white p-5 transition-shadow duration-300 hover:shadow-[0_24px_50px_-20px_rgba(6,43,87,.3)] md:p-6">
                      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-teal-tint text-teal"><Icon className="h-5 w-5" /></span>
                      <span>
                        <span className="block font-serif text-[22px] leading-tight">{title}</span>
                        <span className="mt-1 block text-[15px] leading-relaxed text-muted">{text}</span>
                      </span>
                    </div>
                    </Tilt>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
