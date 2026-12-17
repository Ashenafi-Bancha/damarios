'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useSite } from './SiteContext';
import { Headline } from './Sections';
import Reveal from './Reveal';

/** Designs from the DaMarios collection (owner's photos in /public/images/collection). */
const DESIGNS = [
  { src: '/images/collection/wolaita-dinguza.jpg', title: 'Wolaita dinguza gown', note: 'Structured gown with cascading ruffles', titleAm: 'የወላይታ ዲንጉዛ ጋውን', noteAm: 'ተደራራቢ ሽንሽን ያለው ቅርጽ የያዘ ጋውን', w: 540, h: 960 },
  { src: '/images/collection/wolaita-dinguza-2.jpg', title: 'Dinguza design sketches', note: 'Three looks drawn in Wolaita dinguza', titleAm: 'የዲንጉዛ ዲዛይን ንድፎች', noteAm: 'በወላይታ ዲንጉዛ የተሳሉ ሦስት ዲዛይኖች', w: 526, h: 700 },
  { src: '/images/collection/collection-2.jpg', title: 'Dinguza maxi dress', note: 'Full-length dress in Wolaita dinguza pattern', titleAm: 'የዲንጉዛ ረጅም ቀሚስ', noteAm: 'በወላይታ ዲንጉዛ ጥለት የተሠራ ረጅም ቀሚስ', w: 526, h: 789 },
  { src: '/images/collection/collection-3.jpg', title: 'Dinguza coat dress', note: 'Long-sleeve coat dress with belt', titleAm: 'የዲንጉዛ ኮት ቀሚስ', noteAm: 'ቀበቶ ያለው ረጅም እጅጌ ኮት ቀሚስ', w: 526, h: 789 },
  { src: '/images/collection/collection-4.jpg', title: 'Dinguza blazer dress', note: 'Tailored blazer dress with belt', titleAm: 'የዲንጉዛ ጃኬት ቀሚስ', noteAm: 'ቀበቶ ያለው በልክ የተሰፋ ጃኬት ቀሚስ', w: 678, h: 960 },
  { src: '/images/collection/collection-5.jpg', title: 'Blazer dress, styled', note: 'The dinguza blazer dress, worn', titleAm: 'ጃኬት ቀሚሱ ሲለበስ', noteAm: 'የዲንጉዛ ጃኬት ቀሚሱ ተለብሶ', w: 799, h: 1063 },
  { src: '/images/collection/collection-1.jpg', title: 'From the sketchbook', note: 'Design sketches for the collection', titleAm: 'ከንድፍ ደብተሩ', noteAm: 'ለስብስቡ የተሳሉ የዲዛይን ንድፎች', w: 526, h: 701 },
  { src: '/images/collection/collection-6.jpg', title: 'White embroidered maxi dress', note: 'Light, flowing everyday elegance', titleAm: 'ጥልፍ ያለው ነጭ ረጅም ቀሚስ', noteAm: 'ቀላል እና ለዕለት ተዕለት የሚያምር', w: 590, h: 590 },
];

export function Collection() {
  const { startEnquiry, tx, lang } = useSite();
  const am = lang === 'am';
  const [open, setOpen] = useState<number | null>(null);

  const step = useCallback((dir: 1 | -1) => setOpen((i) => (i === null ? i : (i + dir + DESIGNS.length) % DESIGNS.length)), []);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step]);

  const pick = (d: (typeof DESIGNS)[number]) => ({ ...d, title: am ? d.titleAm : d.title, note: am ? d.noteAm : d.note });
  const current = open === null ? null : pick(DESIGNS[open]);

  return (
    <section id="collection" aria-label={tx('Our collection', 'ስብስባችን')} className="section overflow-hidden bg-ivory-warm">
      <div className="wrap">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow text-teal">{tx('Designed & made at Damario’s', 'በዳማሪዮስ የተነደፈ እና የተሠራ')}</p>
            <Headline text={tx('Our *collection*.', '*ስብስባችን*።')} />
            <p className="lead mt-4 text-muted">{tx('Garments designed in-house, from the first sketch to the finished piece: Wolaita dinguza and Ethiopian cultural patterns in modern cuts.', 'ከመጀመሪያው ንድፍ እስከ ተጠናቀቀው ልብስ በራሳችን የተነደፉ አልባሳት፦ የወላይታ ዲንጉዛ እና የኢትዮጵያ ባህላዊ ጥለቶች በዘመናዊ አቆራረጥ።')}</p>
          </div>
          <button type="button" onClick={() => startEnquiry('Garments')} className="btn btn-ink">{tx('Order from the collection', 'ከስብስቡ ይዘዙ')}</button>
        </Reveal>

        <Coverflow items={DESIGNS.map(pick)} onOpen={setOpen} />
      </div>

      <AnimatePresence>
        {current && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4 backdrop-blur" role="dialog" aria-modal="true" aria-label={current.title}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.figure key={current.src} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
              className="relative flex max-h-full flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <Image src={current.src} alt={current.title} width={current.w} height={current.h} sizes="(min-width: 768px) 60vw, 100vw"
                className="max-h-[78vh] w-auto rounded-lg object-contain" />
              <figcaption className="mt-3 text-center text-white">
                <span className="block font-serif text-2xl">{current.title}</span>
                <span className="text-sm text-muted-mist">{current.note}</span>
              </figcaption>
            </motion.figure>
            <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(null); }} aria-label={tx('Close', 'ዝጋ')} className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink"><X className="h-5 w-5" /></button>
            <button type="button" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label={tx('Previous design', 'ያለፈው ዲዛይን')} className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink"><ArrowLeft className="h-5 w-5" /></button>
            <button type="button" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label={tx('Next design', 'ቀጣዩ ዲዛይን')} className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink"><ArrowRight className="h-5 w-5" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

