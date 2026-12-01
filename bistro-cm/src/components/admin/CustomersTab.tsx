'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Customer, Level, Reward, Settings } from '@/lib/types';
import { lei, norm } from '@/lib/menu';
import { api, dateOnly, dateTime, errMsg, newId } from './api';
import { useDraft, useSettings } from './settings';
import { Empty, ErrorNote, Field, IconBtn, NumInput, ReadOnlyNote, SaveBar, Section, Skeletons, Toggle } from './ui';
import { Icon } from './icons';

type AdminCustomer = Omit<Customer, 'token'>;
type Cart = { id: string; phone?: string; email?: string; items: { name: string; qty: number }[]; total: number; updatedAt: string; consent: boolean };
type Data = { customers: AdminCustomer[]; abandonedCarts: Cart[] };
type SortKey = 'spent' | 'orders' | 'points' | 'lastOrderAt';

export default function CustomersTab() {
  const { role } = useSettings();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('spent');

  const load = useCallback(() => {
    setError(null);
    api<Data>('/api/admin/customers').then(setData).catch((e) => setError(errMsg(e)));
  }, []);
  useEffect(load, [load]);

  const rows = useMemo(() => {
    const nq = norm(q.trim());
    const list = (data?.customers ?? []).filter((c) => !nq || norm(`${c.name} ${c.phone} ${c.email ?? ''}`).includes(nq));
    return [...list].sort((a, b) => (sort === 'lastOrderAt' ? (a.lastOrderAt < b.lastOrderAt ? 1 : -1) : b[sort] - a[sort]));
  }, [data, q, sort]);
  const carts = (data?.abandonedCarts ?? []).filter((c) => c.consent).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

  const th = (k: SortKey, children: string) => (
    <th key={k} scope="col" aria-sort={sort === k ? 'descending' : 'none'} className="px-3 py-2 text-right">
      <button type="button" onClick={() => setSort(k)} className={`inline-flex min-h-[40px] items-center gap-1 rounded-lg px-1 ${sort === k ? 'font-bold text-ink' : ''}`}>
        {children}{sort === k && <span aria-hidden="true">↓</span>}
      </button>
    </th>
  );

  return (
    <div className="space-y-5">
      <Section title="Clienți" desc="Clienții apar aici după prima comandă. „Total cheltuit” și punctele se actualizează la finalizarea comenzilor."
        actions={<a className="btn-ghost text-sm" href="/api/admin/export?type=customers" download><Icon name="download" /> Export CSV</a>}>
        {error && <div className="space-y-3"><ErrorNote>{error}</ErrorNote><button type="button" className="btn-ghost" onClick={load}>Încearcă din nou</button></div>}
        {!data && !error && <Skeletons n={3} h="h-12" />}
        {data && (
          data.customers.length === 0
            ? <Empty title="Încă nu există clienți.">Lista se completează automat odată cu primele comenzi.</Empty>
            : (
              <>
                <div className="relative mb-3 max-w-md">
                  <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/50" />
                  <input type="search" className="field !pl-11" placeholder="Caută după nume, telefon sau e-mail…" aria-label="Caută client" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <caption className="sr-only">Clienți, sortați descrescător</caption>
                    <thead>
                      <tr className="border-b border-ink/10 text-ink/65">
                        <th scope="col" className="px-3 py-2 text-left font-medium">Client</th>
                        {th('orders', 'Comenzi')}{th('spent', 'Total cheltuit')}{th('points', 'Puncte')}{th('lastOrderAt', 'Ultima comandă')}
                        <th scope="col" className="px-3 py-2 text-left font-medium">Marketing</th>
                      </tr>
                    </thead>
                    <tbody className="tnum divide-y divide-ink/10">
                      {rows.map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-medium">{c.name}</p>
                            <p className="text-ink/65"><a className="underline-offset-2 hover:underline" href={`tel:${c.phone}`}>{c.phone}</a>{c.email ? ` · ${c.email}` : ''}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right">{c.orders}</td>
                          <td className="px-3 py-2.5 text-right font-semibold">{lei(c.spent)}</td>
                          <td className="px-3 py-2.5 text-right">{c.points}</td>
                          <td className="px-3 py-2.5 text-right">{dateOnly(c.lastOrderAt)}</td>
                          <td className="px-3 py-2.5">{c.marketingConsent ? 'Acord dat' : 'Fără acord'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rows.length === 0 && <p className="py-6 text-center text-sm text-ink/60">Niciun client nu corespunde căutării.</p>}
                </div>
              </>
            )
        )}
      </Section>

      <Section title="Coșuri abandonate" desc="Sunt afișate doar coșurile salvate cu acordul clientului de a fi contactat. Coșurile fără acord nu sunt arătate și nu trebuie folosite pentru contactare.">
        {!data && !error && <Skeletons n={2} h="h-12" />}
        {data && (carts.length === 0
          ? <Empty title="Niciun coș abandonat cu acord de contactare." />
          : (
            <ul className="divide-y divide-ink/10">
              {carts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 text-sm">
                  <span className="font-medium">{c.phone ? <a className="underline-offset-2 hover:underline" href={`tel:${c.phone}`}>{c.phone}</a> : c.email ?? 'Fără date de contact'}{c.phone && c.email ? ` · ${c.email}` : ''}</span>
                  <span className="flex-1 basis-64 text-ink/70">{c.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</span>
                  <span className="tnum font-semibold">{lei(c.total)}</span>
                  <span className="text-ink/60">{dateTime(c.updatedAt)}</span>
                </li>
              ))}
            </ul>
          ))}
      </Section>

      <Loyalty readOnly={role !== 'admin'} />
    </div>
  );
}

