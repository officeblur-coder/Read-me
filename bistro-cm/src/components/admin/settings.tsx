'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Role, Settings } from '@/lib/types';
import { api, errMsg } from './api';

type Ctx = {
  settings: Settings | null;
  loadError: string | null;
  reload: () => void;
  role: Role;
  /** Salvează cheile trimise. `optimistic` aplică imediat în interfață și revine la valoarea veche dacă salvarea eșuează.
   *  Întoarce null la succes sau mesajul de eroare. */
  save: (patch: Partial<Settings>, opts?: { optimistic?: boolean }) => Promise<string | null>;
};
const C = createContext<Ctx | null>(null);

export function SettingsProvider({ role, children }: { role: Role; children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const ref = useRef<Settings | null>(null);
  ref.current = settings;
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const reload = useCallback(() => {
    setLoadError(null);
    api<Settings>('/api/admin/settings').then(setSettings).catch((e) => setLoadError(errMsg(e)));
  }, []);
  useEffect(() => { if (role !== 'kitchen') reload(); }, [role, reload]);

  const save = useCallback<Ctx['save']>((patch, opts) => {
    const keys = Object.keys(patch) as (keyof Settings)[];
    const pick = (src: Settings) => Object.fromEntries(keys.map((k) => [k, src[k]])) as Partial<Settings>;
    const before = ref.current ? pick(ref.current) : null;
    if (opts?.optimistic) setSettings((s) => (s ? { ...s, ...patch } : s));
    // salvările se trimit pe rând, ca ultima apăsare să câștige
    const run = queue.current.then(async () => {
      try {
        const next = await api<Settings>('/api/admin/settings', { method: 'PUT', body: patch });
        setSettings((s) => (s ? { ...s, ...pick(next) } : next));
        return null;
      } catch (e) {
        if (opts?.optimistic && before) setSettings((s) => (s ? { ...s, ...before } : s));
        return errMsg(e);
      }
    });
    queue.current = run;
    return run;
  }, []);

  return <C.Provider value={{ settings, loadError, reload, role, save }}>{children}</C.Provider>;
}

export function useSettings() {
  const c = useContext(C);
  if (!c) throw new Error('SettingsProvider lipsește');
  return c;
}

/** Ciornă locală pentru o cheie din setări, cu buton „Salvează”. */
export function useDraft<K extends keyof Settings>(key: K, validate?: (v: Settings[K]) => string | null) {
  const { settings, save } = useSettings();
  const source = settings![key];
  const [base, setBase] = useState(source);
  const [draft, setDraft] = useState(source);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  if (source !== base) { setBase(source); setDraft(source); }
  const dirty = JSON.stringify(draft) !== JSON.stringify(source);
  const set = useCallback((v: Settings[K] | ((p: Settings[K]) => Settings[K])) => { setSaved(false); setDraft(v); }, []);
  const submit = async () => {
    const v = validate?.(draft) ?? null;
    if (v) { setError(v); return; }
    setSaving(true); setError(null);
    const err = await save({ [key]: draft } as unknown as Partial<Settings>);
    setSaving(false); setError(err); setSaved(!err);
  };
  const reset = () => { setDraft(source); setError(null); };
  return { draft, set, dirty, saving, error, saved, submit, reset, bar: { dirty, saving, error, saved, onSave: submit, onReset: reset } };
}
