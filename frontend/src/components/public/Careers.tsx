'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { BriefcaseBusiness, Check, Loader2, Paperclip, X } from 'lucide-react';
import { useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';
import { api, uploadImage } from '@/lib/api';
import { isPhone, PHONE_PATTERN } from '@/lib/forms';
import type { JobPost } from '@/lib/types';

/** One open position: title, type and description (long descriptions fold, with "Read more"). */
function JobCard({ job, onApply }: { job: JobPost; onApply: () => void }) {
  const { tx } = useSite();
  const [open, setOpen] = useState(false);
  const long = job.description.length > 220;
  return (
    <article className="flex h-full flex-col gap-3 rounded-[10px] border border-ivory-line bg-white p-6 md:p-7">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-teal-tint text-teal"><BriefcaseBusiness className="h-5 w-5" /></span>
        <span className="rounded-full bg-[#ECF1F8] px-3 py-1 text-xs font-semibold text-ink">{job.kind}</span>
      </div>
      <h3 className="font-serif text-[26px] font-medium leading-tight md:text-[28px]">{job.title}</h3>
      {job.description && (
        <p className={clsx('whitespace-pre-line text-[15px] leading-relaxed text-muted', !open && long && 'line-clamp-4')}>{job.description}</p>
      )}
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="self-start text-sm font-semibold text-teal">
          {open ? tx('Show less', 'ያሳንሱ') : tx('Read more', 'ተጨማሪ ያንብቡ')}
        </button>
      )}
      <button type="button" onClick={onApply} className="btn btn-ink mt-auto self-start">{tx('Apply for this job', 'ለዚህ ሥራ ያመልክቱ')}</button>
    </article>
  );
}

