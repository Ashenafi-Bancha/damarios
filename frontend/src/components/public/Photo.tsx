'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import clsx from 'clsx';

/**
 * A photo, or a labelled placeholder frame when there is none yet.
 * Site photos in /images are optimized by Next (resized, WebP); photos uploaded from the admin are shown as they are.
 * On screen, the photo opens like a curtain and then drifts gently against the scroll (parallax), as in a film.
 */
export default function Photo({ src, label, dark, className, style, sizes = '(min-width: 1024px) 50vw, 100vw', priority, position }: {
  src?: string | null; label: string; dark?: boolean; className?: string; style?: React.CSSProperties; sizes?: string; priority?: boolean;
  /** Which part of the photo stays visible when it is cropped, e.g. "50% 20%" to keep a face near the top. */
  position?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);

  if (src) {
    const img = src.startsWith('/images/') ? (
      <Image src={src} alt={label} fill sizes={sizes} priority={priority} style={position ? { objectPosition: position } : undefined} className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={label} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.04]" />
    );
    if (reduce) return <div className={clsx('relative overflow-hidden bg-ivory-warm', className)} style={style}>{img}</div>;
    return (
      <motion.div ref={ref} className={clsx('relative overflow-hidden bg-ivory-warm', className)} style={style}
        initial={{ clipPath: 'inset(8% 8% 8% 8%)', opacity: 0.4 }} whileInView={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
        viewport={{ once: true, margin: '-40px' }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
        {/* Taller than the frame, so the drift never shows an edge. */}
        <motion.div className="absolute inset-x-0 -inset-y-[8%]" style={{ y }}>{img}</motion.div>
      </motion.div>
    );
  }
  return (
    <div className={clsx('relative flex items-end overflow-hidden p-3.5', dark ? 'phd' : 'ph', className)} style={style} role="img" aria-label={`${label} (photo coming soon)`}>
      <span className="tag">{label}</span>
    </div>
  );
}
