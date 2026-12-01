'use client';
import { useMemo, useState } from 'react';
import type { Product, ProductOverride } from '@/lib/types';
import { BY_ID, CATEGORIES, lei, norm, resolve } from '@/lib/menu';
import { useSettings } from './settings';
import { Icon } from './icons';
import { Empty, ErrorNote, Field, Modal, NumInput, Toggle } from './ui';

/** imaginile din meniu sunt stocate ca „/menu/<id>” (+ „-s.webp” miniatură / „.webp” mare); o imagine setată manual se folosește ca atare */
export function imgSrc(img: string | null, small = true) {
  if (!img) return null;
  if (/^\/menu\/[\w-]+$/.test(img)) return `${img}${small ? '-s' : ''}.webp`;
  return img;
}

function cleanOverride(p: Product, o: ProductOverride): ProductOverride | null {
  const out: ProductOverride = {};
  if (o.price != null && o.price !== p.price) out.price = o.price;
  if (o.available === false) out.available = false;
  if (o.name != null && o.name.trim() && o.name.trim() !== p.name) out.name = o.name.trim();
  if (o.desc != null && o.desc.trim() !== p.desc) out.desc = o.desc.trim();
  if (o.img !== undefined && o.img !== p.img) out.img = o.img;
  if (o.allergens && o.allergens.trim()) out.allergens = o.allergens.trim();
  return Object.keys(out).length ? out : null;
}

