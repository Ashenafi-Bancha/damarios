'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { Check, Handshake, Loader2, Truck } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import { api } from '@/lib/api';
import { isEmail, isPhone, PHONE_PATTERN } from '@/lib/forms';

type Tab = 'supplier' | 'investor';

const SUPPLIES = [
  { id: 'Cotton', am: 'ጥጥ' }, { id: 'Fabric & yarn', am: 'ጨርቅና ክር' }, { id: 'Accessories & trims', am: 'አክሰሰሪዎች' },
  { id: 'Packaging', am: 'ማሸጊያ' }, { id: 'Machinery & parts', am: 'ማሽኖችና መለዋወጫዎች' }, { id: 'Services', am: 'አገልግሎቶች' },
];
const INTERESTS = [
  { id: 'Investment', am: 'ኢንቨስትመንት' }, { id: 'Development partnership', am: 'የልማት አጋርነት' },
  { id: 'Distribution / buying', am: 'ማከፋፈልና ግዢ' }, { id: 'Training & placement partner', am: 'የስልጠናና የሥራ ምደባ አጋርነት' },
];

/** Why invest: the opportunity, in plain facts (no figures until the owner provides them). */
const OPPORTUNITY = {
  en: [
    'A garment industry opening in Wolaita Sodo, aligned with Ethiopia’s industrial and import-substitution policy',
    'A local value chain, from cotton farmers to finished garments',
    'A large, educated young workforce, trained in our own center',
    'Wolaita’s weaving heritage as a distinctive product for local, diaspora and export markets',
  ],
  am: [
    'ከኢትዮጵያ የኢንዱስትሪና ከውጭ የሚገቡ ምርቶችን የመተካት ፖሊሲ ጋር የተጣጣመ፣ በወላይታ ሶዶ የሚከፈት የአልባሳት ኢንዱስትሪ',
    'ከጥጥ አርሶ አደሮች እስከ የተጠናቀቀ ልብስ የሚዘልቅ የአካባቢ እሴት ሰንሰለት',
    'በራሳችን ማዕከል የሚሠለጥን ሰፊ የተማረ ወጣት የሰው ኃይል',
    'ለአገር ውስጥ፣ ለዳያስፖራና ለውጭ ገበያ ልዩ ምርት የሆነው የወላይታ የሽመና ቅርስ',
  ],
};

