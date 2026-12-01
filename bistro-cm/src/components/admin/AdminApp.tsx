'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, RANK, ROLE_LABEL, UNAUTH_EVENT, type Session } from './api';
import { Icon, type IconName } from './icons';
import Login from './Login';
import { SettingsProvider, useSettings } from './settings';
import { useNow, useOrders } from './useOrders';
import { arm, armed, armOnGesture, chime, setSoundEnabled, soundEnabled } from './sound';
import { ErrorNote, Skeletons } from './ui';
import OrdersTab from './OrdersTab';
import MenuTab from './MenuTab';
import HoursTab from './HoursTab';
import PromosTab from './PromosTab';
import CustomersTab from './CustomersTab';
import StatsTab from './StatsTab';
import TeamTab from './TeamTab';
import type { Role } from '@/lib/types';

type TabId = 'comenzi' | 'meniu' | 'program' | 'promotii' | 'clienti' | 'statistici' | 'echipa';
const TABS: { id: TabId; label: string; short: string; icon: IconName; min: Role }[] = [
  { id: 'comenzi', label: 'Comenzi', short: 'Comenzi', icon: 'orders', min: 'kitchen' },
  { id: 'meniu', label: 'Meniu', short: 'Meniu', icon: 'menu', min: 'manager' },
  { id: 'program', label: 'Program & livrare', short: 'Program', icon: 'clock', min: 'manager' },
  { id: 'promotii', label: 'Promoții', short: 'Promoții', icon: 'tag', min: 'manager' },
  { id: 'clienti', label: 'Clienți & fidelizare', short: 'Clienți', icon: 'users', min: 'manager' },
  { id: 'statistici', label: 'Statistici', short: 'Statistici', icon: 'chart', min: 'manager' },
  { id: 'echipa', label: 'Echipă & integrări', short: 'Echipă', icon: 'team', min: 'admin' },
];

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    api<Session>('/api/admin/login').then(setSession).catch(() => setSession(null));
    const out = () => setSession(null);
    window.addEventListener(UNAUTH_EVENT, out);
    return () => window.removeEventListener(UNAUTH_EVENT, out);
  }, []);

  if (session === undefined) return <main className="mx-auto max-w-sm p-6 pt-24"><Skeletons n={1} h="h-96" /></main>;
  if (!session) return <Login onLogin={setSession} />;
  return (
    <SettingsProvider role={session.role}>
      <Shell session={session} onLogout={() => setSession(null)} />
    </SettingsProvider>
  );
}

