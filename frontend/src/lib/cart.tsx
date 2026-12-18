'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/** The visitor's cart and wishlist, kept in this browser (nothing is sent until checkout). */
export interface CartLine { productId: string; slug: string; name: string; price: number; imageUrl?: string | null; size?: string; color?: string; quantity: number }

interface CartCtx {
  lines: CartLine[];
  count: number;
  total: number;
  add: (line: CartLine) => void;
  setQty: (index: number, quantity: number) => void;
  remove: (index: number) => void;
  clear: () => void;
  wishlist: string[];
  toggleWish: (productId: string) => void;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = 'dm-cart';
const WISH = 'dm-wish';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(saved)) setLines(saved.filter((l) => l && typeof l.productId === 'string' && Number(l.quantity) > 0 && Number(l.price) >= 0).slice(0, 30));
      const w = JSON.parse(localStorage.getItem(WISH) || '[]');
      if (Array.isArray(w)) setWishlist(w.filter((x) => typeof x === 'string').slice(0, 100));
    } catch { /* private mode or bad data */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* ignore */ } }, [lines, ready]);
  useEffect(() => { if (ready) try { localStorage.setItem(WISH, JSON.stringify(wishlist)); } catch { /* ignore */ } }, [wishlist, ready]);

  const add = useCallback((line: CartLine) => {
    setLines((ls) => {
      const i = ls.findIndex((l) => l.productId === line.productId && l.size === line.size && l.color === line.color);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, quantity: Math.min(500, l.quantity + line.quantity) } : l));
      return [...ls, line].slice(0, 30);
    });
  }, []);
  const setQty = useCallback((index: number, quantity: number) => setLines((ls) => ls.map((l, i) => (i === index ? { ...l, quantity: Math.max(1, Math.min(500, Math.round(quantity) || 1)) } : l))), []);
  const remove = useCallback((index: number) => setLines((ls) => ls.filter((_, i) => i !== index)), []);
  const clear = useCallback(() => setLines([]), []);
  const toggleWish = useCallback((id: string) => setWishlist((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])), []);

  const value = useMemo(() => ({
    lines, add, setQty, remove, clear, wishlist, toggleWish,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    total: lines.reduce((s, l) => s + l.quantity * l.price, 0),
  }), [lines, add, setQty, remove, clear, wishlist, toggleWish]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart must be used inside the public site');
  return c;
}
