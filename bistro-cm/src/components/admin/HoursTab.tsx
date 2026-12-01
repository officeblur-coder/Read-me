'use client';
import type { DayKey, Settings, Zone } from '@/lib/types';
import { newId } from './api';
import { useDraft, useSettings } from './settings';
import { Empty, Field, IconBtn, NumInput, ReadOnlyNote, SaveBar, Section, Toggle } from './ui';
import { Icon } from './icons';

export const DAYS: { key: DayKey; label: string; short: string }[] = [
  { key: 'mon', label: 'Luni', short: 'Lu' }, { key: 'tue', label: 'Marți', short: 'Ma' }, { key: 'wed', label: 'Miercuri', short: 'Mi' },
  { key: 'thu', label: 'Joi', short: 'Jo' }, { key: 'fri', label: 'Vineri', short: 'Vi' }, { key: 'sat', label: 'Sâmbătă', short: 'Sâ' }, { key: 'sun', label: 'Duminică', short: 'Du' },
];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function HoursTab() {
  const { role } = useSettings();
  return (
    <div className="space-y-5">
      <Ordering />
      <Hours />
      <Zones readOnly={role !== 'admin'} />
      <Restaurant readOnly={role !== 'admin'} />
    </div>
  );
}

function Ordering() {
  const d = useDraft('ordering', (o) => (o.minOrder < 0 ? 'Comanda minimă nu poate fi negativă.' : !o.pickup && !o.delivery ? 'Lasă activă cel puțin una dintre livrare și ridicare, sau oprește comenzile online.' : null));
  const o = d.draft;
  const up = (p: Partial<Settings['ordering']>) => d.set({ ...o, ...p });
  return (
    <Section title="Comenzi online" desc="Oprește temporar comenzile când bucătăria este aglomerată. Clienții văd mesajul de pauză.">
      <div className={`rounded-2xl p-3 ${o.enabled ? 'bg-leaf/10' : 'bg-danger/10'}`}>
        <Toggle checked={o.enabled} onChange={(v) => up({ enabled: v })} label={o.enabled ? 'Preluăm comenzi online' : 'Comenzile online sunt oprite'} hint="Nu uita să apeși „Salvează”." />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Mesaj de pauză" hint="Apare când comenzile sunt oprite. Gol = mesajul standard." className="sm:col-span-2">
          {(id) => <input id={id} className="field" value={o.pauseMessage ?? ''} maxLength={200} onChange={(e) => up({ pauseMessage: e.target.value || null })} placeholder="Momentan nu preluăm comenzi online." />}
        </Field>
        <Field label="Comandă minimă (lei)" hint="0 = fără minim">{(id) => <NumInput id={id} value={o.minOrder} onChange={(n) => up({ minOrder: n ?? 0 })} />}</Field>
        <Field label="Timp de preparare implicit (minute)" hint="Gol = necomunicat; se alege la acceptarea fiecărei comenzi.">
          {(id) => <NumInput id={id} integer value={o.prepMinutes} onChange={(n) => up({ prepMinutes: n && n > 0 ? n : null })} placeholder="necomunicat" />}
        </Field>
      </div>
      <div className="mt-4 grid gap-x-8 gap-y-1 sm:grid-cols-2">
        <Toggle checked={o.delivery} onChange={(v) => up({ delivery: v })} label="Livrare la domiciliu" />
        <Toggle checked={o.pickup} onChange={(v) => up({ pickup: v })} label="Ridicare personală" />
        <Toggle checked={o.cash} onChange={(v) => up({ cash: v })} label="Plată numerar" />
        <Toggle checked={o.cardOnDelivery} onChange={(v) => up({ cardOnDelivery: v })} label="Plată cu cardul la primire" hint="Necesită POS mobil la curier / la ghișeu." />
        <Toggle checked={o.packagingFees} onChange={(v) => up({ packagingFees: v })} label="Taxe de ambalaj" hint="Se adaugă ambalajul definit pe fiecare produs." />
      </div>
      <SaveBar {...d.bar} />
    </Section>
  );
}

