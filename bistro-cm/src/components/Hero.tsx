'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { rulesAssistant, composeMeal, type AssistantReply } from '@/lib/engine';
import { PRODUCTS, lei, openState, priceOf, resolve } from '@/lib/menu';
import { MOODS, MOOD_BY_ID, forMood, type MoodId } from '@/lib/moods';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { Photo, Qty } from './ProductBits';
import { FeatureCard, TileCard } from './ProductCard';
import { Arrow, Send, Shuffle, Spark, X } from './icons';

const EXAMPLES = ['Suntem 3 persoane și avem un buget de 120 lei', 'Vreau ceva cu pui, fără ceapă', 'Recomandă-mi ceva consistent', 'Ce pot mânca sub 35 lei?'];

/** două benzi de fotografii reale care curg lent în spatele titlului */
function Ribbon({ items, reverse, className = '' }: { items: Product[]; reverse?: boolean; className?: string }) {
  const open = useStore((s) => s.openProduct);
  return (
    <div className={`flex w-max gap-3 md:gap-4 ${className}`} style={{ animation: `ribbon ${reverse ? 70 : 58}s linear infinite ${reverse ? 'reverse' : ''}` }}>
      {[...items, ...items].map((p, i) => (
        <button key={i} type="button" tabIndex={-1} aria-hidden={i >= items.length} onClick={() => open(p.id, 'hero')} aria-label={p.name}
          className="relative h-[30vw] max-h-[230px] min-h-[130px] w-[42vw] max-w-[330px] shrink-0 overflow-hidden rounded-[1.6rem] md:rounded-[2rem]">
          <Photo p={p} sizes="(min-width:900px) 330px, 42vw" eager={i < 4} />
        </button>
      ))}
    </div>
  );
}

