'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { ALCOHOL_CATS, BY_ID, CAT_BY_ID, GROUPS, lei, priceOf, resolve } from '@/lib/menu';
import { pairings } from '@/lib/moods';
import { missingGroup, optionsTotal, selCount } from '@/lib/pricing';
import { track } from '@/lib/analytics';
import { useDesktop } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { OptionGroup, Product, Selections } from '@/lib/types';
import { AddButton, Photo, Qty } from './ProductBits';
import { Sheet } from './Sheet';
import { Check, Heart, X } from './icons';

function GroupPicker({ g, sel, onChange, invalid }: { g: OptionGroup; sel: Record<string, number>; onChange: (v: Record<string, number>) => void; invalid: boolean }) {
  const required = g.min > 0; const n = Object.values(sel).reduce((a, b) => a + b, 0);
  const [open, setOpen] = useState(required);
  const single = g.max === 1;
  const rule = required ? (g.min === g.max ? `Alege ${g.min}` : `Alege între ${g.min} și ${g.max}`) : 'Opțional';
  const set = (id: string, v: number) => { const next = { ...sel, [id]: v }; if (v <= 0) delete next[id]; onChange(single && v > 0 ? { [id]: 1 } : next); };
  return (
    <fieldset className={`rounded-3xl border p-1 transition ${invalid ? 'border-danger' : 'hairline'}`}>
      <legend className="sr-only">{g.name}</legend>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 rounded-[1.3rem] px-4 py-3 text-left">
        <span><span className="block font-semibold">{g.name}</span><span className={`text-[13px] ${invalid ? 'text-danger' : 'text-ink/55'}`}>{rule}{n > 0 ? ` · ${n} ${n === 1 ? 'ales' : 'alese'}` : ''}</span></span>
        {required && n >= g.min ? <span className="grid h-7 w-7 place-items-center rounded-full bg-leaf/20 text-leaf"><Check size={16} strokeWidth={2.6} /></span>
          : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={`transition ${open ? 'rotate-180' : ''}`} aria-hidden><path d="m6 9 6 6 6-6" /></svg>}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
            {g.options.map((o) => {
              const v = sel[o.id] ?? 0; const full = n >= g.max && v === 0 && !single;
              return (
                <li key={o.id} className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-1.5">
                  <label htmlFor={`${g.id}-${o.id}`} className={`flex-1 text-[15px] ${full ? 'text-ink/40' : ''}`}>{o.name}{o.price > 0 && <span className="tnum ml-2 text-ink/55">+{lei(o.price)}</span>}</label>
                  {single || g.options.length <= 2 && g.max === g.options.length
                    ? <input id={`${g.id}-${o.id}`} type={single ? 'radio' : 'checkbox'} name={g.id} checked={v > 0} onChange={(e) => set(o.id, e.target.checked ? 1 : 0)} className="h-6 w-6 accent-[rgb(var(--ember))]" />
                    : v === 0
                      ? <button id={`${g.id}-${o.id}`} type="button" disabled={full} onClick={() => set(o.id, 1)} className="grid h-9 w-9 place-items-center rounded-full bg-ink/[.08] transition active:scale-90 disabled:opacity-30" aria-label={`Adaugă ${o.name}`}><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg></button>
                      : <Qty small value={v} onChange={(x) => set(o.id, x)} max={v + (g.max - n)} label={o.name} />}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </fieldset>
  );
}

function Body({ p, origin, onClose }: { p: Product; origin: string; onClose: () => void }) {
  const s = useStore((x) => x.settings); const add = useStore((x) => x.add); const adult = useStore((x) => x.adult); const setState = useStore((x) => x.set);
  const fav = useStore((x) => x.favorites.includes(p.id)); const toggleFav = useStore((x) => x.toggleFav); const personal = useStore((x) => x.consent.personalization);
  const lines = useStore((x) => x.lines);
  const desktop = useDesktop(); const r = resolve(p, s); const { price, base, offer } = priceOf(p, s);
  const [sel, setSel] = useState<Selections>({}); const [qty, setQty] = useState(1); const [note, setNote] = useState(''); const [tried, setTried] = useState(false); const [age, setAge] = useState(adult);
  const alcohol = ALCOHOL_CATS.has(p.cat);
  const unit = price + optionsTotal(p.id, sel); const missing = missingGroup(p.id, sel);
  const pairs = useMemo(() => pairings(p, s, lines.map((l) => l.productId)), [p, s, lines]);
  useEffect(() => { track('view_item', { value: price, items: [{ item_id: p.id, item_name: p.name, price, quantity: 1 }] }); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = () => {
    setTried(true);
    if (missing || (alcohol && !age)) { document.querySelector('[data-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (alcohol) setState({ adult: true });
    add(p.id, sel, qty, note.trim() || undefined);
    track('add_to_cart', { value: unit * qty, items: [{ item_id: p.id, item_name: p.name, price: unit, quantity: qty }] });
    onClose();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div className={`relative shrink-0 ${r.img ? 'md:w-[46%]' : 'h-0'}`}>
        {r.img ? (
          <motion.div layoutId={`ph-${origin}-${p.id}`} className="aspect-[4/3] max-h-[34dvh] w-full overflow-hidden md:aspect-auto md:h-full md:max-h-none" style={{ backgroundColor: p.tone ?? undefined }}><Photo p={p} sizes="(min-width:900px) 460px, 100vw" eager /></motion.div>
        ) : null}
        <div className={`absolute right-3 z-10 flex gap-2 ${r.img ? 'top-3 md:left-3 md:right-auto' : 'top-8 md:top-5 md:right-16'}`}>
          {personal && <button onClick={() => toggleFav(p.id)} aria-pressed={fav} aria-label={fav ? 'Scoate de la favorite' : 'Adaugă la favorite'} className={`grid h-11 w-11 place-items-center rounded-full backdrop-blur-md transition active:scale-90 ${r.img ? 'bg-black/45 text-white' : 'bg-ink/10 text-ink'} ${fav ? '!text-[rgb(255,120,90)]' : ''}`}><Heart size={20} filled={fav} /></button>}
          <button onClick={onClose} aria-label="Închide" className={`grid h-11 w-11 place-items-center rounded-full backdrop-blur-md transition active:scale-90 md:hidden ${r.img ? 'bg-black/45 text-white' : 'bg-ink/10 text-ink'}`}><X size={20} /></button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 md:p-7 ${r.img ? '' : 'pt-10'}`}>
          <div className="flex items-start justify-between gap-3">
            <p className={`eyebrow ${r.img ? '' : 'max-md:pr-28'}`}>{CAT_BY_ID[p.cat]?.title}{p.best ? ' · printre cele mai comandate' : ''}{r.img ? '' : ' · fotografie în curs de adăugare'}</p>
            {desktop && <button onClick={onClose} aria-label="Închide" className="btn-ghost -mr-2 -mt-2 !min-h-[40px] !w-10 !px-0"><X size={18} /></button>}
          </div>
          <h2 className="mt-2 font-display text-[2rem] font-extrabold leading-[1] tracking-[-.03em] md:text-[2.6rem]">{r.name}</h2>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="tnum font-display text-2xl font-bold">{lei(price)}</span>
            {offer && <span className="text-sm text-ink/55"><s>{lei(base)}</s> · {offer.title}</span>}
            {p.weight && <span className="rounded-full bg-ink/[.07] px-3 py-1 text-sm font-medium">{p.weight}</span>}
          </p>
          {r.desc && <div className="mt-5"><h3 className="eyebrow">Ingrediente</h3><p className="mt-1.5 text-[15px] leading-relaxed text-ink/80">{r.desc}</p></div>}
          <div className="mt-4"><h3 className="eyebrow">Alergeni</h3><p className="mt-1.5 text-[14px] leading-relaxed text-ink/65">{r.allergens || 'Lista de alergeni nu este încă publicată pentru acest preparat. Dacă ai alergii sau intoleranțe, întreabă restaurantul înainte de a comanda.'}</p></div>
          {!p.weight && <p className="mt-2 text-[13px] text-ink/45">Gramaj necomunicat.</p>}

          {!r.available ? <p className="mt-6 rounded-2xl bg-ink/[.07] p-4 font-medium">Momentan indisponibil.</p> : (
            <>
              {p.groupIds.length > 0 && <div className="mt-6 space-y-3">{p.groupIds.map((gid) => { const inv = tried && (selCount(sel, gid) < GROUPS[gid].min); return <div key={gid} data-invalid={inv}><GroupPicker g={GROUPS[gid]} sel={sel[gid] ?? {}} invalid={inv} onChange={(v) => setSel((x) => ({ ...x, [gid]: v }))} /></div>; })}</div>}
              {alcohol && (
                <label data-invalid={tried && !age} className={`mt-4 flex items-center gap-3 rounded-2xl border p-4 ${tried && !age ? 'border-danger' : 'hairline'}`}>
                  <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="h-6 w-6 accent-[rgb(var(--ember))]" /><span className="text-[15px]">Confirm că am peste 18 ani. Băuturile alcoolice se predau doar persoanelor majore.</span>
                </label>
              )}
              <div className="mt-5"><label htmlFor="pnote" className="label">Observații pentru acest preparat</label><input id="pnote" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="ex. fără ceapă, sos separat" className="field" /></div>
              {s?.ordering.packagingFees !== false && p.packaging && <p className="mt-3 text-[13px] text-ink/55">Ambalaj: +{lei(p.packaging.price)} / porție ({p.packaging.name.replace(/^Ambalaj\s*/i, '').trim() || 'ambalaj'}), afișat separat în coș.</p>}
              {pairs.length > 0 && (
                <div className="mt-6"><h3 className="eyebrow">Merge bine cu</h3>
                  <ul className="noscroll -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 md:-mx-7 md:px-7">
                    {pairs.map((x) => (
                      <li key={x.id} className="flex shrink-0 items-center gap-2.5 rounded-full bg-ink/[.06] py-1.5 pl-1.5 pr-1.5">
                        {x.img ? <span className="h-10 w-10 overflow-hidden rounded-full"><Photo p={x} sizes="80px" /></span> : <span className="grid h-10 w-10 place-items-center rounded-full bg-ink/10 font-serif italic" aria-hidden>{x.name[0]}</span>}
                        <span className="text-sm"><span className="block max-w-[150px] truncate font-medium">{x.name}</span><span className="tnum text-ink/55">{lei(priceOf(x, s).price)}</span></span>
                        <AddButton p={x} size={36} origin="pair" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
        {r.available && (
          <div className="hairline safe-b flex shrink-0 items-center gap-3 border-t px-5 pt-3 md:px-7 md:pb-5">
            <Qty value={qty} onChange={setQty} min={1} label="Cantitate" />
            <button className="btn-primary min-h-[52px] flex-1 text-base" onClick={submit}>
              <span className="whitespace-nowrap">{tried && (missing || (alcohol && !age)) ? 'Alege opțiunile' : 'Adaugă în coș'}</span><span className="tnum whitespace-nowrap opacity-80">· {lei(unit * qty)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProductSheet() {
  const open = useStore((s) => s.productOpen); const close = useStore((s) => s.closeProduct);
  const [last, setLast] = useState(open); useEffect(() => { if (open) setLast(open); }, [open]);
  const cur = open ?? last; const p = cur ? BY_ID[cur.id] : null;
  return <Sheet open={!!open && !!p} onClose={close} label={p?.name ?? 'Produs'} desktop="center" z={70} bare>{p && cur && <Body key={p.id} p={p} origin={cur.origin} onClose={close} />}</Sheet>;
}
