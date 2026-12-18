'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Check, CheckCircle2, Circle, Copy, FileUp, Loader2, PackageSearch, X } from 'lucide-react';
import { useSite } from '../SiteContext';
import { PageHero } from '../PublicShell';
import Reveal from '../Reveal';
import { useCart } from '@/lib/cart';
import { api, uploadImage } from '@/lib/api';
import { isEmail, isPhone, PHONE_PATTERN } from '@/lib/forms';
import { etb, gcDate } from '@/lib/format';
import { CATEGORIES } from '@/lib/catalog';

const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const isAbroad = (country: string) => country !== '' && !/^(ethiopia|ኢትዮጵያ)$/i.test(country);

/** A reference number the visitor can copy, with what happens next. */
export function Reference({ code, title, children }: { code: string; title: string; children?: React.ReactNode }) {
  const { tx } = useSite();
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="flex flex-col items-center gap-5 rounded-2xl border border-ivory-line bg-white px-6 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-teal text-white"><Check className="h-7 w-7" /></span>
      <h2 className="font-serif text-4xl">{title}</h2>
      <p className="text-muted">{tx('Your reference number', 'የማጣቀሻ ቁጥርዎ')}</p>
      <button type="button" onClick={() => { navigator.clipboard?.writeText(code); setCopied(true); }} className="flex items-center gap-3 rounded-xl bg-ivory-warm px-6 py-3 font-display text-2xl tracking-wider text-ink">
        {code}<Copy className="h-4 w-4 text-muted" /><span className="sr-only">{tx('Copy', 'ቅዳ')}</span>
      </button>
      {copied && <span className="text-sm text-teal">{tx('Copied', 'ተቀድቷል')}</span>}
      {children}
    </div>
  );
}

