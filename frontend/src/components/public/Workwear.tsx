'use client';

import { BedDouble, Plus, Shirt, Snowflake, Sparkles, Stethoscope, Tent, Wrench } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import { Tilt } from './Cinema';

/** Garments made to order, from the owner's list of capabilities. */
const ITEMS = [
  { Icon: Snowflake, en: 'Insulated jackets', am: 'የሙቀት መከላከያ ጃኬቶች' },
  { Icon: Shirt, en: 'Vests', am: 'ቬስቶች (ሰደርያዎች)' },
  { Icon: Wrench, en: 'Plumber & technical uniforms', am: 'የቧንቧና የቴክኒክ ሠራተኞች ዩኒፎርም' },
  { Icon: Sparkles, en: 'Housekeeping & hospitality uniforms', am: 'የጽዳትና የሆቴል አገልግሎት ዩኒፎርም' },
  { Icon: Stethoscope, en: 'Medical clothing', am: 'የሕክምና አልባሳት' },
  { Icon: Tent, en: 'Sleeping bags', am: 'የመኝታ ከረጢቶች' },
  { Icon: BedDouble, en: 'Bedding sets', am: 'የአልጋ ልብስ ስብስቦች' },
];

/** Workwear and custom-made garments: what can be produced to order, with a quotation button. */
export function Workwear() {
  const { tx, lang, startEnquiry } = useSite();
  const am = lang === 'am';
  const block = useBlock('workwear');
  if (!block.visible) return null;

  return (
    <section id="workwear" className="section bg-ivory-warm">
      <div className="wrap">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[620px]">
            <p className="eyebrow text-teal">{tx('Workwear & custom garments', 'የሥራ አልባሳት እና በትዕዛዝ የሚሠሩ አልባሳት')}</p>
            <Headline text={block.headline || tx('Made to order, *any complexity*.', 'በትዕዛዝ የሚሠራ፣ *ውስብስብነቱ ምንም ይሁን*።')} />
          </div>
          <p className="lead max-w-[520px] text-muted">{block.body}</p>
        </Reveal>

        <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {ITEMS.map(({ Icon, en, am: a }, i) => (
            <li key={en}>
              <Reveal delay={(i % 4) * 0.05} className="h-full">
                <Tilt className="h-full">
                  <div className="flex h-full flex-col gap-3 rounded-[10px] border border-ivory-line bg-white p-5 shadow-[0_1px_0_rgba(6,43,87,.04)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-20px_rgba(6,43,87,.35)] md:p-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-tint text-teal [transform:translateZ(30px)]"><Icon className="h-5 w-5" /></span>
                    <span className="font-serif text-[21px] leading-tight [transform:translateZ(20px)] md:text-[23px]">{am ? a : en}</span>
                  </div>
                </Tilt>
              </Reveal>
            </li>
          ))}
          <li>
            <Reveal delay={0.15} className="h-full">
              <button type="button" onClick={() => startEnquiry('Garments')}
                className="group flex h-full w-full flex-col gap-3 rounded-[10px] bg-ink p-5 text-left text-white transition-colors hover:bg-teal md:p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold text-ink"><Plus className="h-5 w-5" /></span>
                <span className="font-serif text-[21px] leading-tight md:text-[23px]">{tx('…and more', '…እና ሌሎችም')}</span>
                <span className="text-sm text-muted-mist group-hover:text-white">{tx('Tell us what you need', 'የሚፈልጉትን ይንገሩን')}</span>
              </button>
            </Reveal>
          </li>
        </ul>

        <Reveal className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-xl border border-ivory-line bg-white p-6 md:p-8">
          <p className="max-w-[640px] leading-relaxed text-muted">
            {tx('Uniforms for companies, hotels, hospitals, schools and institutions, in your colors, sizes and quantities, with your logo if you wish.',
              'ለድርጅቶች፣ ለሆቴሎች፣ ለሆስፒታሎች፣ ለትምህርት ቤቶችና ለተቋማት የሚሆኑ ዩኒፎርሞች፣ በሚፈልጉት ቀለም፣ መጠንና ብዛት፣ ከፈለጉም ከአርማዎ ጋር።')}
          </p>
          <button type="button" onClick={() => startEnquiry('Garments')} className="btn btn-ink">{tx('Request a quotation', 'የዋጋ ማቅረቢያ ይጠይቁ')}</button>
        </Reveal>
      </div>
    </section>
  );
}
