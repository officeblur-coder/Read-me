'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { lineKey } from './pricing';
import type { CartLine, PublicSettings, Selections } from './types';

export type HistoryEntry = { id: string; token: string; number: number; at: string; total: number; lines: CartLine[]; names: string[] };
export type Profile = { name: string; phone: string; street?: string; details?: string; zoneId?: string };
export type Consent = { decided: boolean; analytics: boolean; marketing: boolean; personalization: boolean };
export type GroupSession = { code: string; memberId: string; name: string; isHost: boolean };
type SheetName = null | 'cart' | 'profile';

type State = {
  lines: CartLine[]; favorites: string[]; history: HistoryEntry[]; profile: Profile | null; customerToken: string | null;
  consent: Consent; theme: 'system' | 'dark' | 'light'; group: GroupSession | null; adult: boolean; cartId: string;
  // efemere
  settings: PublicSettings | null; productOpen: { id: string; origin: string } | null; sheet: SheetName;
  lastAdded: { id: string; at: number } | null; hydrated: boolean;
  add: (productId: string, sel?: Selections, qty?: number, note?: string) => void;
  setQty: (key: string, qty: number) => void; clear: () => void; setLines: (l: CartLine[]) => void;
  toggleFav: (id: string) => void; openProduct: (id: string, origin?: string) => void; closeProduct: () => void;
  setSheet: (s: SheetName) => void; setTheme: (t: State['theme']) => void; setConsent: (c: Partial<Consent>) => void;
  set: (p: Partial<State>) => void; forget: () => void;
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      lines: [], favorites: [], history: [], profile: null, customerToken: null,
      consent: { decided: false, analytics: false, marketing: false, personalization: false },
      theme: 'system', group: null, adult: false, cartId: '',
      settings: null, productOpen: null, sheet: null, lastAdded: null, hydrated: false,
      add: (productId, sel = {}, qty = 1, note) => {
        const key = lineKey(productId, sel, note);
        const lines = [...get().lines]; const i = lines.findIndex((l) => l.key === key);
        if (i >= 0) lines[i] = { ...lines[i], qty: Math.min(30, lines[i].qty + qty) }; else lines.push({ key, productId, qty, sel, note });
        set({ lines, lastAdded: { id: productId, at: Date.now() }, cartId: get().cartId || Math.random().toString(36).slice(2) + Date.now().toString(36) });
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) try { navigator.vibrate(12); } catch { /* fără haptic */ }
      },
      setQty: (key, qty) => set({ lines: qty <= 0 ? get().lines.filter((l) => l.key !== key) : get().lines.map((l) => (l.key === key ? { ...l, qty: Math.min(30, qty) } : l)) }),
      clear: () => set({ lines: [] }), setLines: (lines) => set({ lines }),
      toggleFav: (id) => set({ favorites: get().favorites.includes(id) ? get().favorites.filter((x) => x !== id) : [...get().favorites, id] }),
      openProduct: (id, origin = 'x') => set({ productOpen: { id, origin } }), closeProduct: () => set({ productOpen: null }),
      setSheet: (sheet) => set({ sheet }),
      setTheme: (theme) => { set({ theme }); applyTheme(theme); },
      setConsent: (c) => { const consent = { ...get().consent, ...c, decided: true }; set(consent.personalization ? { consent } : { consent, history: [], profile: null, favorites: [] }); },
      set: (p) => set(p),
      /** dreptul de a fi uitat (pe acest dispozitiv) */
      forget: () => set({ history: [], profile: null, favorites: [], customerToken: null, lines: [], group: null, adult: false }),
    }),
    {
      name: 'cm-store', version: 1,
      partialize: (s) => ({ lines: s.lines, favorites: s.favorites, history: s.history, profile: s.profile, customerToken: s.customerToken, consent: s.consent, theme: s.theme, group: s.group, adult: s.adult, cartId: s.cartId }),
      onRehydrateStorage: () => (s) => { s?.set({ hydrated: true }); },
    },
  ),
);
export function applyTheme(t: State['theme']) {
  const r = t === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t;
  document.documentElement.dataset.theme = r;
}
export const cartCount = (lines: CartLine[]) => lines.reduce((a, l) => a + l.qty, 0);