/** Checkout: contact and delivery details, then an order reference. No card details are taken online. */
export function CheckoutPage() {
  const { tx } = useSite();
  const { lines, total, clear } = useCart();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ code: string; total: number } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const f = new FormData(e.currentTarget);
    const phone = String(f.get('phone') || '').trim();
    const email = String(f.get('email') || '').trim();
    if (!isPhone(phone)) return setError(tx('Please check the phone number, e.g. +251 911 234 567.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ።'));
    if (email && !isEmail(email)) return setError(tx('Please check the email address.', 'እባክዎ ኢሜይሉን ያረጋግጡ።'));
    setSending(true);
    try {
      const r = await api<{ code: string; total: number }>('/public/checkout', {
        method: 'POST',
        body: {
          items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, size: l.size ?? '', color: l.color ?? '' })),
          name: f.get('name'), phone, email, address: f.get('address'), city: f.get('city'), country: f.get('country') || 'Ethiopia',
          payment: f.get('payment'), note: f.get('note') || '', website: f.get('website') || '',
        },
      });
      clear();
      setDone(r);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(errText(err, tx('Could not place the order. Please try again.', 'ትዕዛዙን ማስገባት አልተቻለም። እባክዎ እንደገና ይሞክሩ።')));
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <section className="section"><div className="wrap max-w-[720px]">
        <Reference code={done.code} title={tx('Thank you for your order.', 'ስለ ትዕዛዝዎ እናመሰግናለን።')}>
          <p className="max-w-md text-muted">{tx(`Total ${etb(done.total)}. Our sales team will call you to confirm delivery and payment. Follow the order with this number and your phone.`, `ድምር ${etb(done.total)}። የሽያጭ ቡድናችን ማድረሻውን እና ክፍያውን ለማረጋገጥ ይደውልልዎታል።`)}</p>
          <div className="flex flex-wrap justify-center gap-3"><Link href={`/track?ref=${done.code}`} className="btn btn-ink">{tx('Track this order', 'ይህን ትዕዛዝ ይከታተሉ')}</Link><Link href="/products" className="btn btn-line">{tx('Keep shopping', 'ግዢ ይቀጥሉ')}</Link></div>
        </Reference>
      </div></section>
    );
  }
  if (!lines.length) {
    return <section className="section"><div className="wrap flex flex-col items-start gap-5"><h1 className="h2">{tx('Your cart is empty.', 'ጋሪዎ ባዶ ነው።')}</h1><Link href="/products" className="btn btn-ink">{tx('Explore products', 'ምርቶችን ይመልከቱ')}</Link></div></section>;
  }

  return (
    <section className="section pt-10 md:pt-14">
      <div className="wrap grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <form onSubmit={submit} className="relative grid gap-4 sm:grid-cols-2">
          <h1 className="h2 mb-2 sm:col-span-2">{tx('Checkout', 'ክፍያ')}</h1>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
          <label className="field">{tx('Full name', 'ሙሉ ስም')}<input className="input" name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
          <label className="field">{tx('Phone', 'ስልክ')}<input className="input" name="phone" required type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" placeholder="+251…" /></label>
          <label className="field sm:col-span-2">{tx('Email (optional)', 'ኢሜይል (አማራጭ)')}<input className="input" name="email" type="email" maxLength={120} autoComplete="email" /></label>
          <label className="field sm:col-span-2">{tx('Delivery address', 'የማድረሻ አድራሻ')}<input className="input" name="address" required minLength={5} maxLength={300} autoComplete="street-address" placeholder={tx('Area, street, house or landmark', 'ሰፈር፣ መንገድ፣ ቤት ወይም መለያ')} /></label>
          <label className="field">{tx('City', 'ከተማ')}<input className="input" name="city" required minLength={2} maxLength={80} defaultValue="Wolaita Sodo" autoComplete="address-level2" /></label>
          <label className="field">{tx('Country', 'አገር')}<input className="input" name="country" maxLength={60} defaultValue="Ethiopia" autoComplete="country-name" /></label>
          <fieldset className="field sm:col-span-2">
            <legend className="mb-2">{tx('How would you like to pay?', 'እንዴት መክፈል ይፈልጋሉ?')}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([['ON_DELIVERY', tx('Cash on delivery', 'ሲደርስ በጥሬ ገንዘብ')], ['TELEBIRR', 'telebirr'], ['CBE_BIRR', 'CBE Birr'], ['BANK', tx('Bank transfer', 'የባንክ ዝውውር')]] as const).map(([v, label], i) => (
                <label key={v} className="flex min-h-[50px] cursor-pointer items-center gap-3 rounded-xl border border-[#C9D5E8] bg-white px-4 font-normal has-[:checked]:border-teal has-[:checked]:bg-ivory-warm">
                  <input type="radio" name="payment" value={v} defaultChecked={i === 0} className="accent-[#0051A1]" />{label}
                </label>
              ))}
            </div>
            <span className="mt-2 text-xs font-normal text-muted">{tx('We confirm the total and payment details by phone. No card or account details are asked for on this site.', 'ድምሩን እና የክፍያ ዝርዝሩን በስልክ እናረጋግጣለን። በዚህ ድረ ገጽ የካርድ ወይም የሂሳብ ቁጥር አይጠየቅም።')}</span>
          </fieldset>
          <label className="field sm:col-span-2">{tx('Note (optional)', 'ማስታወሻ (አማራጭ)')}<textarea className="input" name="note" rows={3} maxLength={1000} /></label>
          {error && <p role="alert" className="rounded-lg bg-[#FDECEA] px-4 py-3 text-sm text-[#8A1F17] sm:col-span-2">{error}</p>}
          <button type="submit" disabled={sending} className="btn btn-ink sm:col-span-2">{sending ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Placing order…', 'በማስገባት ላይ…')}</> : tx(`Place order · ${etb(total)}`, `ትዕዛዝ አስገባ · ${etb(total)}`)}</button>
        </form>
        <aside className="h-fit rounded-2xl bg-ivory-warm p-6">
          <h2 className="mb-4 font-serif text-2xl">{tx('Order summary', 'የትዕዛዝ ማጠቃለያ')}</h2>
          <ul className="flex flex-col gap-3 text-sm">
            {lines.map((l) => <li key={`${l.productId}-${l.size}-${l.color}`} className="flex justify-between gap-3"><span>{l.quantity} × {l.name}<span className="block text-muted">{[l.size, l.color].filter(Boolean).join(' · ')}</span></span><span className="font-semibold">{etb(l.price * l.quantity)}</span></li>)}
          </ul>
          <div className="mt-5 flex justify-between border-t border-ivory-line pt-4 text-lg"><span>{tx('Total', 'ድምር')}</span><span className="font-semibold">{etb(total)}</span></div>
        </aside>
      </div>
    </section>
  );
}

const ORG_TYPES = ['Hotel / hospitality', 'School', 'Health', 'Bank / office', 'NGO', 'Government', 'Factory / industry', 'Event', 'Retailer', 'Wholesale buyer', 'International buyer', 'Individual', 'Other'];