/** Careers: open jobs from the admin's Recruitment page, and an application form. Hidden when no job is open. */
export function Careers() {
  const { site, tx, lang } = useSite();
  const jobs = site.jobs;
  const [jobId, setJobId] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [cv, setCv] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  if (jobs.length === 0) return null;

  function applyFor(id: string) {
    setJobId(id);
    setState('idle');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function attach(file: File | undefined) {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(tx('Please choose a photo (JPG, PNG or WebP) of your CV.', 'እባክዎ የCVዎን ፎቶ (JPG፣ PNG ወይም WebP) ይምረጡ።'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(tx('The photo is larger than 5 MB. Please choose a smaller one.', 'ፎቶው ከ5 ሜባ በላይ ነው። እባክዎ ያነሰ ፎቶ ይምረጡ።'));
      return;
    }
    setUploading(true);
    try {
      setCv({ url: await uploadImage(file, 'public'), name: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not upload the photo.', 'ፎቶውን መጫን አልተቻለም።'));
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === 'sending' || uploading) return;
    setError('');
    const f = new FormData(e.currentTarget);
    const phone = String(f.get('phone') || '').trim();
    if (!isPhone(phone)) return setError(tx('Please check the phone number, e.g. 0911 234 567.', 'እባክዎ ስልክ ቁጥሩን ያረጋግጡ፤ ለምሳሌ 0911 234 567።'));
    setState('sending');
    try {
      await api('/public/applications', {
        method: 'POST',
        body: {
          jobId: jobId || '', name: f.get('name'), phone, note: f.get('note') || '',
          attachmentUrl: cv?.url, website: f.get('website') || '',
        },
      });
      setState('sent');
      setCv(null);
    } catch (err) {
      setState('idle');
      const detail = err instanceof Error ? err.message : '';
      setError(lang === 'am' ? `መላክ አልተቻለም። እባክዎ መረጃውን ያረጋግጡ ወይም ይደውሉልን።${detail ? ` (${detail})` : ''}` : detail || 'Could not send. Please try again or call us.');
    }
  }

  const chosen = jobs.find((j) => j.id === jobId);

  return (
    <section id="careers" className="section bg-ivory-warm">
      <div className="wrap">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow text-teal">{tx('Careers', 'ሥራ')}</p>
            <Headline text={tx('Work with *DaMarios*.', 'ከ*ዳማሪዮስ* ጋር ይሥሩ።')} />
          </div>
          <p className="lead max-w-[460px] text-muted">
            {tx('We are growing our production and training teams. See the open positions and apply in a few minutes.',
              'የምርት እና የስልጠና ቡድኖቻችንን እያሳደግን ነው። ክፍት የሥራ ቦታዎችን ይመልከቱ እና በጥቂት ደቂቃዎች ውስጥ ያመልክቱ።')}
          </p>
        </Reveal>

        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job, i) => (
            <li key={job.id}>
              <Reveal delay={(i % 3) * 0.06} className="h-full"><JobCard job={job} onApply={() => applyFor(job.id)} /></Reveal>
            </li>
          ))}
        </ul>

        <div ref={formRef} className="scroll-mt-28 pt-12">
          <Reveal className="mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-[0_24px_60px_rgba(17,24,32,.08)] md:p-10">
            <AnimatePresence mode="wait">
              {state === 'sent' ? (
                <motion.div key="ok" role="status" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4 py-10 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-teal text-white"><Check className="h-7 w-7" /></span>
                  <h3 className="font-serif text-[34px]">{tx('Application received.', 'ማመልከቻዎ ደርሶናል።')}</h3>
                  <p className="max-w-sm leading-relaxed text-muted">{tx('Thank you. We will call you if your profile matches the position.', 'እናመሰግናለን። መገለጫዎ ከሥራው ጋር ከተስማማ እንደውልልዎታለን።')}</p>
                  <button type="button" onClick={() => setState('idle')} className="btn btn-line">{tx('Send another application', 'ሌላ ማመልከቻ ይላኩ')}</button>
                </motion.div>
              ) : (
                <motion.form key="f" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative flex flex-col gap-5">
                  {/* Left empty by people (it is hidden); spam bots fill it in and are ignored by the server. */}
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
                  <h3 className="font-serif text-[30px] leading-tight">{chosen ? `${tx('Apply:', 'ማመልከቻ፦')} ${chosen.title}` : tx('Apply for a job', 'ለሥራ ያመልክቱ')}</h3>
                  <label className="field">{tx('Position', 'የሥራ መደብ')}
                    <select className="input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                      <option value="">{tx('Any suitable position', 'ማንኛውም ተስማሚ የሥራ መደብ')}</option>
                      {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.kind}</option>)}
                    </select>
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="field">{tx('Full name', 'ሙሉ ስም')}<input className="input" name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
                    <label className="field">{tx('Phone', 'ስልክ')}<input className="input" name="phone" type="tel" inputMode="tel" required pattern={PHONE_PATTERN} maxLength={25} autoComplete="tel" placeholder="09…" /></label>
                  </div>
                  <label className="field">{tx('About you', 'ስለ እርስዎ')}
                    <textarea className="input" name="note" rows={4} maxLength={3000} placeholder={tx('Your experience, skills and when you can start…', 'ልምድዎ፣ ክህሎትዎ እና መቼ መጀመር እንደሚችሉ…')} />
                  </label>
                  <div className="field">
                    <span>{tx('CV (optional)', 'CV (አማራጭ)')}</span>
                    {cv ? (
                      <span className="flex items-center gap-3 rounded-xl border border-[#C9D5E8] px-4 py-3 text-sm">
                        <Paperclip className="h-4 w-4 text-teal" /><span className="min-w-0 flex-1 truncate">{cv.name}</span>
                        <button type="button" onClick={() => setCv(null)} aria-label={tx('Remove the CV photo', 'የCV ፎቶውን ያስወግዱ')} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-paper"><X className="h-4 w-4" /></button>
                      </span>
                    ) : (
                      <label className={clsx('btn btn-line relative w-full cursor-pointer sm:w-auto sm:self-start', uploading && 'opacity-60')}>
                        {uploading ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Uploading…', 'በመጫን ላይ…')}</> : <><Paperclip className="h-4 w-4" />{tx('Add a photo of your CV', 'የCVዎን ፎቶ ያያይዙ')}</>}
                        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} className="absolute inset-0 cursor-pointer opacity-0"
                          onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                    )}
                    <span className="text-xs font-normal text-muted">{tx('A clear photo (JPG, PNG or WebP), up to 5 MB.', 'ግልጽ ፎቶ (JPG፣ PNG ወይም WebP)፣ እስከ 5 ሜባ።')}</span>
                  </div>
                  {error && <p role="alert" className="rounded-lg bg-[#FDE7E5] px-4 py-3 text-sm text-[#9B1C14]">{error}</p>}
                  <button type="submit" disabled={state === 'sending' || uploading} className="btn btn-ink w-full">
                    {state === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" />{tx('Sending…', 'በመላክ ላይ…')}</> : tx('Send my application', 'ማመልከቻዬን ላክ')}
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
