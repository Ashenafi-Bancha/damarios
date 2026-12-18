'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import clsx from 'clsx';
import { Check, Heart, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useSite } from '../SiteContext';
import { PageHero } from '../PublicShell';
import Reveal from '../Reveal';
import { useCart } from '@/lib/cart';
import { CATEGORIES, categoryAm, productHref, splitList } from '@/lib/catalog';
import { etb } from '@/lib/format';
import type { Product } from '@/lib/types';

const garments = (ps: Product[]) => ps.filter((p) => p.division === 'GARMENT' || (p.category && p.category !== 'Spices'));

function Img({ src, alt, sizes }: { src?: string | null; alt: string; sizes: string }) {
  if (!src) return <span className="absolute inset-0 flex items-center justify-center bg-ivory-warm text-sm text-muted">{alt}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return src.startsWith('/images/') ? <Image src={src} alt={alt} fill sizes={sizes} className="object-cover transition-transform duration-700 group-hover:scale-105" /> : <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />;
}

export function StockBadge({ p }: { p: Product }) {
  const { tx } = useSite();
  if (p.price === null || p.price === undefined) return <span className="rounded-full bg-ivory-warm px-2.5 py-1 text-[11px] font-semibold text-teal">{tx('Made to order', 'በትዕዛዝ የሚሠራ')}</span>;
  const n = p.available ?? 0;
  if (n <= 0) return <span className="rounded-full bg-[#FFF4DC] px-2.5 py-1 text-[11px] font-semibold text-[#6B4A00]">{tx('Made to order', 'በትዕዛዝ የሚሠራ')}</span>;
  if (n <= 5) return <span className="rounded-full bg-[#FFF4DC] px-2.5 py-1 text-[11px] font-semibold text-[#6B4A00]">{tx(`Only ${n} left`, `${n} ብቻ ቀርቷል`)}</span>;
  return <span className="rounded-full bg-[#E3F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#17643A]">{tx('In stock', 'በክምችት አለ')}</span>;
}

export function ProductCard({ p }: { p: Product }) {
  const { tx, lang } = useSite();
  const { wishlist, toggleWish } = useCart();
  const wished = wishlist.includes(p.id);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white transition-shadow hover:shadow-[0_30px_60px_-30px_rgba(6,43,87,.35)]">
      <Link href={productHref(p)} className="relative block aspect-[4/5] overflow-hidden bg-ivory-warm">
        <Img src={p.imageUrl} alt={p.name} sizes="(min-width: 1024px) 25vw, 50vw" />
        {p.sample && <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">{tx('Sample product', 'የናሙና ምርት')}</span>}
      </Link>
      <button type="button" onClick={() => toggleWish(p.id)} aria-pressed={wished} aria-label={wished ? tx('Remove from wishlist', 'ከምኞት ዝርዝር አስወግድ') : tx('Save to wishlist', 'በምኞት ዝርዝር አስቀምጥ')}
        className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink shadow transition-colors hover:text-teal">
        <Heart className={clsx('h-[18px] w-[18px]', wished && 'fill-teal text-teal')} strokeWidth={1.7} />
      </button>
      <div className="flex flex-1 flex-col gap-2 p-4 md:p-5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{lang === 'am' ? categoryAm(p.category) : p.category}</span>
        <Link href={productHref(p)} className="font-serif text-[22px] leading-tight text-ink hover:text-teal">{p.name}</Link>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="font-semibold text-ink">{p.price != null ? etb(p.price) : tx('Price on quotation', 'ዋጋ በጥያቄ')}</span>
          <StockBadge p={p} />
        </div>
      </div>
    </article>
  );
}

