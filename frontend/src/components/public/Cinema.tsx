'use client';

/**
 * Cinematic building blocks for the public site: 3D tilt cards, scroll-scrubbed text, the opening curtain and film grain.
 * Every effect turns itself off when the visitor's device asks for reduced motion, and 3D tilt only runs
 * with a mouse (touch screens keep the cards still and fast).
 */
import { useEffect, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import Image from 'next/image';
import clsx from 'clsx';

/** True on devices with a real mouse (no tilt effects on touch screens). */
function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    setFine(mq.matches);
    const on = () => setFine(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return fine;
}

/** A card that leans toward the mouse in 3D, with a soft light glare that follows the pointer. */
export function Tilt({ children, className, max = 8, glare = true }: { children: React.ReactNode; className?: string; max?: number; glare?: boolean }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const on = fine && !reduce;
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 180, damping: 18, mass: 0.4 };
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), spring);
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), spring);
  const gx = useTransform(px, [0, 1], ['0%', '100%']);
  const gy = useTransform(py, [0, 1], ['0%', '100%']);
  const glareBg = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,.28), transparent 55%)`;
  const [hover, setHover] = useState(false);

  if (!on) return <div className={className}>{children}</div>;
  return (
    <div className={clsx('[perspective:1100px]', className)}>
      <motion.div
        className="relative h-full [transform-style:preserve-3d]"
        style={{ rotateX: rx, rotateY: ry }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - r.left) / r.width);
          py.set((e.clientY - r.top) / r.height);
        }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => { setHover(false); px.set(0.5); py.set(0.5); }}
      >
        {children}
        {glare && <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300" style={{ background: glareBg, opacity: hover ? 1 : 0, borderRadius: 'inherit' }} />}
      </motion.div>
    </div>
  );
}

/** Text whose words light up one by one as it scrolls through the screen (like a film subtitle being "written"). */
export function ScrubText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] });
  const words = text.split(' ');
  if (reduce) return <p className={className}>{text}</p>;
  return (
    <p ref={ref} className={className}>
      {/* Screen readers get the whole sentence once; the animated words are hidden from them. */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => <ScrubWord key={i} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />)}
      </span>
    </p>
  );
}
function ScrubWord({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.18, 1]);
  return <motion.span style={{ opacity }}>{word} </motion.span>;
}

/**
 * The opening curtain: navy screen, the logo mark appears, a light line draws, then the curtain lifts (about 1.6 s).
 * Pure CSS, so it never blocks the page even without JavaScript. A tiny inline script hides it before the first paint
 * for visitors who already saw it in this session; reduced-motion visitors never see it (globals.css).
 */
const INTRO_SCRIPT = "try{if(sessionStorage.getItem('dm-intro'))document.documentElement.classList.add('intro-seen');else sessionStorage.setItem('dm-intro','1')}catch(e){}";
export function Intro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <div aria-hidden="true" className="intro pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-ink-deep">
        <div className="intro-mark flex flex-col items-center gap-5">
          <Image src="/brand/logo-mark-white.png" alt="" width={84} height={88} priority />
          <span className="intro-line block h-px w-40 origin-left bg-gold" />
        </div>
      </div>
    </>
  );
}

/** A very faint film grain over the whole page: the texture that makes flat screens feel like film. */
export function Grain() {
  return <div aria-hidden="true" className="grain pointer-events-none fixed inset-0 z-[70]" />;
}
