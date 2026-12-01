'use client';
import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { joinGroup, useGroupSync, useGroupView } from '@/lib/group';
import { usePoll } from '@/lib/hooks';
import { MENU_SOURCE } from '@/lib/menu';
import { applyTheme, useStore } from '@/lib/store';
import type { PublicSettings } from '@/lib/types';
import { CartIsland } from './CartIsland';
import { CartSheet } from './CartSheet';
import { Consent } from './Consent';
import { Hero } from './Hero';
import { Menu } from './Menu';
import { ProductSheet } from './ProductSheet';
import { ProfileSheet } from './ProfileSheet';
import { DaypartRail, ReturningRail } from './Rails';
import { Sheet } from './Sheet';
import { Monogram, Moon, Sun, User, Users } from './icons';

function Header() {
  const theme = useStore((s) => s.theme), setTheme = useStore((s) => s.setTheme), setSheet = useStore((s) => s.setSheet), name = useStore((s) => s.settings?.restaurant.name);
  const group = useStore((s) => s.group);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const h = () => setScrolled(scrollY > 24); h(); addEventListener('scroll', h, { passive: true }); return () => removeEventListener('scroll', h); }, []);
  const toggle = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  return (
    <header className="no-print fixed inset-x-0 top-0 z-40 px-2 pt-2 md:px-4 md:pt-3">
      <div className={`mx-auto flex h-14 max-w-6xl items-center justify-between rounded-full px-2 transition-all duration-500 ${scrolled ? 'glass' : 'border border-transparent'}`}>
        <a href="#sus" className="flex items-center gap-2.5 rounded-full pr-3" aria-label={`${name} — acasă`}>
          <Monogram size={40} />
          <span className="leading-none"><span className="block font-display text-[1.02rem] font-extrabold tracking-tight">Bistro CM</span><span className="block text-[10px] font-semibold uppercase tracking-[.26em] text-ink/55">Pandurilor</span></span>
        </a>
        <div className="flex items-center gap-1">
          {group && <button onClick={() => setSheet('cart')} className="mr-1 flex min-h-[40px] items-center gap-2 rounded-full bg-ember/15 px-3 text-sm font-semibold text-ember"><Users size={16} /><span className="tnum tracking-wider">{group.code}</span></button>}
          <a href="#meniu" className="hidden min-h-[40px] items-center rounded-full px-4 text-sm font-semibold text-ink/75 transition hover:bg-ink/10 md:flex">Meniu</a>
          <button onClick={toggle} className="grid h-10 w-10 place-items-center rounded-full text-ink/75 transition hover:bg-ink/10" aria-label="Schimbă tema luminos / întunecat"><Sun size={19} className="hidden [[data-theme=dark]_&]:block" /><Moon size={19} className="[[data-theme=dark]_&]:hidden" /></button>
          <button onClick={() => setSheet('profile')} className="hidden h-10 w-10 place-items-center rounded-full text-ink/75 transition hover:bg-ink/10 md:grid" aria-label="Contul meu"><User size={19} /></button>
        </div>
      </div>
    </header>
  );
}

function GroupJoin({ code, onDone }: { code: string | null; onDone: () => void }) {
  const [name, setName] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <Sheet open={!!code} onClose={onDone} label="Comandă de grup" desktop="center">
      <form className="px-5 pb-8 md:max-w-md" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await joinGroup(code!, name.trim()); onDone(); } catch (x) { setErr((x as Error).message || 'Nu am putut intra în grup.'); } setBusy(false); }}>
        <p className="text-ink/75">Ai fost invitat într-o comandă de grup la Bistro CM Pandurilor. Scrie-ți numele, alege ce vrei să mănânci, iar comanda o trimite inițiatorul.</p>
        <label className="label mt-4" htmlFor="j-name">Numele tău</label>
        <input id="j-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="given-name" autoFocus />
        {err && <p role="alert" className="mt-2 text-sm text-danger">{err}</p>}
        <button className="btn-primary mt-4 w-full" disabled={busy || name.trim().length < 2}>Intră în comandă</button>
      </form>
    </Sheet>
  );
}

export function Storefront({ initial }: { initial: PublicSettings }) {
  const settings = useStore((s) => s.settings); const set = useStore((s) => s.set); const theme = useStore((s) => s.theme); const hydrated = useStore((s) => s.hydrated);
  const [join, setJoin] = useState<string | null>(null);
  if (!settings) useStore.setState({ settings: initial });
  useEffect(() => { set({ settings: initial }); }, [initial, set]);
  useEffect(() => { if (!hydrated) return; applyTheme(theme); if (theme !== 'system') return; const m = matchMedia('(prefers-color-scheme: light)'); const h = () => applyTheme('system'); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, [theme, hydrated]);
  // disponibilitatea, prețurile și programul se actualizează fără reîncărcare
  usePoll(async () => { const r = await fetch('/api/config'); if (r.ok) set({ settings: await r.json() }); }, 45_000);
  useGroupSync();
  useEffect(() => {
    if (!hydrated) return; const code = new URLSearchParams(location.search).get('grup');
    if (code) { history.replaceState(history.state, '', location.pathname); const g = useStore.getState().group; if (g?.code !== code.toUpperCase()) setJoin(code.toUpperCase()); }
  }, [hydrated]);
  useEffect(() => { if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production' && !process.env.NEXT_PUBLIC_DEMO) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  const gErr = useGroupView((s) => s.error);

  return (
    <MotionConfig reducedMotion="user">
      <span id="sus" />
      <Header />
      <main id="continut" className="pb-36">
        <Hero />
        <div className="mx-auto max-w-6xl px-4">
          {gErr && <p role="alert" className="mb-4 rounded-2xl bg-danger/15 p-4 text-sm text-danger">{gErr}</p>}
          <ReturningRail />
          <DaypartRail />
          <Menu />
        </div>
        <footer className="mx-auto mt-10 max-w-6xl px-4 text-sm text-ink/55">
          <div className="hairline flex flex-wrap items-center justify-between gap-3 border-t pt-6">
            <p>© {new Date().getFullYear()} {initial.restaurant.name} · {initial.restaurant.city}{initial.restaurant.phone ? <> · <a className="underline" href={`tel:${initial.restaurant.phone}`}>{initial.restaurant.phone}</a></> : null}</p>
            <p className="flex gap-4"><a className="underline" href="/confidentialitate">Confidențialitate</a><span>Meniu actualizat la {MENU_SOURCE.date.split('-').reverse().join('.')}</span></p>
          </div>
        </footer>
      </main>
      <CartIsland />
      <CartSheet />
      <ProfileSheet />
      <ProductSheet />
      <GroupJoin code={join} onDone={() => setJoin(null)} />
      <Consent />
    </MotionConfig>
  );
}