/** The shop: every published garment, with search and filters. */
export function ProductsPage() {
  const { site, tx, lang } = useSite();
  const { wishlist } = useCart();
  const all = useMemo(() => garments(site.products), [site.products]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [mode, setMode] = useState<'all' | 'shop' | 'quote' | 'wish'>('all');
  const [sort, setSort] = useState<'featured' | 'low' | 'high' | 'name'>('featured');

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get('category');
    if (c) setCategory(c);
    if (p.get('wishlist')) setMode('wish');
  }, []);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    let r = all.filter((p) => (!category || p.category === category)
      && (!term || `${p.name} ${p.description} ${p.category} ${p.colors}`.toLowerCase().includes(term))
      && (mode === 'all' || (mode === 'shop' ? p.price != null : mode === 'quote' ? p.price == null : wishlist.includes(p.id))));
    if (sort === 'low') r = [...r].sort((a, b) => (a.price ?? 1e12) - (b.price ?? 1e12));
    if (sort === 'high') r = [...r].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    if (sort === 'name') r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    return r;
  }, [all, q, category, mode, sort, wishlist]);
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, all.filter((p) => p.category === c.id).length])), [all]);

  return (
    <>
      <PageHero eyebrow={tx('Products', 'ምርቶች')} image="/images/collection/collection-3.jpg"
        title={tx('Garments made in Ethiopia, ready to wear or made to order.', 'በኢትዮጵያ የተሠሩ አልባሳት፣ ዝግጁ ወይም በትዕዛዝ የሚሠሩ።')}
        body={tx('Buy ready-made pieces online, or request a quotation for uniforms and bulk orders in your colors and with your logo.', 'ዝግጁ ልብሶችን በመስመር ላይ ይግዙ፣ ወይም ለዩኒፎርም እና ለጅምላ ትዕዛዝ በእርስዎ ቀለም እና ዓርማ ዋጋ ይጠይቁ።')} />
      <section className="section pt-10 md:pt-14">
        <div className="wrap">
          <div className="sticky top-[68px] z-20 -mx-5 mb-8 flex flex-col gap-3 border-b border-ivory-line bg-ivory/90 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">{tx('Search products', 'ምርቶችን ይፈልጉ')}</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder={tx('Search shirts, uniforms, kemis…', 'ሸሚዝ፣ ዩኒፎርም፣ ቀሚስ ይፈልጉ…')} className="input min-h-[46px] pl-11" />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-muted" aria-hidden="true" />
              {([['all', tx('All', 'ሁሉም')], ['shop', tx('Buy online', 'በመስመር ላይ ግዢ')], ['quote', tx('Quotation', 'በዋጋ ጥያቄ')], ['wish', tx(`Wishlist (${wishlist.length})`, `ምኞት (${wishlist.length})`)]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setMode(id)} aria-pressed={mode === id} className={clsx('chip min-h-[38px] px-3.5 text-[13px]', mode === id ? 'border-ink bg-ink text-white' : 'border-ivory-line bg-white text-ink')}>{label}</button>
              ))}
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={tx('Sort', 'ደርድር')} className="input min-h-[38px] w-auto py-1.5 text-[13px]">
                <option value="featured">{tx('Featured', 'ተመራጭ')}</option>
                <option value="low">{tx('Price: low to high', 'ዋጋ፡ ከዝቅተኛ')}</option>
                <option value="high">{tx('Price: high to low', 'ዋጋ፡ ከከፍተኛ')}</option>
                <option value="name">{tx('Name', 'ስም')}</option>
              </select>
            </div>
          </div>
          <div className="grid gap-8 lg:grid-cols-[230px_1fr]">
            <nav aria-label={tx('Categories', 'ምድቦች')} className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              <button type="button" onClick={() => setCategory('')} aria-pressed={!category} className={clsx('flex flex-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-[15px]', !category ? 'bg-ink text-white' : 'bg-white text-ink hover:bg-ivory-warm')}>
                {tx('All categories', 'ሁሉም ምድቦች')}<span className="text-xs opacity-70">{all.length}</span>
              </button>
              {CATEGORIES.map((c) => (
                <button key={c.id} type="button" onClick={() => setCategory(c.id)} aria-pressed={category === c.id} className={clsx('flex flex-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-[15px]', category === c.id ? 'bg-ink text-white' : 'bg-white text-ink hover:bg-ivory-warm')}>
                  {lang === 'am' ? c.am : c.id}<span className="text-xs opacity-70">{counts[c.id] ?? 0}</span>
                </button>
              ))}
            </nav>
            <div>
              <p className="mb-4 text-sm text-muted" aria-live="polite">{tx(`${rows.length} products`, `${rows.length} ምርቶች`)}</p>
              {rows.length ? (
                <div className="grid grid-cols-2 gap-3 md:gap-5 xl:grid-cols-3">
                  {rows.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 0.05}><ProductCard p={p} /></Reveal>)}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-ivory-line bg-white px-6 py-16 text-center">
                  <p className="font-serif text-2xl">{tx('Nothing here yet.', 'እዚህ ገና ምንም የለም።')}</p>
                  <p className="max-w-md text-muted">{tx('We make garments to order too: tell us what you need and we will quote.', 'በትዕዛዝም እንሠራለን፤ የሚፈልጉትን ይንገሩን፣ ዋጋ እንሰጥዎታለን።')}</p>
                  <Link href="/custom-orders" className="btn btn-ink">{tx('Request a quote', 'ዋጋ ይጠይቁ')}</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** One product: photos, sizes and colors, stock, specifications, add to cart or ask for a quotation. */
