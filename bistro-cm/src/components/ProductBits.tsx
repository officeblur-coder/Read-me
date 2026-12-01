'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { ALCOHOL_CATS, GROUPS, lei, priceOf, resolve } from '@/lib/menu';
import { useStore } from '@/lib/store';
import { track } from '@/lib/analytics';
import type { Product } from '@/lib/types';
import { Check, Plus } from './icons';

export function imgSrc(img: string, small = false) { return img.startsWith('/menu/') && !/\.\w+$/.test(img) ? `${img}${small ? '-s' : ''}.webp` : img; }

export function Photo({ p, className = '', sizes = '(min-width: 900px) 33vw, 80vw', eager }: { p: Product; className?: string; sizes?: string; eager?: boolean }) {
  const s = useStore((x) => x.settings); const img = resolve(p, s).img;
  if (!img) return null;
  const variants = img.startsWith('/menu/') && !/\.\w+$/.test(img);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={imgSrc(img, true)} srcSet={variants ? `${img}-s.webp 520w, ${img}.webp 1100w` : undefined} sizes={variants ? sizes : undefined}
      alt={p.name} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
      className={`h-full w-full object-cover ${className}`} style={{ backgroundColor: p.tone ?? undefined }} />
  );
}

export function Price({ p, className = '' }: { p: Product; className?: string }) {
  const s = useStore((x) => x.settings); const { price, base, offer } = priceOf(p, s);
  return (
    <span className={`tnum whitespace-nowrap font-semibold ${className}`}>
      {offer && <s className="mr-1.5 text-[.8em] font-normal text-ink/50"><span className="sr-only">preț vechi </span>{lei(base)}</s>}
      {lei(price)}
    </span>
  );
}
export const needsChoice = (p: Product, adult: boolean) => p.groupIds.some((g) => GROUPS[g].min > 0) || (ALCOHOL_CATS.has(p.cat) && !adult);

/** adaugă direct în coș; dacă produsul cere o alegere obligatorie, deschide panoul produsului */
export function useQuickAdd() {
  const add = useStore((s) => s.add), open = useStore((s) => s.openProduct), adult = useStore((s) => s.adult), settings = useStore((s) => s.settings);
  return (p: Product, origin?: string) => {
    if (needsChoice(p, adult)) { open(p.id, origin); return false; }
    add(p.id);
    track('add_to_cart', { value: priceOf(p, settings).price, items: [{ item_id: p.id, item_name: p.name, price: priceOf(p, settings).price, quantity: 1 }] });
    return true;
  };
}

export function AddButton({ p, origin, size = 44, className = '' }: { p: Product; origin?: string; size?: number; className?: string }) {
  const quick = useQuickAdd(); const [done, setDone] = useState(0);
  const adult = useStore((s) => s.adult); const choice = needsChoice(p, adult);
  return (
    <motion.button
      type="button" whileTap={{ scale: 0.88 }} aria-label={choice ? `Alege opțiuni pentru ${p.name}` : `Adaugă ${p.name} în coș`}
      onClick={(e) => { e.stopPropagation(); if (quick(p, origin)) { setDone((n) => n + 1); setTimeout(() => setDone((n) => Math.max(0, n - 1)), 900); } }}
      className={`relative grid shrink-0 place-items-center rounded-full bg-ember text-onember shadow-[0_8px_22px_-8px_rgb(var(--ember)/.8)] ${className}`} style={{ width: size, height: size }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {done > 0
          ? <motion.span key="c" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 22 }}><Check size={size * 0.45} strokeWidth={2.6} /></motion.span>
          : <motion.span key="p" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Plus size={size * 0.45} strokeWidth={2.4} /></motion.span>}
      </AnimatePresence>
      {done > 0 && <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-ember" style={{ animation: 'pulse-ring .6s ease-out forwards' }} />}
    </motion.button>
  );
}
export function Qty({ value, onChange, min = 0, max = 30, label, small }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; small?: boolean }) {
  const s = small ? 'h-9 w-9' : 'h-11 w-11';
  return (
    <div className="inline-flex items-center rounded-full bg-ink/[.07]" role="group" aria-label={label}>
      <button type="button" className={`${s} grid place-items-center rounded-full transition active:scale-90 disabled:opacity-30`} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Mai puțin"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M5 12h14" /></svg></button>
      <span className="tnum min-w-[1.6rem] text-center font-semibold" aria-live="polite">{value}</span>
      <button type="button" className={`${s} grid place-items-center rounded-full transition active:scale-90 disabled:opacity-30`} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Mai mult"><Plus size={16} strokeWidth={2.4} /></button>
    </div>
  );
}