export default function MenuTab() {
  const { settings, save } = useSettings();
  const s = settings!;
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const setOverride = async (p: Product, change: ProductOverride) => {
    setError(null);
    const merged = cleanOverride(p, { ...s.overrides[p.id], ...change });
    const overrides = { ...s.overrides };
    if (merged) overrides[p.id] = merged; else delete overrides[p.id];
    const err = await save({ overrides }, { optimistic: true });
    if (err) setError(`„${p.name}”: modificarea nu a fost salvată. ${err}`);
    return err;
  };
  const toggleCat = async (id: string, visible: boolean) => {
    setError(null);
    const hiddenCategories = visible ? s.hiddenCategories.filter((x) => x !== id) : [...new Set([...s.hiddenCategories, id])];
    const err = await save({ hiddenCategories }, { optimistic: true });
    if (err) setError(`Categoria nu a fost actualizată. ${err}`);
  };

  const nq = norm(q.trim());
  const groups = useMemo(() => CATEGORIES
    .filter((c) => cat === 'all' || c.id === cat)
    .map((c) => ({
      c,
      products: c.productIds.map((id) => BY_ID[id]).filter((p): p is Product => !!p)
        .filter((p) => !nq || norm(`${s.overrides[p.id]?.name ?? ''} ${p.name} ${p.desc}`).includes(nq)),
    }))
    .filter((g) => g.products.length > 0 || (!nq && cat !== 'all')), [cat, nq, s.overrides]);
  const unavailable = Object.values(s.overrides).filter((o) => o.available === false).length;

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/50" />
          <input type="search" className="field !pl-11" placeholder="Caută un produs…" aria-label="Caută un produs" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 text-ink/65">Categorie</span>
          <select className="field sm:!w-64" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">Toate categoriile</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.title}{s.hiddenCategories.includes(c.id) ? ' (ascunsă)' : ''}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-ink/65">
        {unavailable > 0 ? `${unavailable} ${unavailable === 1 ? 'produs marcat indisponibil' : 'produse marcate indisponibile'}. ` : ''}
        Modificările se salvează imediat și apar pe site la următoarea încărcare.
      </p>
      <ErrorNote>{error}</ErrorNote>

      {groups.length === 0 && <Empty title="Niciun produs găsit.">Încearcă alt cuvânt sau altă categorie.</Empty>}

      {groups.map(({ c, products }) => {
        const hidden = s.hiddenCategories.includes(c.id);
        return (
          <section key={c.id} className="card overflow-hidden" aria-labelledby={`cat-${c.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-4 py-3">
              <h2 id={`cat-${c.id}`} className="font-display text-lg font-semibold">
                {c.title} <span className="ml-1 text-sm font-normal text-ink/60">{products.length === 1 ? '1 produs' : `${products.length} produse`}</span>
              </h2>
              <div className="flex items-center gap-2 text-sm">
                <span className={hidden ? 'font-semibold text-danger' : 'text-ink/65'}>{hidden ? 'Ascunsă pe site' : 'Vizibilă pe site'}</span>
                <Toggle compact checked={!hidden} onChange={(v) => void toggleCat(c.id, v)} label={`Categoria ${c.title} vizibilă pe site`} />
              </div>
            </div>
            <ul className="divide-y divide-ink/10">
              {products.map((p) => <ProductRow key={p.id} p={p} override={s.overrides[p.id]} catHidden={hidden} onChange={(ch) => setOverride(p, ch)} onEdit={() => setEditing(p.id)} />)}
            </ul>
          </section>
        );
      })}

      {editing && BY_ID[editing] && (
        <EditDialog p={BY_ID[editing]} override={s.overrides[editing]} onClose={() => setEditing(null)}
          onSave={async (o) => {
            const p = BY_ID[editing];
            const merged = cleanOverride(p, o);
            const overrides = { ...s.overrides };
            if (merged) overrides[p.id] = merged; else delete overrides[p.id];
            return save({ overrides });
          }} />
      )}
    </div>
  );
}

function Thumb({ src, size = 'h-14 w-14' }: { src: string | null; size?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!src || broken === src) {
    return <div className={`${size} flex shrink-0 items-center justify-center rounded-2xl bg-ink/[.07] text-[10px] text-ink/50`}>{src ? 'imagine invalidă' : 'fără foto'}</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} className={`${size} shrink-0 rounded-2xl object-cover`} />;
}

function ProductRow({ p, override, catHidden, onChange, onEdit }: { p: Product; override?: ProductOverride; catHidden: boolean; onChange: (o: ProductOverride) => Promise<string | null>; onEdit: () => void }) {
  const r = resolve(p, { overrides: override ? { [p.id]: override } : {}, offers: [], hiddenCategories: [] });
  const [price, setPrice] = useState<number | null>(r.price);
  const [syncedPrice, setSyncedPrice] = useState(r.price);
  if (syncedPrice !== r.price) { setSyncedPrice(r.price); setPrice(r.price); }
  const commit = async () => {
    if (price == null || !(price > 0) || price > 10000) { setPrice(r.price); return; }
    if (price !== r.price) await onChange({ price });
  };
  const changed = !!override && Object.keys(override).some((k) => k !== 'available');
  return (
    <li className={`flex flex-wrap items-center gap-3 px-4 py-3 ${r.available ? '' : 'bg-ink/[.03]'}`}>
      <Thumb src={imgSrc(r.img)} />
      <div className="min-w-0 flex-1 basis-48">
        <p className={`font-medium ${r.available ? '' : 'text-ink/60 line-through'}`}>{r.name}</p>
        <p className="truncate text-sm text-ink/60">{[p.weight, r.desc].filter(Boolean).join(' · ') || 'Fără descriere'}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink/60">
          {changed && <span className="font-semibold text-ink/80">Modificat față de meniul inițial{override?.price != null ? ` (preț inițial ${lei(p.price)})` : ''}</span>}
          {r.allergens && <span>Alergeni: {r.allergens}</span>}
          {catHidden && <span className="font-semibold text-danger">Categorie ascunsă</span>}
        </p>
      </div>
      <label className="flex items-center gap-1.5 text-sm text-ink/65">
        <span className="sr-only">Preț pentru {r.name}, în lei</span>
        <NumInput value={price} onChange={setPrice} onCommit={() => void commit()} className="field !min-h-[44px] !w-24 text-right font-semibold" />
        lei
      </label>
      <div className="flex items-center gap-1">
        <span className={`w-24 text-right text-sm ${r.available ? 'text-ink/65' : 'font-semibold text-danger'}`}>{r.available ? 'Disponibil' : 'Indisponibil'}</span>
        <Toggle compact checked={r.available} onChange={(v) => void onChange({ available: v })} label={`${r.name} disponibil`} />
      </div>
      <button type="button" className="btn-ghost !min-h-[44px] !px-4 text-sm" onClick={onEdit}><Icon name="edit" size={16} /> Editează</button>
    </li>
  );
}

function EditDialog({ p, override, onClose, onSave }: { p: Product; override?: ProductOverride; onClose: () => void; onSave: (o: ProductOverride) => Promise<string | null> }) {
  const [name, setName] = useState(override?.name ?? p.name);
  const [desc, setDesc] = useState(override?.desc ?? p.desc);
  const [allergens, setAllergens] = useState(override?.allergens ?? '');
  const [price, setPrice] = useState<number | null>(override?.price ?? p.price);
  const [imgMode, setImgMode] = useState<'original' | 'custom' | 'none'>(override?.img === undefined ? 'original' : override.img === null ? 'none' : 'custom');
  const [imgUrl, setImgUrl] = useState(typeof override?.img === 'string' ? override.img : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const img = imgMode === 'original' ? p.img : imgMode === 'none' ? null : imgUrl.trim() || null;
  const submit = async () => {
    if (!name.trim()) { setErr('Denumirea nu poate fi goală.'); return; }
    if (price == null || !(price > 0) || price > 10000) { setErr('Prețul trebuie să fie între 0 și 10000 lei.'); return; }
    if (imgMode === 'custom' && !/^(https:\/\/|\/)\S+$/.test(imgUrl.trim())) { setErr('Adresa imaginii trebuie să înceapă cu https:// sau cu / (cale din folderul public).'); return; }
    setBusy(true); setErr(null);
    const o: ProductOverride = { available: override?.available, name, desc, allergens, price };
    if (imgMode === 'custom') o.img = imgUrl.trim();
    if (imgMode === 'none') o.img = null;
    const e = await onSave(o);
    setBusy(false);
    if (e) setErr(e); else onClose();
  };
  const restore = () => { setName(p.name); setDesc(p.desc); setAllergens(''); setPrice(p.price); setImgMode('original'); setImgUrl(''); };

  return (
    <Modal open onClose={onClose} title={`Editează: ${p.name}`}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label="Denumire">{(id) => <input id={id} className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}</Field>
        <Field label="Descriere">{(id) => <textarea id={id} className="field min-h-[96px] py-3" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={600} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Preț (lei)" hint={`Preț în meniul inițial: ${lei(p.price)}`}>{(id) => <NumInput id={id} value={price} onChange={setPrice} />}</Field>
          <Field label="Alergeni" hint="Text liber, de ex. „gluten, ouă, lapte”">{(id) => <input id={id} className="field" value={allergens} onChange={(e) => setAllergens(e.target.value)} maxLength={200} />}</Field>
        </div>

        <fieldset>
          <legend className="label">Fotografie</legend>
          <div className="flex gap-4">
            <Thumb src={imgSrc(img)} size="h-24 w-24" />
            <div className="flex-1 space-y-1">
              {([['original', p.img ? 'Fotografia din meniu' : 'Fără fotografie (ca în meniu)'], ['custom', 'Altă imagine (adresă URL sau cale)'], ['none', 'Fără fotografie']] as const)
                .filter(([v]) => v !== 'none' || !!p.img)
                .map(([v, label]) => (
                  <label key={v} className="flex min-h-[40px] items-center gap-2 text-[15px]">
                    <input type="radio" name="imgmode" className="h-5 w-5 accent-[rgb(var(--ember))]" checked={imgMode === v} onChange={() => setImgMode(v)} /> {label}
                  </label>
                ))}
            </div>
          </div>
          {imgMode === 'custom' && (
            <input className="field mt-2" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="https://… sau /menu/fisier.webp" aria-label="Adresa imaginii" />
          )}
          <p className="mt-2 text-xs text-ink/60">Încărcarea de fișiere necesită stocare (Supabase Storage) — vezi README.</p>
        </fieldset>

        <ErrorNote>{err}</ErrorNote>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Se salvează…' : 'Salvează'}</button>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Renunță</button>
          <button type="button" className="btn-ghost ml-auto text-sm" onClick={restore} disabled={busy}>Revino la valorile inițiale</button>
        </div>
      </form>
    </Modal>
  );
}