export function ProductPage({ slug }: { slug: string }) {
  const { site, tx, lang } = useSite();
  const { add, wishlist, toggleWish } = useCart();
  const all = useMemo(() => garments(site.products), [site.products]);
  const p = all.find((x) => x.slug === slug || x.id === slug);
  const [img, setImg] = useState(0);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!p) {
    return (
      <section className="section"><div className="wrap flex flex-col items-start gap-5">
        <h1 className="h2">{tx('This product is not available.', 'ይህ ምርት አይገኝም።')}</h1>
        <Link href="/products" className="btn btn-ink">{tx('See all products', 'ሁሉንም ምርቶች ይመልከቱ')}</Link>
      </div></section>
    );
  }
  const photos = [p.imageUrl, ...(p.gallery ?? [])].filter((x, i, a): x is string => !!x && a.indexOf(x) === i);
  const sizes = splitList(p.sizes);
  const colors = splitList(p.colors);
  const related = all.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const shop = p.price != null;
  const wished = wishlist.includes(p.id);
  const specs = (p.specs || '').split('\n').map((l) => l.split(':')).filter((x) => x[0]?.trim());
  const quoteHref = `/custom-orders?product=${encodeURIComponent(p.name)}${p.minOrder ? `&quantity=${p.minOrder}` : ''}`;

  function addToCart() {
    if (!p || p.price == null) return;
    add({ productId: p.id, slug: p.slug || p.id, name: p.name, price: Number(p.price), imageUrl: p.imageUrl, size: size || sizes[0], color: color || colors[0], quantity: qty });
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  return (
    <>
      <section className="section pt-8 md:pt-12">
        <div className="wrap">
          <nav aria-label={tx('Breadcrumb', 'መንገድ')} className="mb-6 flex flex-wrap gap-2 text-sm text-muted">
            <Link href="/products" className="hover:text-teal">{tx('Products', 'ምርቶች')}</Link><span>/</span>
            <Link href={`/products?category=${encodeURIComponent(p.category || '')}`} className="hover:text-teal">{lang === 'am' ? categoryAm(p.category) : p.category}</Link><span>/</span>
            <span className="text-ink">{p.name}</span>
          </nav>
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div className="flex flex-col gap-3">
              <div className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-ivory-warm">
                <Img src={photos[img]} alt={p.name} sizes="(min-width: 1024px) 50vw, 100vw" />
                {p.sample && <span className="absolute left-4 top-4 rounded-full bg-ink/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">{tx('Sample product · illustrative', 'የናሙና ምርት · ለማሳያ')}</span>}
              </div>
              {photos.length > 1 && (
                <div className="flex gap-3">
                  {photos.map((src, i) => (
                    <button key={src} type="button" onClick={() => setImg(i)} aria-label={tx(`Photo ${i + 1}`, `ፎቶ ${i + 1}`)} aria-pressed={img === i}
                      className={clsx('group relative h-20 w-16 overflow-hidden rounded-lg border-2', img === i ? 'border-teal' : 'border-transparent')}>
                      <Img src={src} alt="" sizes="80px" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-6">
              <div>
                <p className="eyebrow text-teal">{lang === 'am' ? categoryAm(p.category) : p.category}{p.sku ? ` · ${p.sku}` : ''}</p>
                <h1 className="font-serif text-[40px] leading-[1.05] md:text-[52px]">{p.name}</h1>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <span className="text-2xl font-semibold">{shop ? etb(p.price!) : tx('Price on quotation', 'ዋጋ በጥያቄ')}</span>
                  <StockBadge p={p} />
                </div>
                {shop && <p className="mt-1 text-sm text-muted">{tx('Price includes VAT. Payment on delivery, telebirr, CBE Birr or bank transfer.', 'ዋጋው ተ.እ.ታን ያካትታል። ክፍያ ሲደርስ፣ በቴሌብር፣ በሲቢኢ ብር ወይም በባንክ።')}</p>}
              </div>
              <p className="leading-relaxed text-muted">{p.description}</p>
              {sizes.length > 0 && (
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">{tx('Size', 'መጠን')}</legend>
                  <div className="flex flex-wrap gap-2">
                    {sizes.map((s) => <button key={s} type="button" onClick={() => setSize(s)} aria-pressed={(size || sizes[0]) === s} className={clsx('chip min-w-[52px]', (size || sizes[0]) === s ? 'border-ink bg-ink text-white' : 'border-ivory-line bg-white')}>{s}</button>)}
                  </div>
                </fieldset>
              )}
              {colors.length > 0 && (
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">{tx('Color', 'ቀለም')}</legend>
                  <div className="flex flex-wrap gap-2">
                    {colors.map((c) => <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={(color || colors[0]) === c} className={clsx('chip', (color || colors[0]) === c ? 'border-ink bg-ink text-white' : 'border-ivory-line bg-white')}>{c}</button>)}
                  </div>
                </fieldset>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {shop ? (
                  <>
                    <div className="flex items-center rounded-full border border-ivory-line bg-white">
                      <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label={tx('One less', 'አንድ ቀንስ')} className="flex h-12 w-12 items-center justify-center"><Minus className="h-4 w-4" /></button>
                      <input value={qty} onChange={(e) => setQty(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} inputMode="numeric" aria-label={tx('Quantity', 'ብዛት')} className="w-12 bg-transparent text-center font-semibold outline-none" />
                      <button type="button" onClick={() => setQty((n) => Math.min(500, n + 1))} aria-label={tx('One more', 'አንድ ጨምር')} className="flex h-12 w-12 items-center justify-center"><Plus className="h-4 w-4" /></button>
                    </div>
                    <button type="button" onClick={addToCart} className="btn btn-ink flex-1">{added ? <><Check className="h-4 w-4" />{tx('Added to cart', 'ወደ ጋሪ ገብቷል')}</> : <><ShoppingBag className="h-4 w-4" />{tx('Add to cart', 'ወደ ጋሪ ጨምር')}</>}</button>
                  </>
                ) : (
                  <Link href={quoteHref} className="btn btn-ink flex-1">{tx('Request a quotation', 'ዋጋ ይጠይቁ')}</Link>
                )}
                <button type="button" onClick={() => toggleWish(p.id)} aria-pressed={wished} aria-label={tx('Wishlist', 'የምኞት ዝርዝር')} className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-ivory-line bg-white">
                  <Heart className={clsx('h-5 w-5', wished && 'fill-teal text-teal')} strokeWidth={1.7} />
                </button>
              </div>
              {added && <Link href="/cart" className="text-sm font-semibold text-teal underline underline-offset-4">{tx('View cart and check out', 'ጋሪውን ይመልከቱ እና ይክፈሉ')}</Link>}
              {shop && <p className="rounded-xl bg-ivory-warm p-4 text-sm text-muted">{tx('Need 50 or more, or your logo on it? ', '50 እና ከዚያ በላይ ወይም ዓርማዎ እንዲኖርበት ይፈልጋሉ? ')}<Link href={quoteHref} className="font-semibold text-teal underline underline-offset-4">{tx('Ask for a bulk quotation', 'የጅምላ ዋጋ ይጠይቁ')}</Link></p>}
              {!shop && p.minOrder ? <p className="text-sm text-muted">{tx(`Minimum order: ${p.minOrder} pieces. Lead time is confirmed in the quotation.`, `ዝቅተኛ ትዕዛዝ፡ ${p.minOrder} ቁራጭ። የሚደርስበት ጊዜ በዋጋ ማቅረቢያው ይገለጻል።`)}</p> : null}
              {specs.length > 0 && (
                <dl className="divide-y divide-ivory-line rounded-2xl border border-ivory-line bg-white">
                  {specs.map(([k, ...v]) => (
                    <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-5 py-3 text-sm"><dt className="font-semibold text-ink">{k.trim()}</dt><dd className="text-muted">{v.join(':').trim()}</dd></div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </div>
      </section>
      {related.length > 0 && (
        <section className="section bg-ivory-warm pt-16">
          <div className="wrap">
            <h2 className="h2 mb-8 text-[34px] md:text-[42px]">{tx('You may also like', 'ሊወዱት የሚችሉት')}</h2>
            <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}

/** The cart. */
export function CartPage() {
  const { tx } = useSite();
  const { lines, setQty, remove, total } = useCart();
  return (
    <section className="section pt-10 md:pt-14">
      <div className="wrap">
        <h1 className="h2 mb-8">{tx('Your cart', 'የእርስዎ ጋሪ')}</h1>
        {lines.length === 0 ? (
          <div className="flex flex-col items-start gap-5">
            <p className="text-muted">{tx('Your cart is empty.', 'ጋሪዎ ባዶ ነው።')}</p>
            <Link href="/products" className="btn btn-ink">{tx('Explore products', 'ምርቶችን ይመልከቱ')}</Link>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
            <ul className="divide-y divide-ivory-line border-y border-ivory-line">
              {lines.map((l, i) => (
                <li key={`${l.productId}-${l.size}-${l.color}`} className="flex gap-4 py-5">
                  <Link href={`/products/${l.slug}`} className="group relative h-28 w-24 flex-none overflow-hidden rounded-xl bg-ivory-warm"><Img src={l.imageUrl} alt={l.name} sizes="96px" /></Link>
                  <div className="flex flex-1 flex-col gap-1">
                    <Link href={`/products/${l.slug}`} className="font-serif text-xl hover:text-teal">{l.name}</Link>
                    <span className="text-sm text-muted">{[l.size, l.color].filter(Boolean).join(' · ')}</span>
                    <span className="text-sm text-muted">{etb(l.price)}</span>
                    <div className="mt-auto flex items-center justify-between gap-3">
                      <div className="flex items-center rounded-full border border-ivory-line">
                        <button type="button" onClick={() => setQty(i, l.quantity - 1)} aria-label={tx('One less', 'አንድ ቀንስ')} className="flex h-10 w-10 items-center justify-center"><Minus className="h-3.5 w-3.5" /></button>
                        <span className="w-8 text-center text-sm font-semibold">{l.quantity}</span>
                        <button type="button" onClick={() => setQty(i, l.quantity + 1)} aria-label={tx('One more', 'አንድ ጨምር')} className="flex h-10 w-10 items-center justify-center"><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                      <span className="font-semibold">{etb(l.price * l.quantity)}</span>
                      <button type="button" onClick={() => remove(i)} aria-label={tx(`Remove ${l.name}`, `${l.name} አስወግድ`)} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-ivory-warm hover:text-ink"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <aside className="flex h-fit flex-col gap-4 rounded-2xl bg-ivory-warm p-6">
              <div className="flex justify-between text-lg"><span>{tx('Total', 'ድምር')}</span><span className="font-semibold">{etb(total)}</span></div>
              <p className="text-sm text-muted">{tx('VAT included. Delivery is arranged and confirmed by our sales team after you order.', 'ተ.እ.ታ ተካቷል። ማድረሻው ካዘዙ በኋላ በሽያጭ ቡድናችን ይወሰናል።')}</p>
              <Link href="/checkout" className="btn btn-ink">{tx('Check out', 'ይክፈሉ')}</Link>
              <Link href="/products" className="text-center text-sm font-semibold text-teal">{tx('Continue shopping', 'ግዢ ይቀጥሉ')}</Link>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
