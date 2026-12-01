'use client';
import { useEffect, useState } from 'react';
import { lei } from '@/lib/menu';
import { levelFor } from '@/lib/pricing';
import { useMe } from '@/lib/me';
import { useStore } from '@/lib/store';
import { Sheet } from './Sheet';
import { Arrow, Gift, Moon, Sun } from './icons';

type BIP = Event & { prompt: () => Promise<void> };
export function ProfileSheet() {
  const st = useStore(); const s = st.settings; const open = st.sheet === 'profile'; const me = useMe(open);
  const [install, setInstall] = useState<BIP | null>(null);
  useEffect(() => { const h = (e: Event) => { e.preventDefault(); setInstall(e as BIP); }; addEventListener('beforeinstallprompt', h); return () => removeEventListener('beforeinstallprompt', h); }, []);
  const lv = s && me ? levelFor(me.lifetimePoints, s) : null;
  const pct = lv?.next ? Math.min(100, ((me!.lifetimePoints - lv.cur.minPoints) / (lv.next.minPoints - lv.cur.minPoints)) * 100) : 100;
  return (
    <Sheet open={open} onClose={() => st.setSheet(null)} label="Contul meu" desktop="side">
      <div className="space-y-6 px-5 pb-8">
        {s?.loyalty.enabled && (
          <section aria-label="Fidelitate" className="relative overflow-hidden rounded-[2rem] bg-ink p-5 text-bg">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-ember/50 blur-3xl" aria-hidden />
            <p className="relative text-[11px] font-semibold uppercase tracking-[.2em] opacity-60">Casa ta la Bistro CM</p>
            {me && lv ? (
              <div className="relative">
                <p className="mt-2 font-serif text-4xl italic leading-none">{lv.cur.name}</p>
                <p className="tnum mt-4 font-display text-5xl font-extrabold tracking-tight">{me.points}<span className="ml-2 text-base font-medium opacity-60">puncte</span></p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-bg/20" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progres către nivelul următor"><div className="h-full rounded-full bg-ember transition-[width] duration-700" style={{ width: `${pct}%` }} /></div>
                <p className="mt-2 text-sm opacity-70">{lv.next ? `Încă ${lv.next.minPoints - me.lifetimePoints} puncte până la „${lv.next.name}”` : 'Ai atins nivelul cel mai înalt'} · {lv.cur.perk}</p>
              </div>
            ) : (
              <div className="relative"><p className="mt-2 font-serif text-3xl italic leading-tight">Fiecare comandă directă îți aduce puncte.</p><p className="mt-3 text-sm opacity-70">{s.loyalty.pointsPerLeu} {s.loyalty.pointsPerLeu === 1 ? 'punct' : 'puncte'} pentru fiecare leu. Punctele apar aici după prima comandă finalizată — fără cont, fără parolă.</p></div>
            )}
          </section>
        )}
        {s?.loyalty.enabled && s.loyalty.rewards.length > 0 && (
          <section><h3 className="eyebrow mb-2">Recompense</h3>
            <ul className="grid gap-2">{s.loyalty.rewards.map((r) => { const can = (me?.points ?? 0) >= r.cost; return (
              <li key={r.id} className={`flex items-center gap-3 rounded-2xl border p-3.5 ${can ? 'border-ember/60 bg-ember/10' : 'hairline'}`}><span className={`grid h-10 w-10 place-items-center rounded-full ${can ? 'bg-ember text-onember' : 'bg-ink/[.07] text-ink/50'}`}><Gift size={18} /></span><span className="flex-1"><span className="block font-semibold">{r.name}</span><span className="text-sm text-ink/60">{can ? 'Disponibilă — o alegi la finalizarea comenzii' : `${r.cost} puncte`}</span></span></li>); })}</ul>
          </section>
        )}
        <section><h3 className="eyebrow mb-2">Comenzile mele</h3>
          {st.history.length ? (
            <ul className="grid gap-2">{st.history.map((h) => (
              <li key={h.id}><a href={`/comanda/${h.id}?t=${h.token}`} className="flex items-center gap-3 rounded-2xl bg-ink/[.05] p-3.5 transition hover:bg-ink/10"><span className="min-w-0 flex-1"><span className="block font-semibold">Comanda #{h.number} · {lei(h.total)}</span><span className="block truncate text-sm text-ink/60">{new Date(h.at).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })} · {h.names.join(', ')}</span></span><Arrow size={18} className="shrink-0 text-ink/40" /></a></li>))}</ul>
          ) : <p className="rounded-2xl bg-ink/[.05] p-4 text-sm text-ink/65">{st.consent.personalization ? 'Încă nu ai comenzi salvate pe acest dispozitiv.' : 'Istoricul se păstrează pe dispozitiv doar dacă activezi personalizarea de mai jos.'}</p>}
        </section>
        <section><h3 className="eyebrow mb-2">Aspect</h3>
          <div className="grid grid-cols-3 gap-1 rounded-[1.4rem] bg-ink/[.06] p-1" role="radiogroup" aria-label="Temă">
            {([['system', 'Automat'], ['light', 'Luminos'], ['dark', 'Întunecat']] as const).map(([v, l]) => <button key={v} role="radio" aria-checked={st.theme === v} onClick={() => st.setTheme(v)} className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-[1.1rem] text-sm font-semibold transition ${st.theme === v ? 'bg-ink text-bg' : 'text-ink/70'}`}>{v === 'light' && <Sun size={16} />}{v === 'dark' && <Moon size={16} />}{l}</button>)}
          </div>
        </section>
        <section><h3 className="eyebrow mb-2">Confidențialitate</h3>
          <div className="space-y-1 rounded-3xl bg-ink/[.05] p-2">
            {([['personalization', 'Personalizare', 'Păstrează pe acest dispozitiv comenzile, favoritele și datele de livrare.'], ['analytics', 'Statistici', 'Ne ajută să înțelegem cum este folosit site-ul.'], ['marketing', 'Marketing', 'Permite măsurarea campaniilor publicitare.']] as const).map(([k, t, d]) => (
              <label key={k} className="flex cursor-pointer items-center gap-3 rounded-2xl p-3"><span className="flex-1"><span className="block font-medium">{t}</span><span className="text-[13px] text-ink/60">{d}</span></span>
                <input type="checkbox" role="switch" checked={st.consent[k]} onChange={(e) => st.setConsent({ [k]: e.target.checked })} className="peer sr-only" /><span className="relative h-7 w-12 shrink-0 rounded-full bg-ink/20 transition peer-checked:bg-ember peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ember after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" aria-hidden /></label>
            ))}
          </div>
          <button className="mt-3 text-sm text-ink/60 underline" onClick={() => { if (confirm('Ștergi de pe acest dispozitiv comenzile, favoritele, datele de livrare și legătura cu punctele tale?')) st.forget(); }}>Șterge datele mele de pe acest dispozitiv</button>
        </section>
        {install && <button className="btn-ghost w-full" onClick={async () => { await install.prompt(); setInstall(null); }}>Instalează aplicația pe telefon</button>}
        {(s?.restaurant.phone || s?.restaurant.address) && <section className="text-sm text-ink/65"><h3 className="eyebrow mb-2">Contact</h3>{s.restaurant.phone && <p><a className="underline" href={`tel:${s.restaurant.phone}`}>{s.restaurant.phone}</a></p>}{s.restaurant.address && <p>{s.restaurant.address}, {s.restaurant.city}</p>}</section>}
      </div>
    </Sheet>
  );
}
