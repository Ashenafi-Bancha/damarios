'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ArrowRight, Award, Check, GraduationCap, Handshake, Loader2, Search } from 'lucide-react';
import { useBlock, useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import { api } from '@/lib/api';
import { isEmail, isPhone, PHONE_PATTERN } from '@/lib/forms';

const STEPS = [
  { Icon: GraduationCap, en: ['Train', 'Hands-on training in our workshops, kitchens and salon, by working professionals.'], am: ['ስልጠና', 'በሥራ ላይ ባሉ ባለሙያዎች፣ በወርክሾፖቻችን፣ ኩሽናዎቻችን እና ሳሎናችን የተግባር ስልጠና።'] },
  { Icon: Award, en: ['Certify', 'Graduates finish with a certificate that shows what they can do.'], am: ['ማረጋገጫ', 'ምሩቃን ችሎታቸውን የሚያሳይ የምስክር ወረቀት ይዘው ያጠናቅቃሉ።'] },
  { Icon: Search, en: ['Match', 'We match each graduate’s skills with the needs of employers.'], am: ['ማዛመድ', 'የእያንዳንዱን ምሩቅ ክህሎት ከቀጣሪዎች ፍላጎት ጋር እናዛምዳለን።'] },
  { Icon: Handshake, en: ['Place', 'We connect graduates with jobs in Ethiopia and abroad, and support them through hiring.'], am: ['ምደባ', 'ምሩቃንን በኢትዮጵያ እና በውጭ አገር ከሚገኙ ሥራዎች ጋር እናገናኛለን፤ በቅጥሩ ሂደትም እንደግፋለን።'] },
];

/** Skills employers can ask for (the three training departments, plus garment production). */
const SKILLS = [
  { id: 'Garment production', am: 'የአልባሳት ምርት' },
  { id: 'Fashion design & tailoring', am: 'ፋሽን ዲዛይን እና ልብስ ስፌት' },
  { id: 'Culinary arts', am: 'የምግብ ዝግጅት' },
  { id: 'Beautification', am: 'የውበት ሙያ' },
];

/** Global Placement: how graduates are connected with jobs, and an enquiry form for employers. */
export function Placement() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const block = useBlock('placement');
  const [skills, setSkills] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  if (!block.visible) return null;

  const toggle = (id: string) => setSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === 'sending') return;
    setError('');
    const f = new FormData(e.currentTarget);
    const phone = String(f.get('phone') || '').trim();
    const email = String(f.get('email') || '').trim();
    if (!phone && !email) return setError(tx('Please give a phone number or an email address so we can reply.', 'መልስ እንድንሰጥዎ እባክዎ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ።'));
    if (phone && !isPhone(phone)) return setError(tx('Please check the phone number, e.g. +251 911 234 567.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ፤ ለምሳሌ 0911 234 567።'));
    if (email && !isEmail(email)) return setError(tx('Please check the email address.', 'እባክዎ ኢሜይሉን ያረጋግጡ።'));
    if (skills.length === 0) return setError(tx('Please choose the skills you need.', 'እባክዎ የሚፈልጉትን ክህሎት ይምረጡ።'));
    setState('sending');
    try {
      await api('/public/requests', {
        method: 'POST',
        body: {
          type: 'PLACEMENT',
          name: f.get('name'), company: f.get('company'), country: f.get('country'),
          product: skills.join(', '), quantity: f.get('quantity'), phone, email,
          message: f.get('message') || '', website: f.get('website') || '',
        },
      });
      setState('sent');
      setSkills([]);
    } catch (err) {
      setState('idle');
      const detail = err instanceof Error ? err.message : '';
      setError(am ? `መላክ አልተቻለም። እባክዎ መረጃውን ያረጋግጡ ወይም ያግኙን።${detail ? ` (${detail})` : ''}` : detail || 'Could not send. Please try again.');
    }
  }

  const input = 'min-h-[50px] w-full rounded-xl border border-[#24497A] bg-[#18212C] px-4 py-3 text-[15px] text-white placeholder:text-[#6B7480] focus:border-gold focus:outline-none';
  const field = 'flex flex-col gap-2 text-[13px] font-medium text-[#E6EEF8]';

  return (
    <section id="placement" className="section dark relative overflow-hidden bg-ink text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(96,165,250,.2),transparent_55%)]" />
      <div className="wrap relative">
        <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-gold">03 · {tx('Global placement', 'ዓለም አቀፍ የሥራ ምደባ')}</p>
            <Headline text={block.headline || tx('From skills *to careers*.', 'ከክህሎት *ወደ ሥራ*።')} />
          </div>
          <p className="lead max-w-[520px] text-muted-mist">{block.body}</p>
        </Reveal>

        {/* How it works */}
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ Icon, en, am: a }, i) => {
            const [title, text] = am ? a : en;
            return (
              <Reveal key={en[0]} delay={i * 0.06} className="h-full">
                <li className="flex h-full flex-col gap-3 rounded-[10px] border border-ink-line bg-white/[.04] p-6">
                  <span className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold text-ink"><Icon className="h-5 w-5" /></span>
                    <span className="font-serif text-3xl text-gold/70">0{i + 1}</span>
                  </span>
                  <span className="font-serif text-[26px] leading-tight">{title}</span>
                  <span className="text-sm leading-relaxed text-muted-mist">{text}</span>
                </li>
              </Reveal>
            );
          })}
        </ol>

        <div className="mt-14 flex flex-wrap items-start gap-10">
          {/* For graduates */}
          <Reveal className="flex min-w-0 flex-[1_1_320px] flex-col gap-5 rounded-xl border border-ink-line bg-white/[.03] p-7 md:p-9">
            <p className="text-xs font-semibold tracking-[.2em] text-gold">{tx('FOR GRADUATES & JOB SEEKERS', 'ለምሩቃን እና ሥራ ፈላጊዎች')}</p>
            <h3 className="font-serif text-[30px] leading-tight">{tx('Learn a skill. Get certified. Start your career.', 'ክህሎት ይማሩ። ይረጋገጡ። ሥራዎን ይጀምሩ።')}</h3>
            <p className="leading-relaxed text-muted-mist">
              {tx('Train with us in fashion design, culinary arts or beautification. When you finish, we help connect you with employers in Ethiopia and abroad.',
                'በፋሽን ዲዛይን፣ በምግብ ዝግጅት ወይም በውበት ሙያ ከእኛ ጋር ይሠልጥኑ። ሲጨርሱ በኢትዮጵያ እና በውጭ አገር ካሉ ቀጣሪዎች ጋር እንዲገናኙ እንረዳዎታለን።')}
            </p>
            <ul className="flex flex-col gap-2.5 text-[15px]">
              {(am ? ['በባለሙያዎች የተግባር ስልጠና', 'ሲጨርሱ የምስክር ወረቀት', 'ከቀጣሪዎች ጋር ትስስር'] : ['Hands-on training by professionals', 'A certificate when you finish', 'Connections with employers']).map((x) => (
                <li key={x} className="flex items-center gap-3"><Check className="h-4 w-4 flex-none text-gold" />{x}</li>
              ))}
            </ul>
            <div className="mt-1 flex flex-wrap gap-3">
              <a href="#apply" className="btn btn-gold">{tx('Apply to train', 'ለስልጠና ያመልክቱ')}</a>
              <a href="#training" className="btn btn-ghost">{tx('See courses', 'ኮርሶችን ይመልከቱ')} <ArrowRight className="h-4 w-4" /></a>
            </div>
          </Reveal>

          {/* For employers */}
          <Reveal delay={0.1} className="min-w-0 flex-[1.4_1_520px]">
            <div id="hire" className="scroll-mt-28 rounded-xl border border-ink-line bg-ink-soft p-6 md:p-9">
              <AnimatePresence mode="wait">
                {state === 'sent' ? (
                  <motion.div key="ok" role="status" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4 py-10 text-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold text-ink"><Check className="h-7 w-7" /></span>
                    <h3 className="font-serif text-4xl">{tx('Thank you.', 'እናመሰግናለን።')}</h3>
                    <p className="max-w-sm text-muted-mist">{tx('Our placement team will contact you about the skilled people you need.', 'የሥራ ምደባ ቡድናችን ስለሚፈልጓቸው ባለሙያዎች ያገኝዎታል።')}</p>
                    <button type="button" onClick={() => setState('idle')} className="btn btn-ghost">{tx('Send another request', 'ሌላ ጥያቄ ይላኩ')}</button>
                  </motion.div>
                ) : (
                  <motion.form key="f" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative grid gap-4 sm:grid-cols-2">
                    {/* Left empty by people (it is hidden); spam bots fill it in and are ignored by the server. */}
                    <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <p className="text-xs font-semibold tracking-[.2em] text-gold">{tx('FOR EMPLOYERS', 'ለቀጣሪዎች')}</p>
                      <h3 className="font-serif text-[30px] leading-tight">{tx('Hire skilled, certified people', 'የሠለጠኑ እና የተረጋገጡ ባለሙያዎችን ይቅጠሩ')}</h3>
                      <p className="text-sm text-muted-mist">{tx('Garment factories, hotels, restaurants, salons and businesses in Ethiopia and abroad.', 'በኢትዮጵያ እና በውጭ አገር ያሉ የልብስ ፋብሪካዎች፣ ሆቴሎች፣ ምግብ ቤቶች፣ የውበት ሳሎኖች እና ድርጅቶች።')}</p>
                    </div>
                    <fieldset className={clsx(field, 'sm:col-span-2')}>
                      <legend className="mb-2">{tx('Skills you need', 'የሚፈልጉት ክህሎት')}</legend>
                      <div className="flex flex-wrap gap-2">
                        {SKILLS.map((s) => (
                          <button key={s.id} type="button" onClick={() => toggle(s.id)} aria-pressed={skills.includes(s.id)}
                            className={clsx('chip', skills.includes(s.id) ? 'border-gold bg-gold text-ink' : 'border-[#2C5288] text-white hover:border-gold')}>{am ? s.am : s.id}</button>
                        ))}
                      </div>
                    </fieldset>
                    <label className={field}>{tx('Company / organization', 'ድርጅት')}<input className={input} name="company" required minLength={2} maxLength={120} autoComplete="organization" /></label>
                    <label className={field}>{tx('Your name', 'ስምዎ')}<input className={input} name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
                    <label className={field}>{tx('Country', 'አገር')}<input className={input} name="country" maxLength={60} autoComplete="country-name" placeholder={tx('Ethiopia, UAE, Saudi Arabia…', 'ኢትዮጵያ፣ ዱባይ፣ ሳዑዲ አረቢያ…')} /></label>
                    <label className={field}>{tx('How many people?', 'ስንት ሰው?')}<input className={input} name="quantity" maxLength={60} placeholder={tx('e.g. 10 tailors', 'ለምሳሌ 10 ልብስ ሰፊዎች')} /></label>
                    <label className={field}>{tx('Phone', 'ስልክ')}<input className={input} name="phone" type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" placeholder="+251…" /></label>
                    <label className={field}>{tx('Email', 'ኢሜይል')}<input className={input} name="email" type="email" maxLength={120} autoComplete="email" /></label>
                    <label className={clsx(field, 'sm:col-span-2')}>{tx('Details', 'ዝርዝር')}
                      <textarea className={input} name="message" rows={3} maxLength={3000} placeholder={tx('Positions, work location, start date, contract length…', 'የሥራ መደቦች፣ የሥራ ቦታ፣ የሚጀመርበት ቀን፣ የውል ጊዜ…')} />
                    </label>
                    {error && <p role="alert" className="rounded-lg bg-[#3A1D1B] px-4 py-3 text-sm text-[#F4A29A] sm:col-span-2">{error}</p>}
                    <p className="text-xs text-muted-dark sm:col-span-2">{tx('Please give a phone number or an email address so we can reply.', 'መልስ እንድንሰጥዎ እባክዎ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ።')}</p>
                    <button type="submit" disabled={state === 'sending'} className="btn btn-gold sm:col-span-2">
                      {state === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Sending…', 'በመላክ ላይ…')}</> : tx('Request skilled people', 'ባለሙያዎችን ይጠይቁ')}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