type Design = { src: string; title: string; note: string };

/**
 * The collection as a 3D carousel: the chosen design faces the visitor, the others turn away into depth on both sides.
 * Swipe or drag to move (phones and mouse), tap a side design to bring it forward, tap the front one to see it large.
 */
function Coverflow({ items, onOpen }: { items: Design[]; onOpen: (i: number) => void }) {
  const { tx } = useSite();
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [narrow, setNarrow] = useState(false);
  // A drag that moved the carousel must not also count as a tap on the design under the finger.
  const dragged = useRef(false);
  const n = items.length;
  const go = useCallback((dir: number) => setIndex((i) => (i + dir + n) % n), [n]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const spacing = narrow ? 118 : 250;
  const current = items[index];

  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
      <motion.div
        className="relative mx-auto h-[400px] touch-pan-y select-none [perspective:1400px] md:h-[540px]"
        drag={reduce ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18} dragSnapToOrigin
        onPointerDown={() => { dragged.current = false; }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={(_, info) => { if (info.offset.x < -50 || info.velocity.x < -400) go(1); else if (info.offset.x > 50 || info.velocity.x > 400) go(-1); }}
      >
        <ul className="absolute inset-0 [transform-style:preserve-3d]" aria-label={tx('Designs', 'ዲዛይኖች')}>
          {items.map((d, i) => {
            // Shortest way round the ring, so the carousel loops.
            let off = i - index;
            if (off > n / 2) off -= n;
            if (off < -n / 2) off += n;
            const abs = Math.abs(off);
            const front = off === 0;
            return (
              <motion.li
                key={d.src}
                className="absolute left-1/2 top-0 h-[360px] w-[240px] -ml-[120px] md:h-[480px] md:w-[340px] md:-ml-[170px]"
                style={{ zIndex: 20 - abs, pointerEvents: abs > 2 ? 'none' : 'auto' }}
                animate={{
                  x: off * spacing,
                  z: -abs * (narrow ? 140 : 220),
                  rotateY: off * (narrow ? -32 : -38),
                  opacity: abs > 2 ? 0 : abs === 2 ? 0.45 : 1,
                  filter: front ? 'brightness(1)' : 'brightness(.62)',
                }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20, mass: 0.9 }}
              >
                <button
                  type="button"
                  onClick={() => { if (dragged.current) return; if (front) onOpen(i); else setIndex(i); }}
                  aria-label={front ? `${tx('View larger', 'አስፍተው ይመልከቱ')}: ${d.title}` : `${tx('Show', 'አሳይ')}: ${d.title}`}
                  aria-current={front ? 'true' : undefined}
                  className="group relative block h-full w-full overflow-hidden rounded-xl bg-white shadow-[0_40px_80px_-30px_rgba(6,43,87,.55)]"
                >
                  <Image src={d.src} alt={d.title} fill draggable={false} sizes="(min-width: 768px) 340px, 240px" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                  {/* A soft reflection of light across the front design. */}
                  {front && <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent" />}
                </button>
              </motion.li>
            );
          })}
        </ul>
      </motion.div>

      <div className="mx-auto mt-8 flex max-w-[640px] items-center justify-between gap-4">
        <button type="button" onClick={() => go(-1)} aria-label={tx('Previous design', 'ያለፈው ዲዛይን')} className="flex h-12 w-12 flex-none items-center justify-center rounded-full border border-ink/20 text-ink transition-colors hover:bg-ink hover:text-white"><ArrowLeft className="h-5 w-5" /></button>
        <AnimatePresence mode="wait">
          <motion.div key={current.src} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }} className="min-w-0 text-center" aria-live="polite">
            <p className="font-serif text-2xl leading-tight md:text-[30px]">{current.title}</p>
            <p className="mt-1 text-sm text-muted">{current.note}</p>
            <p className="mt-2 font-serif text-sm text-teal">{String(index + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</p>
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={() => go(1)} aria-label={tx('Next design', 'ቀጣዩ ዲዛይን')} className="flex h-12 w-12 flex-none items-center justify-center rounded-full border border-ink/20 text-ink transition-colors hover:bg-ink hover:text-white"><ArrowRight className="h-5 w-5" /></button>
      </div>
    </div>
  );
}