function Shell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const tabs = TABS.filter((t) => RANK[session.role] >= RANK[t.min]);
  const [tab, setTab] = useState<TabId>('comenzi');
  const { orders, error, patch } = useOrders(true);
  const { settings, loadError, reload } = useSettings();
  const now = useNow(15_000);
  const [sound, setSound] = useState(true);
  const [isArmed, setIsArmed] = useState(false);

  useEffect(() => {
    try { const t = location.hash.slice(1) as TabId; if (tabs.some((x) => x.id === t)) setTab(t); } catch { /* fără hash */ }
    setSound(soundEnabled());
    setIsArmed(armed());
    return armOnGesture(() => setIsArmed(armed()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (t: TabId) => { setTab(t); try { history.replaceState(null, '', `#${t}`); } catch { /* ignorăm */ } window.scrollTo({ top: 0 }); };

  // ——— sunet pentru comenzi noi: imediat la apariție, apoi la ~8 s cât timp există comenzi neacceptate
  const newIds = (orders ?? []).filter((o) => o.status === 'received').map((o) => o.id);
  const newCount = newIds.length;
  const seen = useRef<Set<string>>(new Set());
  useEffect(() => {
    const fresh = newIds.filter((id) => !seen.current.has(id));
    if (fresh.length) { fresh.forEach((id) => seen.current.add(id)); chime('order'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newIds.join(',')]);
  useEffect(() => {
    if (!newCount || !sound) return;
    const t = setInterval(() => chime('order'), 8000);
    return () => clearInterval(t);
  }, [newCount > 0, sound]); // eslint-disable-line react-hooks/exhaustive-deps
  // sunetul tocmai a fost deblocat și există deja comenzi care așteaptă
  useEffect(() => { if (isArmed && seen.current.size && newCount) chime('order'); }, [isArmed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    document.title = `${newCount ? `(${newCount}) ${newCount === 1 ? 'Comandă nouă' : 'Comenzi noi'} — ` : ''}Administrare — Bistro CM Pandurilor`;
  }, [newCount]);

  const toggleSound = () => {
    const on = !sound; setSound(on); setSoundEnabled(on);
    if (on) { arm(); setTimeout(() => { setIsArmed(armed()); chime('order'); }, 200); }
  };
  const logout = useCallback(async () => {
    try { await api('/api/admin/login', { method: 'DELETE' }); } catch { /* sesiunea expiră oricum */ }
    onLogout();
  }, [onLogout]);

  const soundBtn = (
    <button type="button" onClick={toggleSound} aria-pressed={sound} className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-semibold ${sound ? 'bg-leaf/15 text-leaf' : 'bg-ink/[.07] text-ink/70'}`}>
      <Icon name={sound ? 'bell' : 'bellOff'} />
      {sound ? 'Sunet pornit' : 'Sunet oprit'}
    </button>
  );
  const needsSettings = tab !== 'comenzi';

  return (
    <div className="lg:flex">
      {/* șină laterală — desktop */}
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-ink/10 bg-surface p-4 lg:flex">
        <div className="px-2 pb-4">
          <p className="eyebrow">Administrare</p>
          <p className="font-display text-xl font-semibold leading-tight">{settings?.restaurant.name ?? 'Bistro CM Pandurilor'}</p>
        </div>
        <nav aria-label="Secțiuni" className="flex-1 space-y-1 overflow-y-auto">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}
              className={`flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-medium transition ${tab === t.id ? 'bg-ink text-bg' : 'text-ink/80 hover:bg-ink/[.07]'}`}>
              <Icon name={t.icon} size={20} />
              <span className="flex-1">{t.label}</span>
              {t.id === 'comenzi' && newCount > 0 && <span className="tnum rounded-full bg-ember px-2 py-0.5 text-xs font-bold text-onember">{newCount}</span>}
            </button>
          ))}
          <a href="/admin/bucatarie" className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-3 text-[15px] font-medium text-ink/80 hover:bg-ink/[.07]">
            <Icon name="flame" size={20} /> Ecran bucătărie
          </a>
        </nav>
        <div className="space-y-2 border-t border-ink/10 pt-3">
          {soundBtn}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{session.name}</p>
              <p className="text-xs text-ink/60">{ROLE_LABEL[session.role]}</p>
            </div>
            <button type="button" onClick={logout} className="btn-ghost !min-h-[40px] !px-3 text-sm"><Icon name="logout" /> Ieși</button>
          </div>
        </div>
      </aside>

      <div className={`min-w-0 flex-1 lg:pb-8 ${tabs.length > 1 ? 'pb-24' : 'pb-8'}`}>
        {/* antet — mobil */}
        <header className="no-print sticky top-0 z-20 flex items-center gap-2 border-b border-ink/10 bg-surface px-3 py-2 lg:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{session.name}</p>
            <p className="text-xs text-ink/60">{ROLE_LABEL[session.role]}</p>
          </div>
          {soundBtn}
          <a href="/admin/bucatarie" aria-label="Ecran bucătărie" title="Ecran bucătărie" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink/[.07]"><Icon name="flame" /></a>
          <button type="button" onClick={logout} aria-label="Ieși din cont" title="Ieși din cont" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink/[.07]"><Icon name="logout" /></button>
        </header>

        {session.devPin && (
          <p role="note" className="flex items-start gap-2 border-b border-saffron/30 bg-saffron/10 px-4 py-2 text-[13px] text-ink/80">
            <Icon name="warn" size={16} className="mt-0.5 shrink-0 text-saffron" />
            PIN implicit de dezvoltare activ. Setează variabila ADMIN_PIN înainte de lansare.
          </p>
        )}
        {sound && !isArmed && (
          <p role="note" className="border-b border-ink/10 bg-ink/[.05] px-4 py-2 text-[13px] text-ink/75">
            Sunetul pornește după primul click sau prima atingere pe pagină (regulă a browserului).
          </p>
        )}

        <main id="continut" className="mx-auto max-w-[1500px] p-3 sm:p-5 lg:p-8">
          <h1 className="mb-4 font-display text-2xl font-semibold sm:text-3xl">{tabs.find((t) => t.id === tab)?.label}</h1>
          {tab === 'comenzi' && <OrdersTab orders={orders} error={error} patch={patch} role={session.role} now={now} defaultPrep={settings?.ordering.prepMinutes ?? null} />}
          {needsSettings && !settings && (loadError
            ? <div className="space-y-3"><ErrorNote>{loadError}</ErrorNote><button type="button" className="btn-ghost" onClick={reload}>Încearcă din nou</button></div>
            : <Skeletons n={4} />)}
          {needsSettings && settings && (
            <>
              {tab === 'meniu' && <MenuTab />}
              {tab === 'program' && <HoursTab />}
              {tab === 'promotii' && <PromosTab />}
              {tab === 'clienti' && <CustomersTab />}
              {tab === 'statistici' && <StatsTab />}
              {tab === 'echipa' && session.role === 'admin' && <TeamTab />}
            </>
          )}
        </main>
      </div>

      {/* file jos — mobil */}
      {tabs.length > 1 && <nav aria-label="Secțiuni" className="no-print noscroll fixed inset-x-0 bottom-0 z-30 flex gap-1 overflow-x-auto border-t border-ink/10 bg-surface px-2 pt-1.5 lg:hidden" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), .4rem)' }}>
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}
            className={`relative flex min-h-[56px] min-w-[76px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[11px] font-semibold ${tab === t.id ? 'bg-ink text-bg' : 'text-ink/70'}`}>
            <Icon name={t.icon} size={22} />
            {t.short}
            {t.id === 'comenzi' && newCount > 0 && <span className="tnum absolute right-2 top-1 rounded-full bg-ember px-1.5 text-[11px] font-bold text-onember">{newCount}</span>}
          </button>
        ))}
      </nav>}
    </div>
  );
}
