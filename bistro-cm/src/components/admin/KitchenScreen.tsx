'use client';
import { useEffect, useRef, useState } from 'react';
import { api, hhmm, ROLE_LABEL, UNAUTH_EVENT, type Session } from './api';
import { Icon } from './icons';
import Login from './Login';
import { dueAt, useNow, useOrders, type AdminOrder } from './useOrders';
import { arm, armed, armOnGesture, chime, setSoundEnabled, soundEnabled } from './sound';

/** Ecran de bucătărie: mereu întunecat, litere mari, un singur buton pe bon. */
export default function KitchenScreen() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    api<Session>('/api/admin/login').then(setSession).catch(() => setSession(null));
    const out = () => setSession(null);
    window.addEventListener(UNAUTH_EVENT, out);
    return () => window.removeEventListener(UNAUTH_EVENT, out);
  }, []);

  return (
    <div data-theme="dark" className="min-h-dvh bg-bg text-ink">
      {session === undefined && <div className="p-8"><div className="skeleton h-64 rounded-3xl" aria-busy="true" aria-label="Se încarcă" /></div>}
      {session === null && <Login onLogin={setSession} subtitle="Ecran bucătărie" />}
      {session && <Board session={session} />}
    </div>
  );
}

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
}

function Board({ session }: { session: Session }) {
  const { orders, error, patch } = useOrders(true);
  const now = useNow(1000);
  const [sound, setSound] = useState(true);
  const [isArmed, setIsArmed] = useState(false);
  const [full, setFull] = useState(false);
  const [canFull, setCanFull] = useState(false);

  useEffect(() => {
    setSound(soundEnabled()); setIsArmed(armed()); setCanFull(!!document.documentElement.requestFullscreen);
    const fs = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    const off = armOnGesture(() => setIsArmed(armed()));
    document.title = 'Bucătărie — Bistro CM Pandurilor';
    return () => { document.removeEventListener('fullscreenchange', fs); off(); };
  }, []);

  const tickets = (orders ?? []).filter((o) => o.status === 'confirmed' || o.status === 'preparing')
    .sort((a, b) => (dueAt(a) ?? +new Date(a.createdAt)) - (dueAt(b) ?? +new Date(b.createdAt)));
  const waiting = (orders ?? []).filter((o) => o.status === 'received').length;

  // semnal sonor la fiecare bon nou confirmat
  const seen = useRef<Set<string> | null>(null);
  const confirmedIds = (orders ?? []).filter((o) => o.status === 'confirmed').map((o) => o.id);
  useEffect(() => {
    if (!orders) return;
    const first = seen.current === null;
    seen.current ??= new Set();
    const fresh = confirmedIds.filter((id) => !seen.current!.has(id));
    fresh.forEach((id) => seen.current!.add(id));
    if (fresh.length && (!first || armed())) chime('ticket');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmedIds.join(','), orders === null]);

  const toggleSound = () => {
    const on = !sound; setSound(on); setSoundEnabled(on);
    if (on) { arm(); setTimeout(() => { setIsArmed(armed()); chime('ticket'); }, 200); }
  };
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => { /* refuzat de browser */ });
  };
  const top = 'inline-flex min-h-[52px] items-center gap-2 rounded-full bg-ink/10 px-5 text-base font-semibold hover:bg-ink/15';

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-ink/10 px-4 py-3">
        <h1 className="font-display text-3xl font-semibold">Bucătărie</h1>
        <span className="tnum text-2xl text-ink/70">{hhmm(now)}</span>
        <span className="text-sm text-ink/60">{session.name} · {ROLE_LABEL[session.role]}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={top} onClick={toggleSound} aria-pressed={sound}><Icon name={sound ? 'bell' : 'bellOff'} size={22} /> {sound ? 'Sunet pornit' : 'Sunet oprit'}</button>
          {canFull && <button type="button" className={top} onClick={toggleFull} aria-pressed={full}><Icon name="expand" size={22} /> {full ? 'Ieși din ecran complet' : 'Ecran complet'}</button>}
          <a href="/admin" className={top}><Icon name="back" size={22} /> Administrare</a>
        </div>
      </header>

      {sound && !isArmed && <p role="note" className="bg-saffron/15 px-4 py-2 text-base">Atinge ecranul o dată ca să pornească sunetul.</p>}
      {error && <p role="alert" className="bg-danger/20 px-4 py-3 text-lg font-semibold text-danger">Fără legătură cu serverul: {error} Se reîncearcă automat.</p>}
      {waiting > 0 && (
        <p role="status" className="flex items-center gap-3 bg-ember px-4 py-3 text-xl font-bold text-onember">
          <Icon name="bell" size={26} />
          {waiting === 1 ? '1 comandă nouă așteaptă confirmarea' : `${waiting} comenzi noi așteaptă confirmarea`}
        </p>
      )}

      <main id="continut" className="flex-1 p-4">
        {!orders && !error && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-80 rounded-3xl" />)}</div>}
        {orders && tickets.length === 0 && (
          <div className="flex h-[60vh] flex-col items-center justify-center text-center">
            <p className="font-display text-5xl font-semibold text-ink/80">Nicio comandă în lucru</p>
            <p className="mt-3 text-2xl text-ink/60">Bonurile apar aici imediat ce o comandă este confirmată.</p>
          </div>
        )}
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tickets.map((o) => <Ticket key={o.id} o={o} now={now} patch={patch} />)}
        </div>
      </main>
    </div>
  );
}

