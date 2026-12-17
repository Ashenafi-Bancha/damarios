'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { Check, Loader2 } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import Photo from './Photo';
import { api } from '@/lib/api';
import { isEmail, isPhone, PHONE_PATTERN } from '@/lib/forms';
import type { Division, Product } from '@/lib/types';

const PROCESS = {
  en: [
    ['01', 'Sourcing', 'Fabric and raw spices from trusted suppliers.'],
    ['02', 'Production', 'Cutting, sewing, cleaning and grinding.'],
    ['03', 'Quality check', 'Every batch and garment inspected.'],
    ['04', 'Packaging', 'Labelled retail and bulk packs.'],
    ['05', 'Delivery & export', 'Across Ethiopia and abroad.'],
  ],
  am: [
    ['01', 'ግብዓት', 'ጨርቅ እና ጥሬ ቅመም ከታመኑ አቅራቢዎች።'],
    ['02', 'ምርት', 'መቁረጥ፣ መስፋት፣ ማጣራት እና መፍጨት።'],
    ['03', 'የጥራት ፍተሻ', 'እያንዳንዱ ምርት እና ልብስ ይፈተሻል።'],
    ['04', 'ማሸግ', 'ምልክት የተደረገባቸው የችርቻሮ እና የጅምላ እሽጎች።'],
    ['05', 'ማድረስ እና ኤክስፖርት', 'በመላው ኢትዮጵያ እና ወደ ውጭ አገር።'],
  ],
};
const PRODUCT_AM = { Garments: 'አልባሳት', Spices: 'ቅመማ ቅመም', Both: 'ሁለቱም' } as const;