function Loyalty({ readOnly }: { readOnly: boolean }) {
  const d = useDraft('loyalty', (l) => {
    if (!(l.pointsPerLeu >= 0)) return 'Punctele pe leu trebuie să fie un număr pozitiv.';
    for (const lv of l.levels) if (!lv.name.trim()) return 'Fiecare nivel are nevoie de un nume.';
    for (const r of l.rewards) {
      if (!r.name.trim()) return 'Fiecare recompensă are nevoie de un nume.';
      if (!(r.cost > 0) || !(r.value > 0)) return `${r.name}: costul în puncte și valoarea în lei trebuie să fie mai mari decât 0.`;
    }
    return null;
  });
  const l = d.draft;
  const up = (p: Partial<Settings['loyalty']>) => d.set({ ...l, ...p });
  const upLevel = (i: number, p: Partial<Level>) => up({ levels: l.levels.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const upReward = (id: string, p: Partial<Reward>) => up({ rewards: l.rewards.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  return (
    <Section title="Reguli de fidelizare" desc="Punctele se acordă la finalizarea comenzii, în funcție de subtotal. Recompensele sunt vouchere în lei, plătite cu puncte.">
      <ReadOnlyNote show={readOnly} />
      <fieldset disabled={readOnly} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Toggle checked={l.enabled} onChange={(v) => up({ enabled: v })} label="Program de fidelizare activ" />
          <Field label="Puncte pentru fiecare leu cheltuit">{(id) => <NumInput id={id} value={l.pointsPerLeu} onChange={(n) => up({ pointsPerLeu: n ?? 0 })} />}</Field>
        </div>

        <div>
          <h3 className="mb-2 font-semibold">Niveluri</h3>
          <div className="space-y-2">
            {l.levels.map((lv, i) => (
              <div key={i} className="grid gap-2 rounded-2xl bg-ink/[.04] p-3 sm:grid-cols-[1.2fr_1fr_2.5fr_auto]">
                <Field label="Nume nivel">{(id) => <input id={id} className="field" value={lv.name} maxLength={40} onChange={(e) => upLevel(i, { name: e.target.value })} />}</Field>
                <Field label="De la (puncte)">{(id) => <NumInput id={id} integer value={lv.minPoints} onChange={(n) => upLevel(i, { minPoints: n ?? 0 })} />}</Field>
                <Field label="Avantaj">{(id) => <input id={id} className="field" value={lv.perk} maxLength={120} onChange={(e) => upLevel(i, { perk: e.target.value })} />}</Field>
                <div className="flex items-end"><IconBtn icon="trash" danger label={`Șterge nivelul ${lv.name}`} onClick={() => up({ levels: l.levels.filter((_, j) => j !== i) })} /></div>
              </div>
            ))}
            <button type="button" className="btn-ghost" onClick={() => up({ levels: [...l.levels, { name: '', minPoints: 0, perk: '' }] })}><Icon name="plus" /> Adaugă nivel</button>
          </div>
        </div>

        <div>
          <h3 className="mb-2 font-semibold">Recompense</h3>
          <div className="space-y-2">
            {l.rewards.length === 0 && <Empty title="Nicio recompensă definită." />}
            {l.rewards.map((r) => (
              <div key={r.id} className="grid gap-2 rounded-2xl bg-ink/[.04] p-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
                <Field label="Nume recompensă">{(id) => <input id={id} className="field" value={r.name} maxLength={60} onChange={(e) => upReward(r.id, { name: e.target.value })} />}</Field>
                <Field label="Cost (puncte)">{(id) => <NumInput id={id} integer value={r.cost} onChange={(n) => upReward(r.id, { cost: n ?? 0 })} />}</Field>
                <Field label="Valoare (lei)">{(id) => <NumInput id={id} value={r.value} onChange={(n) => upReward(r.id, { value: n ?? 0 })} />}</Field>
                <div className="flex items-end"><IconBtn icon="trash" danger label={`Șterge recompensa ${r.name}`} onClick={() => up({ rewards: l.rewards.filter((x) => x.id !== r.id) })} /></div>
              </div>
            ))}
            <button type="button" className="btn-ghost" onClick={() => up({ rewards: [...l.rewards, { id: newId(), name: '', cost: 0, value: 0 }] })}><Icon name="plus" /> Adaugă recompensă</button>
          </div>
        </div>
      </fieldset>
      {!readOnly && <SaveBar {...d.bar} />}
    </Section>
  );
}
