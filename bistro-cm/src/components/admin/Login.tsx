'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, type Session } from './api';
import { Icon } from './icons';
import { ErrorNote } from './ui';
import { arm } from './sound';

export default function Login({ onLogin, subtitle = 'Administrare' }: { onLogin: (s: Session) => void; subtitle?: string }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async (p: string) => {
    if (p.length < 4 || busy) return;
    setBusy(true); setError(null);
    try {
      const s = await api<Session>('/api/admin/login', { method: 'POST', body: { pin: p } });
      onLogin(s);
    } catch (e) {
      setError(errMsg(e)); setPin('');
    } finally {
      setBusy(false);
    }
  }, [busy, onLogin]);

  const press = useCallback((d: string) => { arm(); setError(null); setPin((p) => (p.length < 8 ? p + d : p)); }, []);
  const back = useCallback(() => setPin((p) => p.slice(0, -1)), []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { back(); e.preventDefault(); }
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { void submit(pin); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [press, back, submit, pin]);

  const key = 'flex h-[72px] items-center justify-center rounded-3xl bg-ink/[.07] text-3xl font-semibold tnum transition hover:bg-ink/[.12] active:scale-95 disabled:opacity-40';
  return (
    <main id="continut" className="flex min-h-dvh items-center justify-center p-4">
      <div className="card w-full max-w-sm p-6 sm:p-8">
        <p className="eyebrow">Bistro CM Pandurilor</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">{subtitle}</h1>
        <p className="mt-2 text-sm text-ink/65">Introdu codul PIN pentru a continua.</p>

        <div className="my-6 flex h-12 items-center justify-center gap-3" role="status" aria-live="polite" aria-label={`${pin.length} cifre introduse`}>
          {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
            <span key={i} className={`h-4 w-4 rounded-full transition ${i < pin.length ? 'bg-ember' : 'bg-ink/15'}`} />
          ))}
        </div>

        <ErrorNote className="mb-4">{error}</ErrorNote>

        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" className={key} onClick={() => press(d)} disabled={busy}>{d}</button>
          ))}
          <button type="button" className={key} onClick={back} disabled={busy || !pin} aria-label="Șterge ultima cifră"><Icon name="backspace" size={28} /></button>
          <button type="button" className={key} onClick={() => press('0')} disabled={busy}>0</button>
          <button type="button" className={`${key} !bg-ember !text-onember`} onClick={() => void submit(pin)} disabled={busy || pin.length < 4} aria-label="Intră">
            <Icon name="check" size={30} />
          </button>
        </div>
        <p className="mt-5 text-center text-xs text-ink/55">{busy ? 'Se verifică…' : 'PIN-ul are între 4 și 8 cifre. Poți folosi și tastatura.'}</p>
      </div>
    </main>
  );
}