function Hours() {
  const d = useDraft('hours', (h) => {
    for (const { key, label } of DAYS) {
      for (const s of h[key] ?? []) {
        if (!TIME.test(s.open) || !TIME.test(s.close)) return `${label}: completează orele în formatul HH:MM.`;
        if (s.open >= s.close) return `${label}: ora de închidere trebuie să fie după ora de deschidere.`;
      }
    }
    return null;
  });
  const h = d.draft;
  const setDay = (k: DayKey, v: Settings['hours'][DayKey]) => d.set({ ...h, [k]: v });
  const state = (k: DayKey) => (h[k] == null ? 'unset' : h[k]!.length === 0 ? 'closed' : 'open');
  const copyAll = (k: DayKey) => d.set(Object.fromEntries(DAYS.map((x) => [x.key, h[k] == null ? null : h[k]!.map((s) => ({ ...s }))])) as Settings['hours']);

  return (
    <Section title="Program" desc="Zilele „neconfigurate” nu afișează niciun program pe site. Pentru pauză la prânz, adaugă două intervale.">
      <ul className="divide-y divide-ink/10">
        {DAYS.map(({ key, label }) => {
          const st = state(key);
          return (
            <li key={key} className="flex flex-col gap-3 py-3 md:flex-row md:items-start">
              <div className="flex items-center gap-3 md:w-72">
                <span className="w-24 font-semibold">{label}</span>
                <select className="field !min-h-[44px] flex-1" aria-label={`Stare ${label}`} value={st}
                  onChange={(e) => setDay(key, e.target.value === 'unset' ? null : e.target.value === 'closed' ? [] : [{ open: '10:00', close: '22:00' }])}>
                  <option value="unset">Neconfigurat</option>
                  <option value="closed">Închis</option>
                  <option value="open">Deschis</option>
                </select>
              </div>
              {st === 'open' && (
                <div className="flex-1 space-y-2">
                  {h[key]!.map((slot, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <input type="time" className="field !min-h-[44px] !w-32 tnum" aria-label={`${label}, deschidere interval ${i + 1}`} value={slot.open}
                        onChange={(e) => setDay(key, h[key]!.map((s, j) => (j === i ? { ...s, open: e.target.value } : s)))} />
                      <span aria-hidden="true">–</span>
                      <input type="time" className="field !min-h-[44px] !w-32 tnum" aria-label={`${label}, închidere interval ${i + 1}`} value={slot.close}
                        onChange={(e) => setDay(key, h[key]!.map((s, j) => (j === i ? { ...s, close: e.target.value } : s)))} />
                      {h[key]!.length > 1 && <IconBtn icon="trash" label={`Șterge intervalul ${i + 1} de ${label}`} onClick={() => setDay(key, h[key]!.filter((_, j) => j !== i))} />}
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-ghost !min-h-[40px] !px-3 text-sm" onClick={() => setDay(key, [...h[key]!, { open: '17:00', close: '22:00' }])}><Icon name="plus" size={16} /> Interval</button>
                    <button type="button" className="btn-ghost !min-h-[40px] !px-3 text-sm" onClick={() => copyAll(key)}>Copiază la toate zilele</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <SaveBar {...d.bar} />
    </Section>
  );
}

function Zones({ readOnly }: { readOnly: boolean }) {
  const d = useDraft('zones', (zs) => {
    for (const z of zs) {
      if (!z.name.trim()) return 'Fiecare zonă are nevoie de un nume.';
      if (z.fee != null && z.fee < 0) return `${z.name}: taxa de livrare nu poate fi negativă.`;
    }
    return null;
  });
  const zs = d.draft;
  const up = (id: string, p: Partial<Zone>) => d.set(zs.map((z) => (z.id === id ? { ...z, ...p } : z)));
  return (
    <Section title="Zone de livrare" desc="Taxă goală înseamnă „se confirmă” — clientul vede că taxa de livrare i se comunică la confirmarea comenzii.">
      <ReadOnlyNote show={readOnly} />
      <fieldset disabled={readOnly} className="space-y-3">
        {zs.length === 0 && <Empty title="Nicio zonă de livrare.">Fără zone active, clienții nu pot alege livrare.</Empty>}
        {zs.map((z) => (
          <div key={z.id} className="rounded-2xl bg-ink/[.04] p-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              <Field label="Nume zonă">{(id) => <input id={id} className="field" value={z.name} maxLength={60} onChange={(e) => up(z.id, { name: e.target.value })} />}</Field>
              <Field label="Taxă livrare (lei)">{(id) => <NumInput id={id} value={z.fee} onChange={(n) => up(z.id, { fee: n })} placeholder="se confirmă" />}</Field>
              <Field label="Comandă minimă (lei)">{(id) => <NumInput id={id} value={z.minOrder} onChange={(n) => up(z.id, { minOrder: n ?? 0 })} />}</Field>
              <Field label="Gratuit de la (lei)">{(id) => <NumInput id={id} value={z.freeFrom} onChange={(n) => up(z.id, { freeFrom: n })} placeholder="niciodată" />}</Field>
              <div className="flex items-end gap-2">
                <div className="flex min-h-[48px] items-center gap-1 text-sm">
                  <Toggle compact checked={z.active} onChange={(v) => up(z.id, { active: v })} label={`Zona ${z.name || 'nouă'} activă`} />
                  <span className="w-14">{z.active ? 'Activă' : 'Oprită'}</span>
                </div>
                <IconBtn icon="trash" danger label={`Șterge zona ${z.name}`} onClick={() => d.set(zs.filter((x) => x.id !== z.id))} />
              </div>
            </div>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => d.set([...zs, { id: newId(), name: '', fee: null, minOrder: 0, freeFrom: null, active: true }])}><Icon name="plus" /> Adaugă zonă</button>
      </fieldset>
      {!readOnly && <SaveBar {...d.bar} />}
    </Section>
  );
}

function Restaurant({ readOnly }: { readOnly: boolean }) {
  const d = useDraft('restaurant', (r) => (!r.name.trim() ? 'Numele restaurantului este obligatoriu.' : r.email && !/^\S+@\S+\.\S+$/.test(r.email) ? 'Adresa de e-mail nu pare validă.' : null));
  const r = d.draft;
  const up = (p: Partial<Settings['restaurant']>) => d.set({ ...r, ...p });
  return (
    <Section title="Date de contact" desc="Apar pe site și pe bonuri. Câmpurile goale nu se afișează.">
      <ReadOnlyNote show={readOnly} />
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nume restaurant">{(id) => <input id={id} className="field" value={r.name} maxLength={80} onChange={(e) => up({ name: e.target.value })} />}</Field>
        <Field label="Telefon">{(id) => <input id={id} type="tel" className="field" value={r.phone ?? ''} maxLength={20} onChange={(e) => up({ phone: e.target.value.trim() || null })} placeholder="neconfigurat" />}</Field>
        <Field label="Adresă">{(id) => <input id={id} className="field" value={r.address ?? ''} maxLength={140} onChange={(e) => up({ address: e.target.value || null })} placeholder="neconfigurată" />}</Field>
        <Field label="E-mail">{(id) => <input id={id} type="email" className="field" value={r.email ?? ''} maxLength={120} onChange={(e) => up({ email: e.target.value.trim() || null })} placeholder="neconfigurat" />}</Field>
        <Field label="Oraș">{(id) => <input id={id} className="field" value={r.city} maxLength={60} onChange={(e) => up({ city: e.target.value })} />}</Field>
      </fieldset>
      {!readOnly && <SaveBar {...d.bar} />}
    </Section>
  );
}