/** Custom and bulk orders: a detailed brief, with logo and reference files, answered with a quotation. */
export function CustomOrderPage() {
  const { tx } = useSite();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [logo, setLogo] = useState('');
  const [uploading, setUploading] = useState(false);
  const [preset, setPreset] = useState({ product: '', quantity: '' });

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setPreset({ product: p.get('product') ?? '', quantity: p.get('quantity') ?? '' });
  }, []);

  async function upload(e: React.ChangeEvent<HTMLInputElement>, kind: 'logo' | 'file') {
    const list = Array.from(e.target.files ?? []).slice(0, kind === 'logo' ? 1 : 4 - files.length);
    e.target.value = '';
    if (!list.length) return;
    setUploading(true); setError('');
    try {
      for (const f of list) {
        const url = await uploadImage(f, 'public');
        if (kind === 'logo') setLogo(url); else setFiles((x) => [...x, url].slice(0, 4));
      }
    } catch (err) {
      setError(errText(err, tx('Could not upload the file. Photos up to 5 MB (JPG, PNG or WebP).', 'ፋይሉን መጫን አልተቻለም። እስከ 5 ሜባ ፎቶ (JPG፣ PNG ወይም WebP)።')));
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) || '').trim();
    const phone = g('phone'); const email = g('email'); const country = g('country');
    if (!phone && !email) return setError(tx('Please give a phone number or an email address so we can reply.', 'መልስ እንድንሰጥዎ ስልክ ወይም ኢሜይል ያስገቡ።'));
    if (phone && !isPhone(phone)) return setError(tx('Please check the phone number.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ።'));
    if (email && !isEmail(email)) return setError(tx('Please check the email address.', 'እባክዎ ኢሜይሉን ያረጋግጡ።'));
    setSending(true);
    try {
      const r = await api<{ code: string }>('/public/requests', {
        method: 'POST',
        body: {
          type: isAbroad(country) ? 'EXPORT' : 'PRODUCTION',
          name: g('name'), company: g('company'), phone, email, country, organizationType: g('organizationType'),
          product: g('garmentType').slice(0, 60), quantity: g('quantity'), neededBy: g('neededBy'), budget: g('budget'),
          currency: isAbroad(country) ? 'USD' : 'ETB',
          message: g('description') + (g('instructions') ? `\n\nSpecial instructions: ${g('instructions')}` : ''),
          attachmentUrl: logo || undefined, attachments: files,
          details: { garmentType: g('garmentType'), sizes: g('sizes'), colors: g('colors'), fabric: g('fabric'), branding: g('branding'), deliveryLocation: g('deliveryLocation'), expectedDelivery: g('neededBy') },
          website: g('website'),
        },
      });
      setCode(r.code);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(errText(err, tx('Could not send. Please try again.', 'መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።')));
    } finally {
      setSending(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const steps: [string, string][] = [
    [tx('Send your brief', 'ፍላጎትዎን ይላኩ'), tx('Garment, quantity, sizes, colors, logo and delivery date. You get a reference number at once.', 'ልብሱን፣ ብዛቱን፣ መጠኖችን፣ ቀለሞችን፣ ዓርማውን እና ቀኑን። ወዲያውኑ ቁጥር ያገኛሉ።')],
    [tx('Receive a quotation', 'የዋጋ ማቅረቢያ ይቀበሉ'), tx('Usually within 2 working days, with prices, lead time and terms. Approve it online.', 'በአብዛኛው በ2 የሥራ ቀናት፣ ከዋጋ፣ ከጊዜ እና ከውል ጋር። በመስመር ላይ ያጽድቁት።')],
    [tx('Sample and production', 'ናሙና እና ምርት'), tx('We confirm a sample, then cut, sew, inspect and pack. Follow every stage.', 'ናሙና እናረጋግጣለን፣ ከዚያ እንቆርጣለን፣ እንሰፋለን፣ እንፈትሻለን እና እናሽጋለን።')],
    [tx('Delivery', 'ርክክብ'), tx('Delivered with a delivery note and invoice, sorted by size or department.', 'ከማስረከቢያ ሰነድ እና ደረሰኝ ጋር፣ በመጠን ወይም በክፍል ተለይቶ ይደርሳል።')],
  ];
  return (
    <>
      <PageHero eyebrow={tx('Custom & bulk orders', 'ልዩ እና ጅምላ ትዕዛዝ')} image="/images/damarios-garment-production-center02.jpg"
        title={tx('Tell us what you need. We’ll send a quotation.', 'የሚፈልጉትን ይንገሩን። ዋጋ እንልክልዎታለን።')}
        body={tx('Uniforms for hotels, schools, hospitals and offices, branded garments for events and campaigns, private-label production for retailers and export buyers.', 'ለሆቴሎች፣ ለትምህርት ቤቶች፣ ለሆስፒታሎች እና ለቢሮዎች ዩኒፎርም፣ ለዝግጅቶች ዓርማ ያላቸው ልብሶች፣ ለቸርቻሪዎች እና ለላኪዎች በስማቸው ማምረት።')} />
      <section id="enquiry" className="section pt-12">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_2fr]">
          <Reveal className="flex flex-col gap-6">
            <h2 className="font-serif text-3xl">{tx('How it works', 'እንዴት ይሠራል')}</h2>
            <ol className="flex flex-col gap-5">
              {steps.map(([h, d], i) => (
                <li key={h} className="flex gap-4"><span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-ink font-display text-sm text-white">{i + 1}</span><span><span className="block font-semibold">{h}</span><span className="text-[15px] text-muted">{d}</span></span></li>
              ))}
            </ol>
            <p className="rounded-xl bg-ivory-warm p-4 text-sm text-muted">{tx('Already sent a request? ', 'ቀደም ብለው ጠይቀዋል? ')}<Link href="/track" className="font-semibold text-teal underline underline-offset-4">{tx('Track it here', 'እዚህ ይከታተሉ')}</Link></p>
          </Reveal>
          <div>
            {code ? (
              <Reference code={code} title={tx('Request received.', 'ጥያቄዎ ደርሷል።')}>
                <p className="max-w-md text-muted">{tx('Our sales team will prepare your quotation and contact you. Keep this number to follow your request.', 'የሽያጭ ቡድናችን የዋጋ ማቅረቢያ አዘጋጅቶ ያገኝዎታል። ጥያቄዎን ለመከታተል ይህን ቁጥር ይያዙ።')}</p>
                <div className="flex flex-wrap justify-center gap-3"><Link href={`/track?ref=${code}`} className="btn btn-ink">{tx('Track my request', 'ጥያቄዬን ይከታተሉ')}</Link><button type="button" onClick={() => { setCode(''); setFiles([]); setLogo(''); }} className="btn btn-line">{tx('Send another', 'ሌላ ይላኩ')}</button></div>
              </Reference>
            ) : (
              <form onSubmit={submit} className="relative grid gap-4 rounded-2xl border border-ivory-line bg-white p-5 sm:grid-cols-2 md:p-8">
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
                <p className="eyebrow text-teal sm:col-span-2">{tx('1 · About you', '1 · ስለ እርስዎ')}</p>
                <label className="field">{tx('Company / organization', 'ድርጅት')}<input className="input" name="company" maxLength={120} autoComplete="organization" /></label>
                <label className="field">{tx('Contact person *', 'የሚገናኙት ሰው *')}<input className="input" name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
                <label className="field">{tx('Phone', 'ስልክ')}<input className="input" name="phone" type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" placeholder="+251…" /></label>
                <label className="field">{tx('Email', 'ኢሜይል')}<input className="input" name="email" type="email" maxLength={120} autoComplete="email" /></label>
                <label className="field">{tx('Country', 'አገር')}<input className="input" name="country" maxLength={60} defaultValue="Ethiopia" autoComplete="country-name" /></label>
                <label className="field">{tx('Organization type', 'የድርጅት ዓይነት')}<select className="input" name="organizationType" defaultValue=""><option value="">—</option>{ORG_TYPES.map((o) => <option key={o}>{o}</option>)}</select></label>

                <p className="eyebrow mt-4 text-teal sm:col-span-2">{tx('2 · The garments', '2 · ልብሶቹ')}</p>
                <label className="field">{tx('Garment type *', 'የልብስ ዓይነት *')}<input className="input" name="garmentType" required minLength={2} maxLength={80} list="garment-types" defaultValue={preset.product} key={`g${preset.product}`} placeholder={tx('e.g. Hotel uniforms', 'ለምሳሌ የሆቴል ዩኒፎርም')} /></label>
                <datalist id="garment-types">{[...CATEGORIES.map((c) => c.id), 'Hotel & hospitality uniforms', 'Medical scrubs', 'Branded T-shirts', 'Corporate shirts', 'Chef jackets & aprons', 'Private-label manufacturing'].map((c) => <option key={c} value={c} />)}</datalist>
                <label className="field">{tx('Quantity *', 'ብዛት *')}<input className="input" name="quantity" required maxLength={120} defaultValue={preset.quantity} key={`q${preset.quantity}`} placeholder={tx('e.g. 500 sets', 'ለምሳሌ 500 ስብስብ')} /></label>
                <label className="field sm:col-span-2">{tx('Description *', 'መግለጫ *')}<textarea className="input" name="description" required minLength={10} rows={4} maxLength={2400} placeholder={tx('Style, use, departments, anything we should know', 'ቅጡ፣ አጠቃቀሙ፣ ክፍሎቹ፣ ማወቅ ያለብን ነገር')} /></label>
                <label className="field">{tx('Sizes needed', 'የሚያስፈልጉ መጠኖች')}<input className="input" name="sizes" maxLength={300} placeholder="S 60, M 120, L 90, XL 30" /></label>
                <label className="field">{tx('Colors', 'ቀለሞች')}<input className="input" name="colors" maxLength={120} placeholder={tx('Navy, white…', 'ሰማያዊ፣ ነጭ…')} /></label>
                <label className="field">{tx('Fabric preference', 'የጨርቅ ምርጫ')}<input className="input" name="fabric" maxLength={120} placeholder={tx('Cotton, poly-cotton, not sure…', 'ጥጥ፣ ቅይጥ፣ እርግጠኛ አይደለሁም…')} /></label>
                <label className="field">{tx('Branding / logo', 'ዓርማ')}<input className="input" name="branding" maxLength={300} placeholder={tx('Embroidery on left chest, print on back…', 'በግራ ደረት ጥልፍ፣ በጀርባ ህትመት…')} /></label>

                <p className="eyebrow mt-4 text-teal sm:col-span-2">{tx('3 · Delivery', '3 · ማድረስ')}</p>
                <label className="field">{tx('Delivery date needed', 'የሚያስፈልግበት ቀን')}<input className="input" name="neededBy" type="date" min={today} /></label>
                <label className="field">{tx('Delivery location', 'የማድረሻ ቦታ')}<input className="input" name="deliveryLocation" maxLength={200} /></label>
                <label className="field">{tx('Budget (optional)', 'በጀት (አማራጭ)')}<input className="input" name="budget" maxLength={60} /></label>
                <label className="field">{tx('Special instructions', 'ልዩ መመሪያ')}<input className="input" name="instructions" maxLength={500} /></label>

                <p className="eyebrow mt-4 text-teal sm:col-span-2">{tx('4 · Files', '4 · ፋይሎች')}</p>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <div className="flex flex-wrap gap-3">
                    <label className={clsx('btn btn-line min-h-[46px] cursor-pointer', uploading && 'opacity-60')}><FileUp className="h-4 w-4" />{logo ? tx('Logo added', 'ዓርማ ተጨምሯል') : tx('Upload logo', 'ዓርማ ይጫኑ')}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => upload(e, 'logo')} /></label>
                    <label className={clsx('btn btn-line min-h-[46px] cursor-pointer', (uploading || files.length >= 4) && 'opacity-60')}><FileUp className="h-4 w-4" />{tx('Add design or reference photos', 'የዲዛይን ወይም የማሳያ ፎቶ ይጨምሩ')}<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading || files.length >= 4} onChange={(e) => upload(e, 'file')} /></label>
                    {uploading && <Loader2 className="h-5 w-5 animate-spin self-center text-teal" />}
                  </div>
                  {(logo || files.length > 0) && (
                    <ul className="flex flex-wrap gap-3">
                      {[logo, ...files].filter(Boolean).map((u) => (
                        <li key={u} className="relative h-20 w-20 overflow-hidden rounded-lg border border-ivory-line">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={u} alt="" className="h-full w-full object-cover" />
                          <button type="button" onClick={() => (u === logo ? setLogo('') : setFiles((x) => x.filter((y) => y !== u)))} aria-label={tx('Remove file', 'ፋይሉን አስወግድ')} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"><X className="h-3 w-3" /></button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <span className="text-xs text-muted">{tx('Photos or scans: JPG, PNG or WebP, up to 5 MB each, up to 5 files. You can also send files later by email or Telegram.', 'ፎቶ ወይም ስካን፡ JPG፣ PNG ወይም WebP፣ እያንዳንዱ እስከ 5 ሜባ፣ እስከ 5 ፋይሎች።')}</span>
                </div>
                {error && <p role="alert" className="rounded-lg bg-[#FDECEA] px-4 py-3 text-sm text-[#8A1F17] sm:col-span-2">{error}</p>}
                <button type="submit" disabled={sending || uploading} className="btn btn-ink mt-2 sm:col-span-2">{sending ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Sending…', 'በመላክ ላይ…')}</> : tx('Request a quotation', 'ዋጋ ይጠይቁ')}</button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

interface TrackResult {
  kind: 'order' | 'inquiry' | 'application' | 'quotation'; ref: string; title: string; status: string; steps?: string[]; quantity?: number; dueDate?: string | null; createdAt?: string;
  production?: { pieces: number; done: number } | null; shipments?: { code: string; status: string; carrier?: string | null; dispatchedAt?: string | null; deliveredAt?: string | null }[];
  timeline?: { text: string; at: string }[]; quotations?: { code: string; status: string; token: string }[]; order?: { code: string; stage: string } | null; token?: string; validUntil?: string;
}

export const STATUS_LABEL: Record<string, [string, string]> = {
  NEW: ['Received', 'ደርሷል'], CONFIRMED: ['Confirmed', 'ተረጋግጧል'], IN_PRODUCTION: ['In production', 'በምርት ላይ'], QUALITY_CHECK: ['Quality check', 'የጥራት ፍተሻ'],
  READY: ['Ready', 'ዝግጁ'], DISPATCHED: ['On the way', 'በመንገድ ላይ'], DELIVERED: ['Delivered', 'ደርሷል'], CANCELLED: ['Cancelled', 'ተሰርዟል'], QUOTED: ['Quoted', 'ዋጋ ተሰጥቷል'],
  CONTACTED: ['Being reviewed', 'በመታየት ላይ'], CONVERTED: ['Order confirmed', 'ትዕዛዝ ተረጋግጧል'], CLOSED: ['Closed', 'ተዘግቷል'], ACCEPTED: ['Accepted', 'ተቀባይነት አግኝቷል'], REJECTED: ['Not accepted', 'ተቀባይነት አላገኘም'],
  SENT: ['Waiting for your answer', 'መልስዎን በመጠበቅ ላይ'], APPROVED: ['Approved', 'ጸድቋል'], EXPIRED: ['Expired', 'ጊዜው አልፎበታል'], PACKED: ['Packed', 'ታሽጓል'], RETURNED: ['Returned', 'ተመልሷል'],
  ISSUED: ['Due', 'የሚከፈል'], PAID: ['Paid', 'ተከፍሏል'], VOID: ['Cancelled', 'ተሰርዟል'], COMPLETED: ['Completed', 'ተጠናቋል'], ENROLLED: ['Enrolled', 'ተመዝግቧል'], DROPPED: ['Withdrawn', 'አቋርጧል'],
};

/** Track an order, inquiry, quotation or application, and check a certificate. */
export function TrackPage() {
  const { tx, lang } = useSite();
  const am = lang === 'am';
  const label = (s: string) => (STATUS_LABEL[s] ? STATUS_LABEL[s][am ? 1 : 0] : s.replace(/_/g, ' ').toLowerCase());
  const [tab, setTab] = useState<'track' | 'certificate'>('track');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [res, setRes] = useState<TrackResult | null>(null);
  const [cert, setCert] = useState<{ certificateNo: string; name: string; course: string; duration: string; date: string; result?: string } | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('ref')) setRef(p.get('ref')!);
    if (p.get('tab') === 'certificate') setTab('certificate');
  }, []);

  async function track(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(''); setRes(null);
    try {
      setRes(await api<TrackResult>(`/public/track?ref=${encodeURIComponent(String(f.get('ref')))}&contact=${encodeURIComponent(String(f.get('contact')))}`));
    } catch (err) { setError(errText(err, tx('Not found.', 'አልተገኘም።'))); } finally { setBusy(false); }
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(''); setCert(null);
    try { setCert(await api(`/public/certificates/${encodeURIComponent(String(f.get('no')).trim())}`)); } catch (err) { setError(errText(err, tx('No certificate with this number.', 'በዚህ ቁጥር ሰርተፊኬት የለም።'))); } finally { setBusy(false); }
  }

  const steps = res?.steps ?? [];
  const at = res ? steps.indexOf(res.status) : -1;
  return (
    <>
      <PageHero eyebrow={tx('Track', 'ይከታተሉ')} title={tx('Where is my order?', 'ትዕዛዜ የት ደረሰ?')} body={tx('Enter the reference number you received (DM-, INQ-, QT- or APP-) and the phone number or email you used.', 'የተቀበሉትን ቁጥር (DM-፣ INQ-፣ QT- ወይም APP-) እና የተጠቀሙበትን ስልክ ወይም ኢሜይል ያስገቡ።')} />
      <section className="section pt-10">
        <div className="wrap max-w-[860px]">
          <div role="tablist" className="mb-6 flex flex-wrap gap-2">
            <button type="button" role="tab" aria-selected={tab === 'track'} onClick={() => { setTab('track'); setError(''); }} className={clsx('chip inline-flex items-center gap-2', tab === 'track' ? 'border-ink bg-ink text-white' : 'border-ivory-line bg-white')}><PackageSearch className="h-4 w-4" />{tx('Order or request', 'ትዕዛዝ ወይም ጥያቄ')}</button>
            <button type="button" role="tab" aria-selected={tab === 'certificate'} onClick={() => { setTab('certificate'); setError(''); }} className={clsx('chip', tab === 'certificate' ? 'border-ink bg-ink text-white' : 'border-ivory-line bg-white')}>{tx('Verify a certificate', 'ሰርተፊኬት ያረጋግጡ')}</button>
          </div>
          {tab === 'track' ? (
            <form onSubmit={track} className="grid gap-3 rounded-2xl border border-ivory-line bg-white p-5 sm:grid-cols-[1fr_1fr_auto] md:p-6">
              <label className="field">{tx('Reference', 'ቁጥር')}<input className="input uppercase" name="ref" required minLength={4} maxLength={40} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="DM-0101" /></label>
              <label className="field">{tx('Phone or email', 'ስልክ ወይም ኢሜይል')}<input className="input" name="contact" required minLength={5} maxLength={120} placeholder="+251…" /></label>
              <button type="submit" disabled={busy} className="btn btn-ink self-end">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tx('Track', 'ይከታተሉ')}</button>
            </form>
          ) : (
            <form onSubmit={verify} className="grid gap-3 rounded-2xl border border-ivory-line bg-white p-5 sm:grid-cols-[1fr_auto] md:p-6">
              <label className="field">{tx('Certificate number', 'የሰርተፊኬት ቁጥር')}<input className="input uppercase" name="no" required minLength={4} maxLength={40} placeholder="DM-C2026-0001" /></label>
              <button type="submit" disabled={busy} className="btn btn-ink self-end">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tx('Verify', 'አረጋግጥ')}</button>
            </form>
          )}
          {error && <p role="alert" className="mt-4 rounded-lg bg-[#FDECEA] px-4 py-3 text-sm text-[#8A1F17]">{error}</p>}
          {cert && tab === 'certificate' && (
            <div role="status" className="mt-6 flex gap-4 rounded-2xl border border-[#BFE3CD] bg-[#F1FAF4] p-6">
              <CheckCircle2 className="h-8 w-8 flex-none text-[#17643A]" />
              <div><p className="font-semibold text-[#17643A]">{tx('Genuine Damario’s certificate', 'ትክክለኛ የዳማሪዮስ ሰርተፊኬት')}</p>
                <p className="mt-1 font-serif text-2xl">{cert.name}</p>
                <p className="text-muted">{cert.course} · {cert.duration}{cert.result ? ` · ${cert.result}` : ''}</p>
                <p className="text-sm text-muted">{cert.certificateNo}{cert.date ? ` · ${gcDate(cert.date)}` : ''}</p></div>
            </div>
          )}
          {res && tab === 'track' && (
            <div className="mt-6 flex flex-col gap-6 rounded-2xl border border-ivory-line bg-white p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-sm text-muted">{res.ref}</p><h2 className="font-serif text-3xl">{res.title}</h2></div>
                <span className="rounded-full bg-ivory-warm px-3 py-1.5 text-sm font-semibold text-teal">{label(res.status)}</span>
              </div>
              {steps.length > 0 && (
                <ol className="grid gap-3 sm:grid-cols-7">
                  {steps.map((s, i) => (
                    <li key={s} className="flex items-center gap-2 sm:flex-col sm:text-center">
                      {i <= at ? <CheckCircle2 className="h-6 w-6 text-teal" /> : <Circle className="h-6 w-6 text-[#C9D5E8]" />}
                      <span className={clsx('text-sm', i <= at ? 'font-semibold text-ink' : 'text-muted')}>{label(s)}</span>
                    </li>
                  ))}
                </ol>
              )}
              {res.production && <div><div className="mb-1 flex justify-between text-sm"><span>{tx('Production', 'ምርት')}</span><span>{res.production.done} / {res.production.pieces}</span></div><div className="h-2 rounded-full bg-ivory-warm"><div className="h-2 rounded-full bg-teal" style={{ width: `${Math.round((res.production.done / Math.max(1, res.production.pieces)) * 100)}%` }} /></div></div>}
              {res.dueDate && <p className="text-sm text-muted">{tx('Planned delivery', 'የታቀደ ርክክብ')}: {gcDate(res.dueDate)}</p>}
              {res.shipments?.map((s) => <p key={s.code} className="text-sm">{s.code} · {label(s.status)}{s.carrier ? ` · ${s.carrier}` : ''}{s.deliveredAt ? ` · ${gcDate(s.deliveredAt)}` : s.dispatchedAt ? ` · ${gcDate(s.dispatchedAt)}` : ''}</p>)}
              {res.kind === 'quotation' && res.token && <Link href={`/quote/${res.token}`} className="btn btn-ink self-start">{tx('Open the quotation', 'የዋጋ ማቅረቢያውን ይክፈቱ')}</Link>}
              {res.quotations?.map((q) => <Link key={q.code} href={`/quote/${q.token}`} className="font-semibold text-teal underline underline-offset-4">{tx(`Quotation ${q.code} · ${label(q.status)}`, `የዋጋ ማቅረቢያ ${q.code} · ${label(q.status)}`)}</Link>)}
              {res.order && <p className="text-sm">{tx('Order', 'ትዕዛዝ')} {res.order.code} · {label(res.order.stage)}</p>}
              {res.timeline && res.timeline.length > 0 && (
                <ul className="flex flex-col gap-3 border-l-2 border-ivory-line pl-5">
                  {[...res.timeline].reverse().map((t, i) => <li key={i} className="text-sm"><span className="block text-xs text-muted">{gcDate(t.at)}</span>{t.text}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export interface Quote { id?: string; code: string; title: string; status: string; validUntil: string; leadDays: number; terms?: string | null; notes?: string | null; createdAt: string; customer?: { name: string }; lines: { description: string; quantity: number; unitPrice: string | number }[]; subtotal: number; discount: number; tax: number; total: number; order?: { code: string } | null }

/** The body of a quotation: lines and totals. */
export function QuoteTable({ q }: { q: Quote }) {
  const { tx } = useSite();
  return (
    <>
      <div className="overflow-x-auto">
        <table className="mt-6 w-full min-w-[520px] text-sm">
          <thead><tr className="text-left text-muted"><th className="pb-2 font-semibold">{tx('Item', 'ዕቃ')}</th><th className="pb-2 text-right font-semibold">{tx('Qty', 'ብዛት')}</th><th className="pb-2 text-right font-semibold">{tx('Unit price', 'የአንዱ ዋጋ')}</th><th className="pb-2 text-right font-semibold">{tx('Amount', 'መጠን')}</th></tr></thead>
          <tbody>{q.lines.map((l, i) => <tr key={i} className="border-t border-ivory-line"><td className="py-3 pr-3">{l.description}</td><td className="py-3 text-right">{l.quantity}</td><td className="py-3 text-right">{etb(l.unitPrice)}</td><td className="py-3 text-right font-semibold">{etb(Number(l.unitPrice) * l.quantity)}</td></tr>)}</tbody>
        </table>
      </div>
      <dl className="ml-auto mt-4 flex max-w-[320px] flex-col gap-1.5 text-sm">
        <div className="flex justify-between"><dt>{tx('Subtotal', 'ንዑስ ድምር')}</dt><dd>{etb(q.subtotal)}</dd></div>
        {q.discount > 0 && <div className="flex justify-between"><dt>{tx('Discount', 'ቅናሽ')}</dt><dd>− {etb(q.discount)}</dd></div>}
        <div className="flex justify-between"><dt>{tx('VAT', 'ተ.እ.ታ')}</dt><dd>{etb(q.tax)}</dd></div>
        <div className="flex justify-between border-t border-ivory-line pt-2 text-lg font-semibold"><dt>{tx('Total', 'ድምር')}</dt><dd>{etb(q.total)}</dd></div>
      </dl>
      {q.terms && <p className="mt-6 whitespace-pre-line rounded-xl bg-ivory-warm p-4 text-sm text-muted"><span className="font-semibold text-ink">{tx('Terms', 'ውሎች')}: </span>{q.terms}</p>}
    </>
  );
}

/** A quotation sent to a customer: read it, then approve or decline. */
export function QuotePage({ token }: { token: string }) {
  const { tx } = useSite();
  const [q, setQ] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Quote>(`/public/quotations/${encodeURIComponent(token)}`).then(setQ).catch((e) => setError(errText(e, 'Not found'))); }, [token]);

  async function decide(decision: 'APPROVED' | 'REJECTED', form: HTMLFormElement) {
    const f = new FormData(form);
    if (!String(f.get('name') || '').trim()) return setError(tx('Please write your name.', 'እባክዎ ስምዎን ይጻፉ።'));
    setBusy(true); setError('');
    try {
      await api(`/public/quotations/${encodeURIComponent(token)}/decision`, { method: 'POST', body: { decision, name: f.get('name'), note: f.get('note') || '' } });
      setQ(await api<Quote>(`/public/quotations/${encodeURIComponent(token)}`));
    } catch (err) { setError(errText(err, tx('Could not save your answer.', 'መልስዎን ማስቀመጥ አልተቻለም።'))); } finally { setBusy(false); }
  }

  if (error && !q) return <section className="section"><div className="wrap"><h1 className="h2">{error}</h1></div></section>;
  if (!q) return <section className="section"><div className="wrap"><Loader2 className="h-6 w-6 animate-spin text-teal" /></div></section>;
  return (
    <section className="section pt-10">
      <div className="wrap max-w-[900px]">
        <div className="rounded-2xl border border-ivory-line bg-white p-6 md:p-10">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ivory-line pb-6">
            <div><p className="eyebrow text-teal">{tx('Quotation', 'የዋጋ ማቅረቢያ')} · {q.code}</p><h1 className="font-serif text-4xl">{q.title}</h1>{q.customer && <p className="mt-1 text-muted">{tx('For', 'ለ')} {q.customer.name}</p>}</div>
            <div className="text-sm text-muted sm:text-right"><p>{tx('Date', 'ቀን')}: {gcDate(q.createdAt)}</p><p>{tx('Valid until', 'የሚያገለግልበት')}: {gcDate(q.validUntil)}</p><p>{tx('Lead time', 'የምርት ጊዜ')}: {tx(`${q.leadDays} days`, `${q.leadDays} ቀናት`)}</p></div>
          </div>
          <QuoteTable q={q} />
          <div className="mt-8 border-t border-ivory-line pt-6">
            {q.status !== 'SENT' ? (
              <p role="status" className="flex items-center gap-3 text-lg"><CheckCircle2 className="h-6 w-6 flex-none text-teal" />
                {q.status === 'APPROVED' ? tx(`Approved. Your order ${q.order?.code ?? ''} is confirmed and goes to production planning.`, `ጸድቋል። ትዕዛዝዎ ${q.order?.code ?? ''} ተረጋግጧል።`) : q.status === 'REJECTED' ? tx('You declined this quotation. Our sales team may contact you with a new offer.', 'ይህን የዋጋ ማቅረቢያ አልተቀበሉም።') : tx('This quotation is no longer open.', 'ይህ የዋጋ ማቅረቢያ ከአሁን በኋላ ክፍት አይደለም።')}
              </p>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); decide('APPROVED', e.currentTarget); }} className="grid gap-3 sm:grid-cols-2">
                <label className="field">{tx('Your name', 'ስምዎ')}<input className="input" name="name" required minLength={2} maxLength={120} /></label>
                <label className="field">{tx('Note (optional)', 'ማስታወሻ (አማራጭ)')}<input className="input" name="note" maxLength={500} /></label>
                {error && <p role="alert" className="text-sm text-[#8A1F17] sm:col-span-2">{error}</p>}
                <button type="submit" disabled={busy} className="btn btn-ink">{tx('Approve quotation', 'የዋጋ ማቅረቢያውን አጽድቅ')}</button>
                <button type="button" disabled={busy} onClick={(e) => decide('REJECTED', e.currentTarget.form!)} className="btn btn-line">{tx('Decline', 'አልቀበልም')}</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