function DivisionCard({ division, products }: { division: Division; products: Product[] }) {
  const block = useBlock(division === 'GARMENT' ? 'garments' : 'spices');
  const { startEnquiry, tx } = useSite();
  const spice = division === 'SPICE';
  const sizes = Array.from(new Set(products.flatMap((p) => p.packSizes.split('·').map((s) => s.trim())).filter(Boolean)));
  return (
    <article className="flex flex-col overflow-hidden rounded-[10px] bg-white">
      <Photo src={spice ? '/images/spices.jpg' : '/images/damarios-garment-production-center01.jpg'} label={spice ? tx('Bowls of colourful ground spices', 'በሳህን የተቀመጡ ባለቀለም የተፈጩ ቅመሞች') : tx('Rows of modern sewing machines on a bright garment production floor', 'በብሩህ የአልባሳት ማምረቻ ክፍል ውስጥ የተደረደሩ ዘመናዊ የስፌት ማሽኖች')} sizes="(min-width: 1024px) 50vw, 100vw" className="h-[260px] md:h-[320px]" />
      <div className="flex flex-1 flex-col gap-3.5 p-7 md:p-[34px]">
        <span className={clsx('text-xs font-semibold tracking-[.2em]', spice ? 'text-[#8A3B0A]' : 'text-teal')}>{spice ? tx('SPICE PRODUCTION', 'የቅመማ ቅመም ምርት') : tx('GARMENT PRODUCTION', 'የአልባሳት ምርት')}</span>
        <h3 className="font-serif text-[32px] font-medium leading-tight md:text-[38px]">{block.headline}</h3>
        <p className="leading-relaxed text-muted">{block.body}</p>
        <ul className="flex flex-wrap gap-2" aria-label={tx('Products', 'ምርቶች')}>
          {products.map((p) => (
            <li key={p.id} title={p.description} className={clsx('rounded-full border px-3.5 py-1.5 text-[13px]', spice ? 'border-[#E0C9A8] bg-[#FBF4EA]' : 'border-[#C9D5E8]')}>{p.name}</li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap gap-x-6 gap-y-1 border-t border-ivory-warm pt-3.5 text-sm">
          {spice && sizes.length > 0 && <span><strong>{tx('Packs:', 'እሽጎች፦')}</strong> {sizes.join(' · ')}</span>}
          <span><strong>{tx('Markets:', 'ገበያዎች፦')}</strong> {spice ? tx('Retail · Wholesale · Export', 'ችርቻሮ · ጅምላ · ኤክስፖርት') : tx('Ethiopia · International', 'ኢትዮጵያ · ዓለም አቀፍ')}</span>
        </div>
        <button type="button" onClick={() => startEnquiry(spice ? 'Spices' : 'Garments')} className="btn btn-line mt-1 self-start">{tx('Ask for a quotation', 'የዋጋ ማቅረቢያ ይጠይቁ')}</button>
      </div>
    </article>
  );
}

export function Production() {
  const { site, lang, tx } = useSite();
  const block = useBlock('production');
  const garments = site.products.filter((p) => p.division === 'GARMENT');
  const spices = site.products.filter((p) => p.division === 'SPICE');
  return (
    <section id="production" className="section pt-10">
      <div className="wrap">
        <Reveal className="mb-11 flex flex-wrap items-end justify-between gap-5">
          <div><p className="eyebrow text-teal">01 · {tx('Production', 'ምርት')}</p><Headline text={block.headline} /><p className="lead mt-4 text-muted">{block.body}</p></div>
          <a href="#enquiry" className="btn btn-ink">{tx('Wholesale & export enquiry', 'የጅምላ እና የኤክስፖርት ጥያቄ')}</a>
        </Reveal>
        <div className="grid gap-6 lg:grid-cols-2">
          <Reveal><DivisionCard division="GARMENT" products={garments} /></Reveal>
          <Reveal delay={0.1}><DivisionCard division="SPICE" products={spices} /></Reveal>
        </div>
        <ol className="mt-11 grid grid-cols-1 border-t border-ink sm:grid-cols-2 lg:grid-cols-5">
          {PROCESS[lang === 'am' ? 'am' : 'en'].map(([n, name, text], i) => (
            <Reveal key={n} delay={i * 0.06}>
              <li className="flex flex-col gap-1.5 pr-4 pt-5">
                <span className="text-xs font-semibold tracking-[.2em] text-teal">{n}</span>
                <span className="font-serif text-2xl font-semibold">{name}</span>
                <span className="text-sm leading-normal text-muted">{text}</span>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Enquiry() {
  const { enquiryProduct, setEnquiryProduct, t, tx, lang } = useSite();
  const block = useBlock('enquiry');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [currency, setCurrency] = useState<'ETB' | 'USD'>('ETB');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const f = new FormData(e.currentTarget);
    const country = String(f.get('country') || '').trim();
    const isExport = country !== '' && !/^(ethiopia|ኢትዮጵያ)$/i.test(country);
    const phone = String(f.get('phone') || '').trim();
    const email = String(f.get('email') || '').trim();
    // Buyers abroad often prefer email, so either one is enough, but at least one is needed to reply.
    if (!phone && !email) return setError(tx('Please give a phone number or an email address so we can reply.', 'መልስ እንድንሰጥዎ እባክዎ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ።'));
    if (phone && !isPhone(phone)) return setError(tx('Please check the phone number, e.g. +251 911 234 567.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ፤ ለምሳሌ 0911 234 567።'));
    if (email && !isEmail(email)) return setError(tx('Please check the email address.', 'እባክዎ ኢሜይሉን ያረጋግጡ።'));
    setState('sending');
    try {
      await api('/public/requests', {
        method: 'POST',
        body: {
          type: isExport ? 'EXPORT' : 'WHOLESALE',
          name: f.get('name'), company: f.get('company'), country, product: enquiryProduct,
          quantity: f.get('quantity'), currency, phone, email, message: f.get('message') || '', website: f.get('website') || '',
        },
      });
      setState('sent');
    } catch (err) {
      setState('idle');
      const detail = err instanceof Error ? err.message : '';
      setError(lang === 'am' ? `መላክ አልተቻለም። እባክዎ መረጃውን ያረጋግጡ ወይም በቴሌግራም ያግኙን።${detail ? ` (${detail})` : ''}` : detail || 'Could not send. Please try again.');
    }
  }

  const input = 'min-h-[50px] w-full rounded-xl border border-[#24497A] bg-[#18212C] px-4 py-3 text-[15px] text-white placeholder:text-[#6B7480] focus:border-gold focus:outline-none';
  const field = 'flex flex-col gap-2 text-[13px] font-medium text-[#E6EEF8]';

  return (
    <section id="enquiry" className="section dark bg-ink text-white">
      <div className="wrap flex flex-wrap items-start gap-16">
        <Reveal className="flex min-w-0 flex-[1_1_360px] flex-col gap-5">
          <p className="eyebrow m-0 text-gold">{tx('Wholesale & export', 'ጅምላ እና ኤክስፖርት')}</p>
          <Headline text={block.headline} />
          <p className="lead text-muted-mist">{block.body}</p>
          <ul className="flex flex-col gap-3 text-[15px] text-[#E6EEF8]">
            {(lang === 'am'
              ? ['አልባሳት እና ቅመማ ቅመም በጅምላ', 'ከትልቅ ትዕዛዝ በፊት ናሙና', 'የዋጋ ማቅረቢያ በብር ወይም በዶላር', 'በአማርኛ ወይም በእንግሊዝኛ እንመልሳለን']
              : ['Garments and spices in bulk', 'Samples before large orders', 'Quotations in ETB or USD', 'We reply in English or Amharic']).map((x) => (
              <li key={x} className="flex items-center gap-3"><Check className="h-4 w-4 text-gold" />{x}</li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1} className="min-w-0 flex-[1.3_1_520px] rounded-xl border border-ink-line bg-ink-soft p-6 md:p-9">
          <AnimatePresence mode="wait">
            {state === 'sent' ? (
              <motion.div key="ok" role="status" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4 py-12 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold text-ink"><Check className="h-7 w-7" /></span>
                <h3 className="font-serif text-4xl">{tx('Thank you.', 'እናመሰግናለን።')}</h3>
                <p className="max-w-sm text-muted-mist">{tx('Our sales team will send your quotation soon.', 'የሽያጭ ቡድናችን የዋጋ ማቅረቢያውን በቅርቡ ይልክልዎታል።')}</p>
                <button type="button" onClick={() => setState('idle')} className="btn btn-ghost">{tx('Send another enquiry', 'ሌላ ጥያቄ ይላኩ')}</button>
              </motion.div>
            ) : (
              <motion.form key="f" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative grid gap-4 sm:grid-cols-2">
                {/* Left empty by people (it is hidden); spam bots fill it in and are ignored by the server. */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
                <fieldset className={clsx(field, 'sm:col-span-2')}>
                  <legend className="mb-2">{tx('Product', 'ምርት')}</legend>
                  <div className="flex flex-wrap gap-2">
                    {(['Garments', 'Spices', 'Both'] as const).map((p) => (
                      <button key={p} type="button" onClick={() => setEnquiryProduct(p)} aria-pressed={enquiryProduct === p}
                        className={clsx('chip', enquiryProduct === p ? 'border-gold bg-gold text-ink' : 'border-[#2C5288] text-white hover:border-gold')}>{lang === 'am' ? PRODUCT_AM[p] : p}</button>
                    ))}
                  </div>
                </fieldset>
                <label className={field}>{tx('Company / business', 'ድርጅት / ንግድ')}<input className={input} name="company" maxLength={120} autoComplete="organization" placeholder={tx('Company name', 'የድርጅቱ ስም')} /></label>
                <label className={field}>{tx('Your name', 'ስምዎ')}<input className={input} name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
                <label className={field}>{tx('Country', 'አገር')}<input className={input} name="country" maxLength={60} placeholder={tx('Ethiopia, Kenya, UAE…', 'ኢትዮጵያ፣ ኬንያ፣ ዱባይ…')} autoComplete="country-name" /></label>
                <label className={field}>{tx('Quantity', 'ብዛት')}<input className={input} name="quantity" maxLength={120} placeholder={tx('e.g. 2,000 pcs or 500 kg', 'ለምሳሌ 2,000 ቁራጭ ወይም 500 ኪ.ግ')} /></label>
                <label className={field}>{tx('Phone', 'ስልክ')}<input className={input} name="phone" type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" placeholder="+251…" /></label>
                <label className={field}>{tx('Email', 'ኢሜይል')}<input className={input} name="email" type="email" maxLength={120} autoComplete="email" /></label>
                <fieldset className={clsx(field, 'sm:col-span-2')}>
                  <legend className="mb-2">{tx('Quotation currency', 'የዋጋ ማቅረቢያ ገንዘብ')}</legend>
                  <div className="flex gap-2">
                    {(['ETB', 'USD'] as const).map((c) => (
                      <button key={c} type="button" onClick={() => setCurrency(c)} aria-pressed={currency === c}
                        className={clsx('chip', currency === c ? 'border-gold bg-gold text-ink' : 'border-[#2C5288] text-white')}>{lang === 'am' ? (c === 'ETB' ? 'ብር' : 'ዶላር') : c}</button>
                    ))}
                  </div>
                </fieldset>
                <label className={clsx(field, 'sm:col-span-2')}>{tx('Details', 'ዝርዝር')}<textarea className={input} name="message" rows={3} maxLength={3000} placeholder={tx('Products, sizes, packaging, delivery date…', 'ምርቶች፣ መጠኖች፣ ማሸጊያ፣ የሚደርስበት ቀን…')} /></label>
                {error && <p role="alert" className="rounded-lg bg-[#3A1D1B] px-4 py-3 text-sm text-[#F4A29A] sm:col-span-2">{error}</p>}
                <p className="text-xs text-muted-dark sm:col-span-2">{tx('Please give a phone number or an email address so we can reply.', 'መልስ እንድንሰጥዎ እባክዎ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ።')}</p>
                <button type="submit" disabled={state === 'sending'} className="btn btn-gold sm:col-span-2">
                  {state === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Sending…', 'በመላክ ላይ…')}</> : t.requestQuote}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </Reveal>
      </div>
    </section>
  );
}
