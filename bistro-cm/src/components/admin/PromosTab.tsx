'use client';
import type { Bundle, DayKey, Offer, Promo } from '@/lib/types';
import { BY_ID, CATEGORIES, lei } from '@/lib/menu';
import { newId } from './api';
import { useDraft } from './settings';
import { DAYS } from './HoursTab';
import { ProductPicker } from './ProductPicker';
import { Empty, Field, IconBtn, NumInput, SaveBar, Section, Toggle } from './ui';
import { Icon } from './icons';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toDateInput = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(+d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fromDateInput = (v: string) => (v ? new Date(`${v}T23:59:59`).toISOString() : null);

export default function PromosTab() {
  return (
    <div className="space-y-5">
      <Promos />
      <Offers />
      <Bundles />
    </div>
  );
}

function ActiveSwitch({ active, onChange, name }: { active: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <div className="flex min-h-[48px] items-center gap-1 text-sm">
      <Toggle compact checked={active} onChange={onChange} label={`${name} — activ`} />
      <span className="w-14">{active ? 'Activ' : 'Oprit'}</span>
    </div>
  );
}

function Promos() {
  const d = useDraft('promos', (ps) => {
    const seen = new Set<string>();
    for (const p of ps) {
      const code = p.code.trim().toLowerCase();
      if (!code) return 'Fiecare cod promoțional are nevoie de un cod.';
      if (seen.has(code)) return `Codul „${p.code}” apare de două ori.`;
      seen.add(code);
      if (!(p.value > 0)) return `${p.code}: valoarea reducerii trebuie să fie mai mare decât 0.`;
      if (p.type === 'percent' && p.value > 100) return `${p.code}: procentul nu poate depăși 100.`;
    }
    return null;
  });
  const ps = d.draft;
  const up = (i: number, p: Partial<Promo>) => d.set(ps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const now = Date.now();
  return (
    <Section title="Coduri promoționale" desc="Clientul introduce codul în coș. Reducerea se aplică la subtotal, de la comanda minimă setată.">
      <div className="space-y-3">
        {ps.length === 0 && <Empty title="Niciun cod promoțional." />}
        {ps.map((p, i) => {
          const expired = !!p.expires && +new Date(p.expires) < now;
          return (
            <div key={i} className="rounded-2xl bg-ink/[.04] p-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.2fr_1fr_1fr_1.2fr_auto]">
                <Field label="Cod">{(id) => <input id={id} className="field font-semibold uppercase" value={p.code} maxLength={24} onChange={(e) => up(i, { code: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="BUNVENIT" />}</Field>
                <Field label="Tip reducere">{(id) => (
                  <select id={id} className="field" value={p.type} onChange={(e) => up(i, { type: e.target.value as Promo['type'] })}>
                    <option value="percent">Procent (%)</option>
                    <option value="fixed">Sumă fixă (lei)</option>
                  </select>
                )}</Field>
                <Field label={p.type === 'percent' ? 'Valoare (%)' : 'Valoare (lei)'}>{(id) => <NumInput id={id} value={p.value} onChange={(n) => up(i, { value: n ?? 0 })} />}</Field>
                <Field label="Comandă minimă (lei)">{(id) => <NumInput id={id} value={p.minOrder} onChange={(n) => up(i, { minOrder: n ?? 0 })} />}</Field>
                <Field label="Expiră la" hint={expired ? 'Expirat' : 'Gol = fără termen'}>{(id) => <input id={id} type="date" className="field" value={toDateInput(p.expires)} onChange={(e) => up(i, { expires: fromDateInput(e.target.value) })} />}</Field>
                <div className="flex items-end gap-2">
                  <ActiveSwitch active={p.active} onChange={(v) => up(i, { active: v })} name={`Codul ${p.code}`} />
                  <IconBtn icon="trash" danger label={`Șterge codul ${p.code}`} onClick={() => d.set(ps.filter((_, j) => j !== i))} />
                </div>
              </div>
            </div>
          );
        })}
        <button type="button" className="btn-ghost" onClick={() => d.set([...ps, { code: '', type: 'percent', value: 10, minOrder: 0, active: true, expires: null }])}><Icon name="plus" /> Adaugă cod</button>
      </div>
      <SaveBar {...d.bar} />
    </Section>
  );
}

function Offers() {
  const d = useDraft('offers', (os) => {
    for (const o of os) {
      const n = o.title.trim() || 'Ofertă fără titlu';
      if (!o.title.trim()) return 'Fiecare ofertă are nevoie de un titlu.';
      if (!(o.percent > 0) || o.percent > 100) return `${n}: procentul trebuie să fie între 1 și 100.`;
      if (!o.productIds.length && !o.catIds.length) return `${n}: alege cel puțin o categorie sau un produs.`;
      if (!o.days.length) return `${n}: alege cel puțin o zi.`;
      if (!TIME.test(o.from) || !TIME.test(o.to) || o.from >= o.to) return `${n}: intervalul orar nu este valid.`;
    }
    return null;
  });
  const os = d.draft;
  const up = (id: string, p: Partial<Offer>) => d.set(os.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <Section title="Oferte programate" desc="Reducere procentuală aplicată automat pe categoriile sau produsele alese, în zilele și orele setate (de ex. meniul zilei, happy hour).">
      <div className="space-y-3">
        {os.length === 0 && <Empty title="Nicio ofertă programată." />}
        {os.map((o) => (
          <div key={o.id} className="space-y-3 rounded-2xl bg-ink/[.04] p-3">
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              <Field label="Titlu">{(id) => <input id={id} className="field" value={o.title} maxLength={60} onChange={(e) => up(o.id, { title: e.target.value })} placeholder="Prânz în timpul săptămânii" />}</Field>
              <Field label="Reducere (%)">{(id) => <NumInput id={id} value={o.percent} onChange={(n) => up(o.id, { percent: n ?? 0 })} />}</Field>
              <Field label="De la ora">{(id) => <input id={id} type="time" className="field tnum" value={o.from} onChange={(e) => up(o.id, { from: e.target.value })} />}</Field>
              <Field label="Până la ora">{(id) => <input id={id} type="time" className="field tnum" value={o.to} onChange={(e) => up(o.id, { to: e.target.value })} />}</Field>
              <div className="flex items-end gap-2">
                <ActiveSwitch active={o.active} onChange={(v) => up(o.id, { active: v })} name={`Oferta ${o.title}`} />
                <IconBtn icon="trash" danger label={`Șterge oferta ${o.title}`} onClick={() => d.set(os.filter((x) => x.id !== o.id))} />
              </div>
            </div>
            <div>
              <p className="label">Zile</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Zile">
                {DAYS.map((day) => (
                  <button key={day.key} type="button" className="chip !min-h-[44px]" aria-pressed={o.days.includes(day.key)} aria-label={day.label} onClick={() => up(o.id, { days: flip<DayKey>(o.days, day.key) })}>{day.short}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="label">Categorii</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Categorii">
                {CATEGORIES.map((c) => (
                  <button key={c.id} type="button" className="chip" aria-pressed={o.catIds.includes(c.id)} onClick={() => up(o.id, { catIds: flip(o.catIds, c.id) })}>{c.title}</button>
                ))}
              </div>
            </div>
            <ProductPicker label="Produse individuale" value={o.productIds} onChange={(ids) => up(o.id, { productIds: ids })} />
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => d.set([...os, { id: newId(), title: '', percent: 10, productIds: [], catIds: [], days: ['mon', 'tue', 'wed', 'thu', 'fri'], from: '11:00', to: '15:00', active: true }])}><Icon name="plus" /> Adaugă ofertă</button>
      </div>
      <SaveBar {...d.bar} />
    </Section>
  );
}

function Bundles() {
  const d = useDraft('bundles', (bs) => {
    for (const b of bs) {
      if (!b.title.trim()) return 'Fiecare pachet are nevoie de un titlu.';
      if (b.productIds.length < 2) return `${b.title}: un pachet are cel puțin două produse.`;
      if (!(b.price > 0)) return `${b.title}: prețul pachetului trebuie să fie mai mare decât 0.`;
    }
    return null;
  });
  const bs = d.draft;
  const up = (id: string, p: Partial<Bundle>) => d.set(bs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <Section title="Pachete" desc="Mai multe produse vândute împreună la un preț fix.">
      <div className="space-y-3">
        {bs.length === 0 && <Empty title="Niciun pachet." />}
        {bs.map((b) => {
          const sum = b.productIds.reduce((a, id) => a + (BY_ID[id]?.price ?? 0), 0);
          return (
            <div key={b.id} className="space-y-3 rounded-2xl bg-ink/[.04] p-3">
              <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto]">
                <Field label="Titlu">{(id) => <input id={id} className="field" value={b.title} maxLength={60} onChange={(e) => up(b.id, { title: e.target.value })} placeholder="Meniu pentru doi" />}</Field>
                <Field label="Preț pachet (lei)" hint={sum > 0 ? `Produsele separat (preț de meniu): ${lei(sum)}` : undefined}>{(id) => <NumInput id={id} value={b.price} onChange={(n) => up(b.id, { price: n ?? 0 })} />}</Field>
                <div className="flex items-start gap-2 sm:pt-7">
                  <ActiveSwitch active={b.active} onChange={(v) => up(b.id, { active: v })} name={`Pachetul ${b.title}`} />
                  <IconBtn icon="trash" danger label={`Șterge pachetul ${b.title}`} onClick={() => d.set(bs.filter((x) => x.id !== b.id))} />
                </div>
              </div>
              <ProductPicker label="Produse în pachet" value={b.productIds} onChange={(ids) => up(b.id, { productIds: ids })} />
            </div>
          );
        })}
        <button type="button" className="btn-ghost" onClick={() => d.set([...bs, { id: newId(), title: '', productIds: [], price: 0, active: true }])}><Icon name="plus" /> Adaugă pachet</button>
      </div>
      <SaveBar {...d.bar} />
    </Section>
  );
}