function Ticket({ o, now, patch }: { o: AdminOrder; now: number; patch: (id: string, b: { status: 'preparing' | 'ready' }) => Promise<string | null> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const start = +new Date((o.events.find((e) => e.status === 'confirmed') ?? o.events[0]).at);
  const elapsed = now - start;
  const total = o.etaMinutes != null ? o.etaMinutes * 60_000 : null;
  const level = total == null ? 'none' : elapsed > total ? 'late' : elapsed > total * 0.7 ? 'warn' : 'ok';
  const timerCls = level === 'late' ? 'bg-danger text-bg' : level === 'warn' ? 'bg-saffron text-bg' : 'bg-ink/10 text-ink';
  const border = level === 'late' ? 'border-danger' : level === 'warn' ? 'border-saffron' : o.status === 'preparing' ? 'border-leaf/70' : 'border-ink/20';
  const next = o.status === 'confirmed' ? ({ status: 'preparing', label: 'Începe' } as const) : ({ status: 'ready', label: 'Gata' } as const);

  const go = async () => {
    setBusy(true); setErr(null);
    const e = await patch(o.id, { status: next.status });
    setBusy(false);
    if (e) setErr(e);
  };

  return (
    <article aria-label={`Comanda ${o.number}`} className={`flex flex-col rounded-3xl border-4 bg-surface p-4 ${border}`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="tnum font-display text-5xl font-bold leading-none">#{o.number}</h2>
          <p className="mt-2 flex items-center gap-2 text-xl font-semibold">
            <Icon name={o.mode === 'delivery' ? 'bike' : 'bag'} size={22} /> {o.mode === 'delivery' ? 'Livrare' : 'Ridicare'}
            <span className="font-normal text-ink/60">· {o.status === 'preparing' ? 'în preparare' : 'de început'}</span>
          </p>
        </div>
        <div className={`rounded-2xl px-4 py-2 text-right ${timerCls}`} role="timer" aria-label={`Timp scurs ${Math.floor(elapsed / 60000)} minute${level === 'late' ? ', termen depășit' : ''}`}>
          <p className="tnum text-4xl font-bold leading-none">{fmt(elapsed)}</p>
          <p className="mt-1 text-sm font-semibold">{total == null ? 'fără termen' : level === 'late' ? `depășit cu ${fmt(elapsed - total)}` : `din ${o.etaMinutes} min`}</p>
        </div>
      </header>

      {o.when.type === 'scheduled' && (
        <p className="mt-3 rounded-2xl bg-saffron/20 px-3 py-2 text-xl font-bold">Programată: {new Date(o.when.at).toLocaleString('ro-RO', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>
      )}

      <ul className="mt-4 flex-1 space-y-3 border-t-2 border-ink/15 pt-4">
        {o.lines.map((l, i) => (
          <li key={i}>
            <p className="flex gap-3 text-3xl font-semibold leading-tight">
              <span className="tnum shrink-0 text-saffron">{l.qty}×</span>
              <span>{l.name}</span>
            </p>
            <div className="ml-12 text-xl leading-snug">
              {l.options.map((op, j) => <p key={j} className="text-ink/85">+ {op.qty > 1 ? `${op.qty}× ` : ''}{op.name}</p>)}
              {l.note && <p className="mt-1 rounded-xl bg-saffron/25 px-2 py-1 font-bold">Notă: {l.note}</p>}
              {l.by && <p className="text-ink/60">pentru {l.by}</p>}
            </div>
          </li>
        ))}
      </ul>

      {o.kitchenNote && <p className="mt-4 rounded-2xl bg-saffron/25 px-3 py-2 text-xl font-bold">Observații: {o.kitchenNote}</p>}
      {err && <p role="alert" className="mt-3 rounded-2xl bg-danger/20 px-3 py-2 text-lg font-semibold text-danger">{err}</p>}

      <button type="button" onClick={go} disabled={busy}
        className={`mt-4 flex min-h-[88px] w-full items-center justify-center gap-3 rounded-3xl text-4xl font-bold transition active:scale-[.98] disabled:opacity-50 ${next.status === 'ready' ? 'bg-leaf text-bg' : 'bg-ember text-onember'}`}>
        {next.status === 'ready' && <Icon name="check" size={36} />}
        {busy ? 'Se trimite…' : next.label}
      </button>
    </article>
  );
}