/** Partners: the supplier portal and investor relations, each with an enquiry form. */
export function Partners() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const block = useBlock('partners');
  const [tab, setTab] = useState<Tab>('supplier');
  const [picked, setPicked] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  if (!block.visible) return null;

  const options = tab === 'supplier' ? SUPPLIES : INTERESTS;
  const toggle = (id: string) => setPicked((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const switchTab = (t: Tab) => { setTab(t); setPicked([]); setError(''); setState('idle'); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === 'sending') return;
    setError('');
    const f = new FormData(e.currentTarget);
    const phone = String(f.get('phone') || '').trim();
    const email = String(f.get('email') || '').trim();
    if (picked.length === 0) return setError(tab === 'supplier' ? tx('Please choose what you supply.', 'እባክዎ የሚያቀርቡትን ይምረጡ።') : tx('Please choose your interest.', 'እባክዎ ፍላጎትዎን ይምረጡ።'));
    if (!phone && !email) return setError(tx('Please give a phone number or an email address so we can reply.', 'መልስ እንድንሰጥዎ እባክዎ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ።'));
    if (phone && !isPhone(phone)) return setError(tx('Please check the phone number, e.g. +251 911 234 567.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ፤ ለምሳሌ 0911 234 567።'));
    if (email && !isEmail(email)) return setError(tx('Please check the email address.', 'እባክዎ ኢሜይሉን ያረጋግጡ።'));
    setState('sending');
    try {
      await api('/public/requests', {
        method: 'POST',
        body: {
          type: tab === 'supplier' ? 'SUPPLIER' : 'PARTNERSHIP',
          name: f.get('name'), company: f.get('company'), country: f.get('country'),
          product: picked.join(', '), phone, email, message: f.get('message') || '', website: f.get('website') || '',
        },
      });
      setState('sent');
      setPicked([]);
    } catch (err) {
      setState('idle');
      const detail = err instanceof Error ? err.message : '';
      setError(am ? `መላክ አልተቻለም። እባክዎ መረጃውን ያረጋግጡ ወይም ያግኙን።${detail ? ` (${detail})` : ''}` : detail || 'Could not send. Please try again.');
    }
  }

  return (
    <section id="partners" className="section bg-ivory-warm">
      <div className="wrap">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-teal">{tx('Partners & investors', 'አጋሮች እና ባለሀብቶች')}</p>
            <Headline text={block.headline || tx('Grow *with us*.', '*አብረን* እንደግ።')} />
          </div>
          <p className="lead max-w-[520px] text-muted">{block.body}</p>
        </Reveal>

        <div className="flex flex-wrap items-start gap-8">
          {/* Why partner */}
          <Reveal className="flex min-w-0 flex-[1_1_320px] flex-col gap-5 rounded-xl bg-ink p-7 text-white md:p-9">
            <p className="text-xs font-semibold tracking-[.2em] text-gold">{tx('THE OPPORTUNITY', 'ዕድሉ')}</p>
            <h3 className="font-serif text-[30px] leading-tight">{tx('Invest in Wolaita’s garment industry', 'በወላይታ የአልባሳት ኢንዱስትሪ ኢንቨስት ያድርጉ')}</h3>
            <ul className="flex flex-col gap-3 text-[15px] leading-relaxed text-muted-mist">
              {(am ? OPPORTUNITY.am : OPPORTUNITY.en).map((x) => (
                <li key={x} className="flex gap-3"><Check className="mt-1 h-4 w-4 flex-none text-gold" />{x}</li>
              ))}
            </ul>
            <p className="text-sm text-muted-dark">{tx('Company profile and project details are shared on request.', 'የድርጅቱ መግለጫና የፕሮጀክቱ ዝርዝር በጥያቄ ይላካል።')}</p>
          </Reveal>

          {/* Forms */}
          <Reveal delay={0.1} className="min-w-0 flex-[1.4_1_520px] rounded-xl bg-white p-6 shadow-[0_24px_60px_rgba(17,24,32,.08)] md:p-9">
            <div role="tablist" aria-label={tx('Partner type', 'የአጋርነት ዓይነት')} className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-paper p-1.5">
              {([['supplier', Truck, tx('Supply us', 'አቅራቢ ይሁኑ')], ['investor', Handshake, tx('Invest or partner', 'ኢንቨስት ያድርጉ ወይም አጋር ይሁኑ')]] as const).map(([id, Icon, name]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => switchTab(id)}
                  className={clsx('flex min-h-[48px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors', tab === id ? 'bg-ink text-white' : 'text-ink hover:bg-white')}>
                  <Icon className="h-4 w-4 flex-none" /><span className="text-left leading-tight">{name}</span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              {state === 'sent' ? (
                <motion.div key="ok" role="status" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4 py-10 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-teal text-white"><Check className="h-7 w-7" /></span>
                  <h3 className="font-serif text-[34px]">{tx('Thank you.', 'እናመሰግናለን።')}</h3>
                  <p className="max-w-sm text-muted">{tx('We have received your message and will contact you soon.', 'መልዕክትዎ ደርሶናል፤ በቅርቡ እናገኝዎታለን።')}</p>
                  <button type="button" onClick={() => setState('idle')} className="btn btn-line">{tx('Send another message', 'ሌላ መልዕክት ይላኩ')}</button>
                </motion.div>
              ) : (
                <motion.form key={tab} onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative grid gap-4 sm:grid-cols-2">
                  {/* Left empty by people (it is hidden); spam bots fill it in and are ignored by the server. */}
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
                  <fieldset className="field sm:col-span-2">
                    <legend className="mb-2">{tab === 'supplier' ? tx('What do you supply?', 'ምን ያቀርባሉ?') : tx('Your interest', 'ፍላጎትዎ')}</legend>
                    <div className="flex flex-wrap gap-2">
                      {options.map((o) => (
                        <button key={o.id} type="button" onClick={() => toggle(o.id)} aria-pressed={picked.includes(o.id)}
                          className={clsx('chip', picked.includes(o.id) ? 'border-ink bg-ink text-white' : 'border-[#C9D5E8] hover:border-ink')}>{am ? o.am : o.id}</button>
                      ))}
                    </div>
                  </fieldset>
                  <label className="field">{tab === 'supplier' ? tx('Company or farm / cooperative', 'ድርጅት ወይም ማኅበር') : tx('Organization', 'ድርጅት')}
                    <input className="input" name="company" required minLength={2} maxLength={120} autoComplete="organization" />
                  </label>
                  <label className="field">{tx('Your name', 'ስምዎ')}<input className="input" name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
                  <label className="field">{tx('Location / country', 'አካባቢ / አገር')}<input className="input" name="country" maxLength={60} autoComplete="country-name" placeholder={tx('Wolaita, Addis Ababa, Kenya…', 'ወላይታ፣ አዲስ አበባ…')} /></label>
                  <label className="field">{tx('Phone', 'ስልክ')}<input className="input" name="phone" type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" placeholder="+251…" /></label>
                  <label className="field sm:col-span-2">{tx('Email', 'ኢሜይል')}<input className="input" name="email" type="email" maxLength={120} autoComplete="email" /></label>
                  <label className="field sm:col-span-2">{tx('Message', 'መልዕክት')}
                    <textarea className="input" name="message" rows={3} maxLength={3000}
                      placeholder={tab === 'supplier' ? tx('Products, quantities, quality, location, prices…', 'ምርቶች፣ መጠን፣ ጥራት፣ ቦታ፣ ዋጋ…') : tx('Tell us about your organization and the partnership you have in mind…', 'ስለ ድርጅትዎና ስለሚያስቡት አጋርነት ይንገሩን…')} />
                  </label>
                  {error && <p role="alert" className="rounded-lg bg-[#FDE7E5] px-4 py-3 text-sm text-[#9B1C14] sm:col-span-2">{error}</p>}
                  <button type="submit" disabled={state === 'sending'} className="btn btn-ink sm:col-span-2">
                    {state === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Sending…', 'በመላክ ላይ…')}</>
                      : tab === 'supplier' ? tx('Send supplier details', 'የአቅራቢ መረጃ ይላኩ') : tx('Contact us about partnering', 'ስለ አጋርነት ያግኙን')}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
