'use client';
import type { Role, Staff } from '@/lib/types';
import { newId, ROLE_LABEL } from './api';
import { useDraft } from './settings';
import { Empty, Field, IconBtn, SaveBar, Section } from './ui';
import { Icon } from './icons';

export default function TeamTab() {
  return (
    <div className="space-y-5">
      <StaffEditor />
      <Integrations />
    </div>
  );
}

function StaffEditor() {
  const d = useDraft('staff', (st) => {
    const pins = new Set<string>();
    for (const s of st) {
      if (!s.name.trim()) return 'Fiecare membru al echipei are nevoie de un nume.';
      if (!/^\d{4,8}$/.test(s.pin)) return `${s.name}: PIN-ul trebuie să aibă între 4 și 8 cifre.`;
      if (pins.has(s.pin)) return `${s.name}: PIN-ul este folosit deja de altcineva. Fiecare persoană are PIN-ul ei.`;
      pins.add(s.pin);
    }
    return null;
  });
  const st = d.draft;
  const up = (id: string, p: Partial<Staff>) => d.set(st.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <Section title="Echipă" desc="Fiecare persoană intră cu PIN-ul ei. Bucătăria vede doar comenzile; managerul gestionează meniul, programul, promoțiile și statisticile; administratorul are acces la tot. PIN-ul de administrator principal se setează prin variabila ADMIN_PIN, nu de aici.">
      <div className="space-y-3">
        {st.length === 0 && <Empty title="Niciun membru adăugat.">Momentan se poate intra doar cu PIN-ul de administrator.</Empty>}
        {st.map((s) => (
          <div key={s.id} className="grid gap-3 rounded-2xl bg-ink/[.04] p-3 sm:grid-cols-[2fr_1.4fr_1fr_auto]">
            <Field label="Nume">{(id) => <input id={id} className="field" value={s.name} maxLength={40} onChange={(e) => up(s.id, { name: e.target.value })} />}</Field>
            <Field label="Rol">{(id) => (
              <select id={id} className="field" value={s.role} onChange={(e) => up(s.id, { role: e.target.value as Role })}>
                {(['kitchen', 'manager', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            )}</Field>
            <Field label="PIN (4–8 cifre)">{(id) => <input id={id} className="field tnum" inputMode="numeric" autoComplete="off" value={s.pin} maxLength={8} onChange={(e) => up(s.id, { pin: e.target.value.replace(/\D/g, '') })} />}</Field>
            <div className="flex items-end"><IconBtn icon="trash" danger label={`Șterge ${s.name}`} onClick={() => d.set(st.filter((x) => x.id !== s.id))} /></div>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => d.set([...st, { id: newId(), name: '', role: 'kitchen', pin: '' }])}><Icon name="plus" /> Adaugă persoană</button>
      </div>
      <SaveBar {...d.bar} />
    </Section>
  );
}

type Integration = { name: string; status: string; tone: 'ready' | 'todo' | 'info'; needs: string[]; note: string };
const INTEGRATIONS: Integration[] = [
  { name: 'Stripe — plată cu cardul online', status: 'Cod prezent, necesită chei', tone: 'ready',
    needs: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    note: 'Opțiunea „card online” apare la finalizarea comenzii doar după ce cheile sunt setate pe server. Webhook-ul trebuie configurat în contul Stripe către /api/pay/stripe/webhook.' },
  { name: 'NETOPIA Payments', status: 'Neimplementat', tone: 'todo', needs: [],
    note: 'Arhitectura de plăți permite adăugarea unui al doilea procesator, dar integrarea NETOPIA nu este scrisă. Necesită cont de comerciant și dezvoltare.' },
  { name: 'Supabase / PostgreSQL', status: 'Schemă pregătită, neconectat', tone: 'todo', needs: [],
    note: 'Datele se păstrează acum într-un fișier pe server (potrivit pentru un singur server). Schema bazei de date este în supabase/schema.sql; trecerea presupune rescrierea stratului src/lib/server/db.ts. Încărcarea fotografiilor necesită Supabase Storage.' },
  { name: 'Imprimantă termică / POS', status: 'Punct de integrare pregătit', tone: 'ready', needs: [],
    note: 'Bonul de bucătărie (text, 32 de coloane) este disponibil la /api/admin/ticket/[id] și se poate tipări din butonul „Bon”. Tipărirea automată necesită un agent local de printare (ESC/POS) instalat lângă imprimantă.' },
  { name: 'Google Analytics 4', status: 'Se activează prin variabilă', tone: 'info', needs: ['NEXT_PUBLIC_GA4_ID'], note: 'Se încarcă doar după acordul vizitatorului pentru cookie-uri de analiză.' },
  { name: 'Google Tag Manager', status: 'Se activează prin variabilă', tone: 'info', needs: ['NEXT_PUBLIC_GTM_ID'], note: 'Se încarcă doar după acordul vizitatorului.' },
  { name: 'Meta Pixel', status: 'Se activează prin variabilă', tone: 'info', needs: ['NEXT_PUBLIC_META_PIXEL_ID'], note: 'Se încarcă doar după acordul vizitatorului pentru marketing.' },
  { name: 'TikTok Pixel', status: 'Se activează prin variabilă', tone: 'info', needs: ['NEXT_PUBLIC_TIKTOK_PIXEL_ID'], note: 'Se încarcă doar după acordul vizitatorului pentru marketing.' },
];

function Integrations() {
  return (
    <Section title="Integrări" desc="Listă informativă: ce este pregătit în cod și ce mai trebuie făcut. Această pagină nu poate verifica dacă variabilele sunt setate pe server, deci nu afișează stări „conectat”.">
      <ul className="grid gap-3 md:grid-cols-2">
        {INTEGRATIONS.map((it) => (
          <li key={it.name} className="rounded-2xl bg-ink/[.04] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{it.name}</h3>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${it.tone === 'todo' ? 'bg-danger/10 text-danger' : 'bg-ink/10 text-ink/80'}`}>{it.status}</span>
            </div>
            <p className="mt-2 text-sm text-ink/75">{it.note}</p>
            {it.needs.length > 0 && (
              <p className="mt-2 text-sm">
                <span className="text-ink/65">Variabile de mediu: </span>
                {it.needs.map((n) => <code key={n} className="mr-1.5 inline-block rounded-md bg-ink/10 px-1.5 py-0.5 text-[12px]">{n}</code>)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
