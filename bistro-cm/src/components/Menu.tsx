'use client';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BY_ID, CATEGORIES, DRINK_CATS, PRODUCTS, SIDE_CATS, norm, resolve } from '@/lib/menu';
import { useDesktop } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { FeatureCard, RowCard, TileCard } from './ProductCard';
import { Search, X } from './icons';

const COMPACT = (id: string) => SIDE_CATS.has(id) || DRINK_CATS.has(id);

function Section({ id, title, index, products, desktop }: { id: string; title: string; index: number; products: Product[]; desktop: boolean }) {
  const feature = COMPACT(id) ? undefined : products.find((p) => p.img && (p.ratio ?? 0) > 1.2);
  const rest = products.filter((p) => p !== feature);
  return (
    <section id={`cat-${id}`} data-cat={id} aria-labelledby={`h-${id}`} className="scroll-mt-36 py-8 md:scroll-mt-40 md:py-12" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 900px' }}>
      <motion.header initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-10% 0px' }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className="mb-5 flex items-end gap-4 md:mb-7">
        <span className="tnum font-serif text-5xl italic leading-none text-ember md:text-7xl" aria-hidden>{String(index + 1).padStart(2, '0')}</span>
        <div className="min-w-0 pb-1"><h2 id={`h-${id}`} className="font-display text-[2rem] font-extrabold leading-none tracking-[-.03em] md:text-5xl">{title}</h2><p className="mt-1.5 text-sm text-ink/55">{products.length} {products.length === 1 ? 'preparat' : 'preparate'}</p></div>
      </motion.header>
      {COMPACT(id) ? (
        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">{products.map((p) => <RowCard key={p.id} p={p} origin={`m-${id}`} />)}</div>
      ) : desktop ? (
        <div className="grid grid-cols-3 gap-4 lg:grid-cols-4">
          {feature && <FeatureCard p={feature} origin={`m-${id}`} className="col-span-2 row-span-2 min-h-[440px]" />}
          {rest.map((p) => <TileCard key={p.id} p={p} origin={`m-${id}`} />)}
        </div>
      ) : (
        <div className="grid gap-2.5">
          {feature && <FeatureCard p={feature} origin={`m-${id}`} className="mb-1 aspect-[4/5]" />}
          {rest.map((p) => <RowCard key={p.id} p={p} origin={`m-${id}`} />)}
        </div>
      )}
    </section>
  );
}

export function Menu() {
  const s = useStore((x) => x.settings); const desktop = useDesktop();
  const [active, setActive] = useState(CATEGORIES[0].id); const [q, setQ] = useState(''); const [searching, setSearching] = useState(false);
  const bar = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null);
  const cats = useMemo(() => CATEGORIES.filter((c) => !s?.hiddenCategories.includes(c.id)), [s]);

  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.cat!); }, { rootMargin: '-25% 0px -65% 0px' });
    document.querySelectorAll('[data-cat]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [cats, q]);
  useEffect(() => { const el = bar.current?.querySelector<HTMLElement>(`[data-chip="${active}"]`); if (el && bar.current) bar.current.scrollTo({ left: el.offsetLeft - bar.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' }); }, [active]);

  const nq = norm(q.trim());
  const found = useMemo(() => (nq.length < 2 ? [] : PRODUCTS.filter((p) => norm(resolve(p, s).name + ' ' + p.desc).includes(nq) && !s?.hiddenCategories.includes(p.cat))), [nq, s]);

  return (
    <div id="meniu" className="scroll-mt-20">
      <div className="sticky top-[66px] z-30 -mx-4 px-2 py-2 md:mx-0 md:px-0">
        <nav aria-label="Categorii meniu" className="glass flex items-center gap-1 rounded-full p-1.5">
          {searching ? (
            <div className="flex flex-1 items-center gap-2 pl-3"><Search size={18} className="shrink-0 text-ink/50" />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută în meniu…" aria-label="Caută în meniu" enterKeyHint="search" className="min-h-[40px] min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink/45" />
              <button className="grid h-10 w-10 place-items-center rounded-full bg-ink/10" onClick={() => { setQ(''); setSearching(false); }} aria-label="Închide căutarea"><X size={16} /></button></div>
          ) : (
            <>
              <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink/[.08] transition hover:bg-ink/15" onClick={() => { setSearching(true); setTimeout(() => input.current?.focus(), 30); }} aria-label="Caută în meniu"><Search size={17} /></button>
              <div ref={bar} className="noscroll flex flex-1 gap-1 overflow-x-auto scroll-smooth">
                {cats.map((c) => (
                  <a key={c.id} href={`#cat-${c.id}`} data-chip={c.id} aria-current={active === c.id ? 'true' : undefined}
                    className={`relative flex min-h-[40px] shrink-0 items-center rounded-full px-3.5 text-sm font-medium transition ${active === c.id ? 'text-bg' : 'text-ink/70 hover:text-ink'}`}>
                    {active === c.id && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                    <span className="relative whitespace-nowrap">{c.title}</span>
                  </a>
                ))}
              </div>
            </>
          )}
        </nav>
      </div>

      {nq.length >= 2 ? (
        <section className="py-8" aria-live="polite">
          <h2 className="mb-4 font-display text-2xl font-bold tracking-tight">{found.length ? `${found.length} ${found.length === 1 ? 'rezultat' : 'rezultate'} pentru „${q.trim()}”` : `Nimic în meniu pentru „${q.trim()}”`}</h2>
          <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">{found.map((p) => <RowCard key={p.id} p={p} origin="search" />)}</div>
        </section>
      ) : cats.map((c, i) => <Section key={c.id} id={c.id} title={c.title} index={i} desktop={desktop} products={c.productIds.map((id) => BY_ID[id])} />)}
    </div>
  );
}