function Rail({ products, origin }: { products: Product[]; origin: string }) {
  return (
    <div className="noscroll -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4">
      <AnimatePresence mode="popLayout" initial={false}>
        {products.map((p, i) => (
          <motion.div key={p.id} layout initial={{ opacity: 0, y: 26, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30, delay: Math.min(i, 8) * 0.035 }} className="w-[68vw] max-w-[300px] shrink-0 snap-start md:w-auto md:max-w-none">
            <TileCard p={p} origin={origin} className="h-full" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** „Masa compusă”: alegi câți sunteți și bugetul, primești instant o masă completă din meniul real */
function Composer({ initial, onClose }: { initial?: { persons: number; budget: number }; onClose?: () => void }) {
  const s = useStore((x) => x.settings); const add = useStore((x) => x.add); const setSheet = useStore((x) => x.setSheet);
  const [persons, setPersons] = useState(initial?.persons ?? 3); const [budget, setBudget] = useState(initial?.budget ?? 150); const [seed, setSeed] = useState(0);
  const pool = useMemo(() => PRODUCTS.filter((p) => resolve(p, s).available), [s]);
  const bundle = useMemo(() => composeMeal(persons, budget, pool, s, seed), [persons, budget, pool, s, seed]);
  const lo = persons * 30, hi = Math.max(persons * 90, 200);
  return (
    <div className="glass rounded-[2rem] p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div><p className="eyebrow">Masa compusă</p><p className="mt-1 font-display text-xl font-bold tracking-tight md:text-2xl">Câți sunteți și cât vreți să cheltuiți?</p></div>
        {onClose && <button className="btn-ghost !min-h-[40px] !w-10 !px-0" onClick={onClose} aria-label="Închide"><X size={18} /></button>}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-[auto_1fr] md:items-center md:gap-8">
        <div className="flex items-center gap-3"><Qty value={persons} onChange={(n) => { setPersons(n); setBudget((b) => Math.max(b, n * 30)); }} min={1} max={12} label="Număr de persoane" /><span className="text-sm text-ink/65">{persons === 1 ? 'persoană' : 'persoane'}</span></div>
        <label className="block">
          <span className="flex items-baseline justify-between text-sm text-ink/65"><span>Buget total</span><span className="tnum font-display text-2xl font-bold text-ink">{lei(budget)}</span></span>
          <input type="range" min={lo} max={hi} step={5} value={Math.min(Math.max(budget, lo), hi)} onChange={(e) => setBudget(+e.target.value)} className="range mt-2 w-full" aria-label="Buget total în lei" />
        </label>
      </div>
      <div className="mt-4" aria-live="polite">
        {bundle ? (
          <>
            <ul className="noscroll -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              <AnimatePresence mode="popLayout" initial={false}>
                {bundle.items.map(({ product: p, qty }) => (
                  <motion.li key={p.id} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="flex shrink-0 items-center gap-2.5 rounded-full bg-ink/[.07] py-1.5 pl-1.5 pr-4">
                    {p.img ? <span className="h-10 w-10 overflow-hidden rounded-full"><Photo p={p} sizes="80px" /></span> : <span className="grid h-10 w-10 place-items-center rounded-full bg-ink/10 font-serif italic" aria-hidden>{p.name[0]}</span>}
                    <span className="text-sm font-medium">{qty > 1 && <b className="tnum mr-1">{qty}×</b>}{p.name}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button className="btn-primary w-full whitespace-nowrap md:w-auto" onClick={() => { bundle.items.forEach((i) => add(i.product.id, {}, i.qty)); setSheet('cart'); }}>Pune tot în coș · {lei(bundle.total)}</button>
              <button className="btn-ghost" onClick={() => setSeed((n) => n + 1)}><Shuffle size={18} /> Altă variantă</button>
              <span className="text-sm text-ink/60">≈ {lei(bundle.perPerson)} de persoană{s?.ordering.packagingFees !== false ? ', ambalaj inclus' : ''}</span>
            </div>
          </>
        ) : <p className="rounded-2xl bg-ink/[.06] p-4 text-sm text-ink/70">Bugetul este prea mic pentru câte un fel principal de persoană. Mărește bugetul sau reduce numărul de persoane.</p>}
      </div>
    </div>
  );
}

export function Hero() {
  const s = useStore((x) => x.settings); const add = useStore((x) => x.add); const setSheet = useStore((x) => x.setSheet); const open = useStore((x) => x.openProduct);
  const now = useNow();
  const [mood, setMood] = useState<MoodId | null>(null); const [nonce, setNonce] = useState(0);
  const [q, setQ] = useState(''); const [reply, setReply] = useState<AssistantReply | null>(null); const [seed, setSeed] = useState(0); const [asked, setAsked] = useState('');
  const [focus, setFocus] = useState(false); const [showAll, setShowAll] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  const photos = useMemo(() => PRODUCTS.filter((p) => p.img && (p.ratio ?? 0) > 1.2 && !['sosuri', 'garnituri', 'salate-si-muraturi', 'bauturi', 'bere'].includes(p.cat) && resolve(p, s).available), [s]);
  const half = Math.ceil(photos.length / 2);
  const moodList = useMemo(() => (mood ? forMood(mood, s) : []), [mood, s]);
  const surprise = mood === 'surpriza' && moodList.length ? moodList[(nonce * 7 + 3) % moodList.length] : null;
  const state = now ? openState(s, now) : null;

  const reveal = () => requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  const pickMood = (id: MoodId) => { setReply(null); setShowAll(false); if (id === 'surpriza') setNonce((n) => n + 1 + Math.floor(Math.random() * 5)); setMood((m) => (m === id && id !== 'surpriza' ? null : id)); reveal(); };
  const ask = (text: string, sd = 0) => {
    const t = text.trim(); if (!t) return;
    setMood(null); setAsked(t); setSeed(sd); setReply(rulesAssistant.reply(t, s, sd) as AssistantReply); reveal();
  };
  const clear = () => { setReply(null); setMood(null); setQ(''); };
  const active = !!mood || !!reply;

  return (
    <section className="relative" aria-labelledby="titlu">
      <style>{`@keyframes ribbon{to{transform:translate3d(-50%,0,0)}}
      .range{-webkit-appearance:none;appearance:none;height:44px;background:transparent;cursor:pointer}
      .range::-webkit-slider-runnable-track{height:8px;border-radius:99px;background:rgb(var(--ink)/.14)}
      .range::-moz-range-track{height:8px;border-radius:99px;background:rgb(var(--ink)/.14)}
      .range::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:30px;margin-top:-11px;border-radius:50%;background:rgb(var(--ember));border:4px solid rgb(var(--surface));box-shadow:0 4px 14px rgb(0 0 0/.35)}
      .range::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:rgb(var(--ember));border:4px solid rgb(var(--surface))}`}</style>

      {/* scena: fotografii reale în mișcare lentă, sub un văl care păstrează textul lizibil */}
      <div className="absolute inset-x-0 top-0 -z-10 h-[78svh] min-h-[560px] overflow-hidden" aria-hidden={false}>
        <motion.div className="absolute inset-0 flex flex-col justify-center gap-3 md:gap-4" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: active ? 0.35 : 1, scale: 1 }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }} style={{ rotate: -4 }}>
          <Ribbon items={photos.slice(0, half)} />
          <Ribbon items={photos.slice(half)} reverse className="-ml-[20vw]" />
          <Ribbon items={[...photos.slice(half - 4), ...photos.slice(0, half - 4)]} className="-ml-[9vw] hidden md:flex" />
        </motion.div>
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,rgb(var(--bg)/.94)_0%,rgb(var(--bg)/.8)_38%,rgb(var(--bg)/.38)_72%,rgb(var(--bg)/.22)_100%)] max-md:bg-[linear-gradient(180deg,rgb(var(--bg)/.82)_0%,rgb(var(--bg)/.74)_55%,rgb(var(--bg)/.5)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-bg via-bg/85 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-bg/90 to-transparent" />
      </div>

      <div className="mx-auto flex min-h-[70svh] max-w-6xl flex-col justify-center px-4 pb-6 pt-24 md:pt-28">
        <motion.div initial="h" animate="v" variants={{ v: { transition: { staggerChildren: 0.09, delayChildren: 0.15 } } }}>
          {state && (
            <motion.p variants={{ h: { opacity: 0, y: 12 }, v: { opacity: 1, y: 0 } }} className="mb-5 inline-flex items-center gap-2 rounded-full glass px-3.5 py-1.5 text-[13px] font-medium">
              <span className={`h-2 w-2 rounded-full ${state.open ? 'bg-leaf' : 'bg-ink/40'}`} />{state.label}
            </motion.p>
          )}
          <h1 id="titlu" className="font-display text-[clamp(3.1rem,14.5vw,9.5rem)] font-extrabold leading-[.86] tracking-[-.045em]">
            <span className="block overflow-hidden pb-[.08em]"><motion.span className="block" variants={{ h: { y: '105%' }, v: { y: 0 } }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>Ce poftă ai</motion.span></span>
            <span className="block overflow-hidden pb-[.14em]"><motion.span className="block font-serif font-normal italic tracking-[-.02em] text-ember" variants={{ h: { y: '105%' }, v: { y: 0 } }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>astăzi?</motion.span></span>
          </h1>
          <motion.p variants={{ h: { opacity: 0, y: 14 }, v: { opacity: 1, y: 0 } }} className="mt-3 max-w-xl text-[1.05rem] text-ink/75 md:text-xl">Tu alegi. Noi gătim. Pofta devine realitate.</motion.p>

          {/* comanda într-o frază */}
          <motion.form variants={{ h: { opacity: 0, y: 18 }, v: { opacity: 1, y: 0 } }} onSubmit={(e) => { e.preventDefault(); ask(q); (document.activeElement as HTMLElement)?.blur(); }} role="search" aria-label="Asistent de comandă"
            className="glass mt-7 flex max-w-2xl items-center gap-2 rounded-full p-1.5 pl-5 transition-shadow focus-within:shadow-[0_0_0_4px_rgb(var(--ember)/.18),var(--shadow)]">
            <Spark size={20} className="shrink-0 text-ember" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} enterKeyHint="search" autoComplete="off"
              placeholder="Spune-mi ce poftă ai…" aria-label="Scrie ce ai vrea să mănânci, pentru câte persoane sau cu ce buget" className="min-h-[46px] min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink/50" />
            <button type="submit" disabled={!q.trim()} className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-ink text-bg transition active:scale-90 disabled:opacity-30" aria-label="Trimite"><Send size={20} /></button>
          </motion.form>
          <AnimatePresence initial={false}>
            {focus && !q && (
              <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="max-w-2xl overflow-hidden">
                <li className="flex flex-wrap gap-2 pt-3">{EXAMPLES.map((ex) => <button key={ex} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(ex); ask(ex); }} className="rounded-full border border-ink/15 px-3.5 py-2 text-left text-[13px] text-ink/75 transition hover:bg-ink/10">„{ex}”</button>)}</li>
              </motion.ul>
            )}
          </AnimatePresence>

          {/* stări de poftă */}
          <motion.div variants={{ h: { opacity: 0, y: 18 }, v: { opacity: 1, y: 0 } }} className="noscroll -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Alege după poftă">
            {MOODS.map((m) => (
              <button key={m.id} type="button" aria-pressed={mood === m.id} onClick={() => pickMood(m.id)}
                className={`relative min-h-[46px] shrink-0 rounded-full px-[1.15rem] text-[15px] font-medium transition active:scale-95 ${mood === m.id ? 'text-bg' : 'glass text-ink hover:bg-ink/10'}`}>
                {mood === m.id && <motion.span layoutId="mood-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="relative flex items-center gap-2">{m.id === 'surpriza' && <Shuffle size={16} />}{m.label}</span>
              </button>
            ))}
          </motion.div>
        </motion.div>
      </div>

      {/* rezultatele apar pe loc, fără navigare */}
      <div ref={resultsRef} className="mx-auto max-w-6xl scroll-mt-24 px-4" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {mood && mood !== 'surpriza' && (
            <motion.div key={'m-' + mood} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="pb-10">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div><p className="eyebrow">{MOOD_BY_ID[mood].why}</p><h2 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-4xl">{MOOD_BY_ID[mood].label}</h2></div>
                <button className="btn-ghost !min-h-[40px] shrink-0 !px-4 text-sm" onClick={clear}>Închide</button>
              </div>
              {mood === 'grup' && <div className="mb-4"><Composer /></div>}
              {moodList.length ? <Rail products={showAll ? moodList : moodList.slice(0, 8)} origin={'mood-' + mood} /> : <p className="card p-5 text-ink/70">Momentan niciun preparat disponibil nu se potrivește.</p>}
              {!showAll && moodList.length > 8 && <button className="btn-ghost mt-2" onClick={() => setShowAll(true)}>Arată toate cele {moodList.length} <Arrow size={16} /></button>}
            </motion.div>
          )}
          {surprise && (
            <motion.div key={'s-' + nonce} initial={{ opacity: 0, rotateX: -35, y: 30 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }} style={{ transformPerspective: 1200 }} className="pb-10">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div><p className="eyebrow">O alegere la întâmplare din meniu</p><h2 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-4xl">Ce-ai zice de asta?</h2></div>
                <div className="flex gap-2"><button className="btn-ghost !min-h-[40px] !px-4 text-sm" onClick={() => setNonce((n) => n + 1)}><Shuffle size={16} /> Altceva</button><button className="btn-ghost !min-h-[40px] !px-4 text-sm" onClick={clear}>Închide</button></div>
              </div>
              {surprise.img ? <FeatureCard p={surprise} origin="surprise" className="aspect-[4/5] md:aspect-[21/9]" /> : <div className="max-w-sm"><TileCard p={surprise} origin="surprise" /></div>}
            </motion.div>
          )}
          {reply && (
            <motion.div key={'r-' + asked + seed} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="pb-10">
              <div className="glass mb-4 rounded-[2rem] p-5 md:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="eyebrow truncate">„{asked}”</p><p className="mt-2 font-display text-xl font-bold leading-snug tracking-tight md:text-2xl">{reply.text}</p></div>
                  <button className="btn-ghost !min-h-[40px] !w-10 shrink-0 !px-0" onClick={clear} aria-label="Închide răspunsul"><X size={18} /></button>
                </div>
                {reply.notes.map((n) => <p key={n} className="mt-2 text-sm text-ink/65">{n}</p>)}
                {reply.bundle && (
                  <>
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {reply.bundle.items.map(({ product: p, qty }) => (
                        <li key={p.id}><button type="button" onClick={() => open(p.id, 'bundle')} className="flex w-full items-center gap-3 rounded-2xl bg-ink/[.06] p-2 pr-4 text-left transition hover:bg-ink/10">
                          {p.img ? <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl"><Photo p={p} sizes="112px" /></span> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-ink/10 font-serif text-2xl italic text-ink/40" aria-hidden>{p.name[0]}</span>}
                          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{qty > 1 && <span className="tnum">{qty}× </span>}{p.name}</span><span className="text-sm text-ink/60">{[p.weight, lei(priceOf(p, s).price)].filter(Boolean).join(' · ')}</span></span>
                        </button></li>
                      ))}
                    </ul>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button className="btn-primary w-full whitespace-nowrap sm:w-auto" onClick={() => { reply.bundle!.items.forEach((i) => add(i.product.id, {}, i.qty)); setSheet('cart'); }}>Pune tot în coș · {lei(reply.bundle.total)}</button>
                      <button className="btn-ghost" onClick={() => ask(asked, seed + 1)}><Shuffle size={18} /> Altă variantă</button>
                    </div>
                  </>
                )}
              </div>
              {!reply.bundle && reply.products.length > 0 && <Rail products={reply.products} origin="ask" />}
              {!reply.bundle && reply.products.length > 1 && reply.products.length >= 12 && <button className="btn-ghost mt-1" onClick={() => ask(asked, seed + 1)}><Shuffle size={18} /> Alte sugestii</button>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
export { Composer, Rail };
