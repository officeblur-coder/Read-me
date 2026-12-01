'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { BY_ID, lei } from '@/lib/menu';
import { computeTotals } from '@/lib/pricing';
import { useGroupView } from '@/lib/group';
import { cartCount, useStore } from '@/lib/store';
import { Photo } from './ProductBits';
import { Arrow, Bag, Check, Grid, Home, User } from './icons';

/** Insula: o singură capsulă plutitoare care își schimbă forma —
 *  navigație în repaus, confirmare la adăugare, rezumat + progres când coșul are produse. */
export function CartIsland() {
  const lines = useStore((s) => s.lines), settings = useStore((s) => s.settings), last = useStore((s) => s.lastAdded), setSheet = useStore((s) => s.setSheet), sheet = useStore((s) => s.sheet), hydrated = useStore((s) => s.hydrated);
  const gv = useGroupView((s) => s.view);
  const all = gv ? gv.members.flatMap((m) => m.lines) : lines;
  const count = hydrated ? cartCount(all) : 0;
  const totals = computeTotals({ lines: all, settings, mode: 'pickup' });
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => { if (!last) return; setFlash(last.id); const t = setTimeout(() => setFlash(null), 1900); return () => clearTimeout(t); }, [last]);

  const zone = settings?.zones.find((z) => z.active);
  const min = Math.max(settings?.ordering.minOrder ?? 0, 0);
  const goal = count === 0 ? null : totals.subtotal < min ? { to: min, text: `Încă ${lei(min - totals.subtotal)} până la comanda minimă` }
    : zone?.freeFrom != null && zone.fee ? (totals.subtotal < zone.freeFrom ? { to: zone.freeFrom, text: `Încă ${lei(zone.freeFrom - totals.subtotal)} până la livrare gratuită` } : { to: zone.freeFrom, text: 'Ai livrare gratuită' }) : null;
  const fp = flash ? BY_ID[flash] : null;
  const thumbs = [...new Set(all.map((l) => l.productId))].map((id) => BY_ID[id]).filter((p) => p?.img).slice(-3);
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  const spring = { type: 'spring' as const, stiffness: 420, damping: 34 };

  return (
    <div className={`no-print pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),.75rem)] transition-opacity ${sheet ? 'opacity-0' : ''} ${count === 0 && !fp ? 'md:hidden' : ''}`}>
      <motion.div layout transition={spring} style={{ borderRadius: 30 }} className="glass-strong pointer-events-auto w-full max-w-[460px] overflow-hidden md:w-auto md:min-w-[380px]">
        <AnimatePresence initial={false} mode="popLayout">
          {fp && (
            <motion.div key={'f' + last?.at} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="flex items-center gap-3 px-3 pt-3" role="status">
              {fp.img ? <motion.span initial={{ scale: 0.4, rotate: -18 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }} className="h-11 w-11 shrink-0 overflow-hidden rounded-2xl"><Photo p={fp} sizes="88px" /></motion.span>
                : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-leaf/20 text-leaf"><Check size={20} strokeWidth={2.6} /></span>}
              <p className="min-w-0 flex-1 text-sm"><span className="block text-ink/60">Adăugat în coș</span><span className="block truncate font-semibold">{fp.name}</span></p>
            </motion.div>
          )}
          {goal && !fp && (
            <motion.div key="goal" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 pt-3">
              <p className="mb-1.5 text-[12px] font-medium text-ink/65">{goal.text}</p>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={goal.to} aria-valuenow={Math.min(totals.subtotal, goal.to)} aria-label={goal.text}>
                <motion.div className="h-full rounded-full bg-ember" animate={{ width: `${Math.min(100, (totals.subtotal / goal.to) * 100)}%` }} transition={spring} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div layout="position" className="flex items-center gap-1 p-1.5">
          <nav className="flex md:hidden" aria-label="Navigație principală">
            <button onClick={() => scrollTo('sus')} className="grid h-[52px] w-[50px] place-items-center rounded-full text-ink/70 transition active:scale-90" aria-label="Acasă"><Home size={22} /></button>
            <button onClick={() => scrollTo('meniu')} className="grid h-[52px] w-[50px] place-items-center rounded-full text-ink/70 transition active:scale-90" aria-label="Meniu"><Grid size={22} /></button>
            <button onClick={() => setSheet('profile')} className="grid h-[52px] w-[50px] place-items-center rounded-full text-ink/70 transition active:scale-90" aria-label="Contul meu"><User size={22} /></button>
          </nav>
          <motion.button layout transition={spring} onClick={() => setSheet('cart')} style={{ borderRadius: 26 }}
            className={`flex h-[52px] flex-1 items-center justify-between gap-3 px-2 pr-4 font-semibold transition-colors ${count ? 'bg-ember text-onember shadow-[0_10px_26px_-10px_rgb(var(--ember)/.9)]' : 'bg-ink/[.07] text-ink/70'}`}
            aria-label={count ? `Coș: ${count} produse, ${lei(totals.subtotal + totals.packaging)}. Deschide` : 'Coșul este gol'}>
            <span className="flex items-center gap-2">
              {count ? (
                <>
                  <span className="hidden -space-x-3 md:flex">{thumbs.map((p) => <span key={p.id} className="h-9 w-9 overflow-hidden rounded-full border-2 border-ember"><Photo p={p} sizes="72px" /></span>)}</span>
                  <motion.span key={count} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="tnum grid h-9 min-w-9 place-items-center rounded-full bg-onember/20 px-2 text-[15px]">{count}</motion.span>
                  <span className="hidden whitespace-nowrap text-[15px] min-[420px]:inline">{gv ? 'Coș de grup' : 'Vezi coșul'}</span>
                </>
              ) : <><span className="grid h-9 w-9 place-items-center"><Bag size={20} /></span><span className="text-[15px] font-medium">Coșul tău</span></>}
            </span>
            {count > 0 && <span className="flex items-center gap-2"><span className="tnum whitespace-nowrap">{lei(totals.subtotal + totals.packaging)}</span><Arrow size={18} /></span>}
          </motion.button>
        </motion.div>
      </motion.div>
    </div>
  );
}
