'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Boxes, ClipboardCheck, Factory, FileSignature, PackageCheck, Ruler, Scissors, Shirt, Truck } from 'lucide-react';
import { useSite } from './SiteContext';
import Reveal from './Reveal';
import { Tilt } from './Cinema';
import { CATEGORIES } from '@/lib/catalog';

/** Product categories, each opening the shop filtered to it. */
export function Categories() {
  const { tx, lang } = useSite();
  return (
    <section id="categories" className="section bg-ivory-warm">
      <div className="wrap">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow text-teal">{tx('Products', 'ምርቶች')}</p>
            <h2 className="h2">{tx('Made in Wolaita Sodo, for *every* wardrobe.', 'በወላይታ ሶዶ የተሠራ፣ ለ*ሁሉም* ልብስ።').split('*').map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</h2>
          </div>
          <Link href="/products" className="btn btn-line">{tx('Explore products', 'ምርቶችን ይመልከቱ')} <ArrowRight className="h-4 w-4" /></Link>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
          {CATEGORIES.map((c, i) => (
            <Reveal key={c.id} delay={(i % 4) * 0.06}>
              <Tilt max={6} className="h-full">
                <Link href={c.id === 'Custom Apparel' ? '/custom-orders' : `/products?category=${encodeURIComponent(c.id)}`}
                  className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-ink text-white">
                  <Image src={c.image} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover opacity-80 transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute inset-0 bg-gradient-to-t from-ink-deep via-ink/30 to-transparent" />
                  <span className="relative p-4 md:p-6">
                    <span className="block font-serif text-[22px] leading-tight md:text-[28px]">{lang === 'am' ? c.am : c.id}</span>
                    <span className="mt-1 hidden text-sm text-white/75 sm:block">{lang === 'am' ? c.blurbAm : c.blurb}</span>
                  </span>
                </Link>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export const STEPS = [
  { icon: FileSignature, en: 'Inquiry & design', am: 'ጥያቄ እና ዲዛይን', d: 'We agree the design, sizes, fabric, branding and delivery date with you, then send a quotation.', dAm: 'ዲዛይኑን፣ መጠኖቹን፣ ጨርቁን፣ ዓርማውን እና የሚደርስበትን ቀን ከእርስዎ ጋር ወስነን የዋጋ ማቅረቢያ እንልካለን።' },
  { icon: Boxes, en: 'Material sourcing', am: 'ጥሬ ዕቃ ማቅረብ', d: 'Fabric, thread and trims are calculated per garment and reserved, or bought from vetted suppliers.', dAm: 'ጨርቅ፣ ክር እና ሌሎች ዕቃዎች በልብስ ተሰልተው ይያዛሉ ወይም ከተመረጡ አቅራቢዎች ይገዛሉ።' },
  { icon: Ruler, en: 'Pattern making', am: 'ፓተርን', d: 'Patterns are drafted and graded for every size, and a sample is approved before production.', dAm: 'ፓተርኖች ለእያንዳንዱ መጠን ይዘጋጃሉ፤ ከምርት በፊት ናሙና ይጸድቃል።' },
  { icon: Scissors, en: 'Cutting', am: 'መቁረጥ', d: 'Fabric is inspected, laid and cut by size ratio to keep waste low.', dAm: 'ጨርቁ ተፈትሾ ብክነት እንዲቀንስ በመጠን ይቆረጣል።' },
  { icon: Shirt, en: 'Sewing', am: 'መስፋት', d: 'Line teams sew each style on industrial machines, with checks at every stage.', dAm: 'የመስመር ቡድኖች በኢንዱስትሪ ማሽኖች ይሰፋሉ፤ በየደረጃው ቁጥጥር ይደረጋል።' },
  { icon: ClipboardCheck, en: 'Quality control', am: 'የጥራት ቁጥጥር', d: 'Fabric, in-line and final inspections. Pieces that fail are reworked and inspected again.', dAm: 'የጨርቅ፣ የመስመር እና የመጨረሻ ፍተሻ። ያላለፉ ልብሶች ተስተካክለው እንደገና ይፈተሻሉ።' },
  { icon: PackageCheck, en: 'Finishing & packing', am: 'ማጠናቀቅ እና ማሸግ', d: 'Pressed, labelled, folded and packed by size or by department.', dAm: 'ተተኩሶ፣ ምልክት ተደርጎበት፣ ታጥፎ በመጠን ወይም በክፍል ይታሸጋል።' },
  { icon: Truck, en: 'Delivery', am: 'ማድረስ', d: 'Dispatched with a delivery note, tracked until it is signed for.', dAm: 'ከማስረከቢያ ሰነድ ጋር ይላካል፤ እስኪፈረም ድረስ ይከታተላል።' },
];

/** The eight steps from order to delivery. */
export function ManufacturingSteps({ compact = false }: { compact?: boolean }) {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  return (
    <section id="process" className="section dark relative overflow-hidden bg-ink text-white">
      <div className="wrap">
        <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow text-gold">{tx('Manufacturing', 'ማምረት')}</p>
            <h2 className="h2 max-w-[760px]">{tx('From your idea to a *finished* garment, in eight steps.', 'ከሐሳብዎ እስከ *የተጠናቀቀ* ልብስ፣ በስምንት ደረጃዎች።').split('*').map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</h2>
          </div>
          {compact && <Link href="/manufacturing" className="btn btn-ghost">{tx('How we manufacture', 'እንዴት እናመርታለን')} <ArrowRight className="h-4 w-4" /></Link>}
        </Reveal>
        <ol className="grid gap-px overflow-hidden rounded-2xl border border-ink-line bg-ink-line sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.en} className="group relative flex flex-col gap-3 bg-ink p-6 transition-colors hover:bg-ink-soft md:p-7">
              <span className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-gold/50 text-gold transition-colors group-hover:bg-gold group-hover:text-ink"><s.icon className="h-5 w-5" strokeWidth={1.6} /></span>
                <span className="font-display text-sm text-muted-dark">{String(i + 1).padStart(2, '0')}</span>
              </span>
              <span className="font-serif text-2xl">{am ? s.am : s.en}</span>
              {!compact && <span className="text-[15px] leading-relaxed text-muted-mist">{am ? s.dAm : s.d}</span>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Custom and bulk orders: who it is for and the way in. */
export function CustomBand() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const who = am
    ? ['ሆቴሎች እና ሪዞርቶች', 'ትምህርት ቤቶች', 'ሆስፒታሎች እና ክሊኒኮች', 'ባንኮች እና ቢሮዎች', 'መንግሥታዊ ያልሆኑ ድርጅቶች', 'ፋብሪካዎች', 'ዝግጅቶች', 'ጅምላ ገዢዎች እና ላኪዎች']
    : ['Hotels & resorts', 'Schools', 'Hospitals & clinics', 'Banks & offices', 'NGOs', 'Factories', 'Events & campaigns', 'Wholesale & export buyers'];
  return (
    <section id="custom" className="section">
      <div className="wrap grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <Reveal>
          <p className="eyebrow text-teal">{tx('Custom & bulk orders', 'ልዩ እና ጅምላ ትዕዛዝ')}</p>
          <h2 className="h2">{tx('Uniforms and branded garments, made to *your* brief.', 'ዩኒፎርሞች እና ዓርማ ያላቸው ልብሶች፣ በ*እርስዎ* ፍላጎት።').split('*').map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</h2>
          <p className="lead mt-5 text-muted">{tx('Send your design, logo, sizes and quantity. We reply with a quotation, make a sample, and keep you updated at every stage through your account and order reference.', 'ዲዛይንዎን፣ ዓርማዎን፣ መጠኖችን እና ብዛቱን ይላኩ። የዋጋ ማቅረቢያ እንልካለን፣ ናሙና እንሠራለን፣ በመለያዎ እና በትዕዛዝ ቁጥሩ በየደረጃው እናሳውቅዎታለን።')}</p>
          <ul className="mt-7 flex flex-wrap gap-2">
            {who.map((w) => <li key={w} className="rounded-full border border-ivory-line bg-white px-4 py-2 text-sm text-ink">{w}</li>)}
          </ul>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/custom-orders" className="btn btn-ink">{tx('Request a quote', 'ዋጋ ይጠይቁ')} <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/track" className="btn btn-line">{tx('Track an order', 'ትዕዛዝ ይከታተሉ')}</Link>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <Tilt max={5}>
            <div className="relative aspect-[5/4] overflow-hidden rounded-2xl">
              <Image src="/images/damarios-garment-production-center01.jpg" alt={tx('Sewing line at the Damario’s production center', 'በዳማሪዮስ ማምረቻ ማዕከል የሚገኝ የስፌት መስመር')} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-xl bg-white/95 p-4 text-ink shadow-lg backdrop-blur">
                <Factory className="h-8 w-8 flex-none text-teal" strokeWidth={1.4} />
                <p className="text-sm leading-snug">{tx('Every order gets a reference number, so you can follow it from quotation to delivery.', 'እያንዳንዱ ትዕዛዝ ቁጥር ይሰጠዋል፤ ከዋጋ ማቅረቢያ እስከ ርክክብ መከታተል ይችላሉ።')}</p>
              </div>
            </div>
          </Tilt>
        </Reveal>
      </div>
    </section>
  );
}

/** What customers and graduates say. Placeholder quotes until real ones are approved. */
export function Testimonials() {
  const { tx } = useSite();
  const items = [
    { q: tx('Quote from a hotel or institutional customer, to be added once approved.', 'የሆቴል ወይም የተቋም ደንበኛ አስተያየት፣ ሲፈቀድ ይጨመራል።'), who: tx('Customer name, organization', 'የደንበኛ ስም፣ ድርጅት') },
    { q: tx('Quote from a training graduate about their skills and new job, to be added once approved.', 'የሠልጣኝ ምሩቅ ስለ ክህሎቱ እና ስለ አዲሱ ሥራው አስተያየት፣ ሲፈቀድ ይጨመራል።'), who: tx('Graduate name, course', 'የምሩቅ ስም፣ ኮርስ') },
    { q: tx('Quote from a partner or employer, to be added once approved.', 'የአጋር ወይም የቀጣሪ አስተያየት፣ ሲፈቀድ ይጨመራል።'), who: tx('Partner name, organization', 'የአጋር ስም፣ ድርጅት') },
  ];
  return (
    <section id="testimonials" className="section bg-ivory-warm">
      <div className="wrap">
        <Reveal className="mb-10">
          <p className="eyebrow text-teal">{tx('Voices', 'ድምፆች')}</p>
          <h2 className="h2">{tx('What people *say*', 'ሰዎች ምን *ይላሉ*').split('*').map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</h2>
        </Reveal>
        <div className="grid gap-5 md:grid-cols-3">
          {items.map((t, i) => (
            <Reveal key={i} delay={i * 0.08}>
              <figure className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-dashed border-[#B8C8DE] bg-white p-7">
                <blockquote className="font-serif text-[22px] leading-snug text-ink/70">“{t.q}”</blockquote>
                <figcaption className="text-sm text-muted">{t.who}<span className="ml-2 rounded-full bg-ivory-warm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal">{tx('Placeholder', 'ቦታ ያዥ')}</span></figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Questions and answers, as an accessible list of disclosures. */
export function Faq({ id = 'faq', title, items }: { id?: string; title: string; items: [string, string][] }) {
  const { tx } = useSite();
  return (
    <section id={id} className="section">
      <div className="wrap grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <Reveal>
          <p className="eyebrow text-teal">{tx('Questions', 'ጥያቄዎች')}</p>
          <h2 className="h2">{title}</h2>
        </Reveal>
        <div className="divide-y divide-ivory-line border-y border-ivory-line">
          {items.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium text-ink">
                {q}<span className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-ivory-line text-teal transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-[640px] leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
