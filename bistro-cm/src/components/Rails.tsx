'use client';
import { useMemo } from 'react';
import { BY_ID, MAIN_CATS, PRODUCTS, lei, resolve } from '@/lib/menu';
import { daypart } from '@/lib/moods';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { Rail } from './Hero';
import { Photo } from './ProductBits';
import { Arrow } from './icons';

const Head = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div className="mb-4"><p className="eyebrow">{eyebrow}</p><h2 className="mt-1 font-display text-3xl font-extrabold tracking-[-.03em] md:text-4xl">{title}</h2></div>
);

/** Interfața vie: selecția se schimbă cu momentul zilei */
export function DaypartRail() {
  const s = useStore((x) => x.settings); const now = useNow();
  const d = useMemo(() => (now ? daypart(s, now) : null), [s, now]);
  if (!d || !d.products.length) return <div className="min-h-[420px]" aria-hidden />;
  return <section className="py-6" aria-label={d.title}><Head eyebrow={d.line} title={d.title} /><Rail products={d.products.slice(0, 8)} origin="day" /></section>;
}

/** Pentru clienții care revin — doar dacă au acceptat personalizarea (date păstrate pe dispozitiv) */
export function ReturningRail() {
  const s = useStore((x) => x.settings); const history = useStore((x) => x.history); const favs = useStore((x) => x.favorites); const hydrated = useStore((x) => x.hydrated);
  const personal = useStore((x) => x.consent.personalization); const setLines = useStore((x) => x.setLines); const add = useStore((x) => x.add); const setSheet = useStore((x) => x.setSheet); const lines = useStore((x) => x.lines);
  const data = useMemo(() => {
    const ok = (id: string) => BY_ID[id] && resolve(BY_ID[id], s).available;
    const count: Record<string, number> = {};
    for (const h of history) for (const l of h.lines) if (ok(l.productId)) count[l.productId] = (count[l.productId] ?? 0) + l.qty;
    const usual = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    const tried = new Set(Object.keys(count)); const triedCats = new Set([...tried].map((id) => BY_ID[id].cat));
    const fresh = PRODUCTS.filter((p) => MAIN_CATS.has(p.cat) && !triedCats.has(p.cat) && p.img && ok(p.id)).slice(0, 8);
    return { usual: usual ? { p: BY_ID[usual[0]], n: usual[1] } : null, last: history[0] ? { ...history[0], lines: history[0].lines.filter((l) => ok(l.productId)) } : null, fresh, favorites: favs.filter(ok).map((id) => BY_ID[id]) };
  }, [history, favs, s]);
  if (!hydrated || !personal || (!history.length && !favs.length)) return null;
  return (
    <section className="space-y-8 py-6" aria-label="Pentru tine">
      {(data.usual || data.last) && (
        <div className="grid gap-3 md:grid-cols-2">
          {data.usual && (
            <div className="glass flex items-center gap-4 rounded-[2rem] p-3 pr-5">
              {data.usual.p.img && <span className="h-24 w-24 shrink-0 overflow-hidden rounded-[1.4rem]"><Photo p={data.usual.p} sizes="200px" /></span>}
              <div className="min-w-0 flex-1"><p className="eyebrow">Pofta ta obișnuită</p><p className="mt-1 truncate font-display text-xl font-bold tracking-tight">{data.usual.p.name}</p><p className="text-sm text-ink/60">{data.usual.n === 1 ? 'Comandat o dată' : `Comandat de ${data.usual.n} ori`}</p></div>
              <button className="btn-primary shrink-0 !px-4" onClick={() => add(data.usual!.p.id)} aria-label={`Adaugă ${data.usual.p.name}`}>Adaugă</button>
            </div>
          )}
          {data.last && data.last.lines.length > 0 && (
            <div className="glass flex items-center gap-4 rounded-[2rem] p-5">
              <div className="min-w-0 flex-1"><p className="eyebrow">Comandă din nou</p><p className="mt-1 line-clamp-2 font-medium leading-snug">{data.last.names.join(', ')}</p><p className="mt-0.5 text-sm text-ink/60">{new Date(data.last.at).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })} · {lei(data.last.total)}</p></div>
              <button className="btn-primary shrink-0 !px-4" onClick={() => { setLines(lines.length ? [...lines, ...data.last!.lines.filter((l) => !lines.some((x) => x.key === l.key))] : data.last!.lines); setSheet('cart'); }}>Repetă <Arrow size={16} /></button>
            </div>
          )}
        </div>
      )}
      {data.favorites.length > 0 && <div><Head eyebrow="Salvate de tine" title="Favoritele tale" /><Rail products={data.favorites} origin="fav" /></div>}
      {history.length > 0 && data.fresh.length > 0 && <div><Head eyebrow="Din categorii pe care nu le-ai încercat" title="Descoperă ceva nou" /><Rail products={data.fresh} origin="new" /></div>}
    </section>
  );
}
