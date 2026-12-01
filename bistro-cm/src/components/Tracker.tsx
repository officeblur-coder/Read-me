'use client';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useState } from 'react';
import { usePoll } from '@/lib/hooks';
import { lei } from '@/lib/menu';
import { STATUS_LABEL, type OrderStatus, type PublicOrder } from '@/lib/types';
import { Back, Check, Monogram, Phone } from './icons';

const HINT: Record<OrderStatus, string> = {
  received: 'Am trimis comanda la restaurant. Așteptăm confirmarea.', confirmed: 'Restaurantul a confirmat comanda.', preparing: 'Bucătăria lucrează la preparatele tale.',
  ready: 'Totul e gata.', delivering: 'Comanda a plecat spre tine.', done: 'Poftă bună!', rejected: 'Restaurantul nu a putut prelua comanda.', cancelled: 'Comanda a fost anulată.',
};
const time = (iso: string) => new Date(iso).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

export function Tracker({ id, token, pay }: { id: string; token: string; pay?: string }) {
  const [o, setO] = useState<PublicOrder | null>(null); const [err, setErr] = useState<string | null>(null); const [offline, setOffline] = useState(false); const [phone, setPhone] = useState<string | null>(null);
  const final = o && ['done', 'rejected', 'cancelled'].includes(o.status);
  usePoll(async () => {
    try {
      const r = await fetch(`/api/orders/${id}?t=${encodeURIComponent(token)}`);
      if (r.status === 404) { setErr('Nu am găsit această comandă. Verifică linkul primit.'); return; }
      if (r.ok) { setO(await r.json()); setOffline(false); }
      if (phone === null) { const c = await fetch('/api/config'); if (c.ok) setPhone((await c.json()).restaurant.phone ?? ''); }
    } catch { setOffline(true); }
  }, 4000, !final && !err);
  const cancel = async () => {
    if (!confirm('Anulezi comanda?')) return;
    const r = await fetch(`/api/orders/${id}?t=${encodeURIComponent(token)}`, { method: 'DELETE' }); const j = await r.json();
    if (r.ok) setO(j); else alert(j.error);
  };

  const steps: OrderStatus[] = o?.mode === 'pickup' ? ['received', 'confirmed', 'preparing', 'ready', 'done'] : ['received', 'confirmed', 'preparing', 'ready', 'delivering', 'done'];
  const idx = o ? steps.indexOf(o.status) : -1; const bad = o && (o.status === 'rejected' || o.status === 'cancelled');
  const at = (s: OrderStatus) => o?.events.find((e) => e.status === s)?.at;
  const confirmedAt = at('confirmed');
  const eta = o && o.etaMinutes != null && confirmedAt && !final ? new Date(+new Date(confirmedAt) + o.etaMinutes * 60_000) : null;
  const pct = idx < 0 ? 0 : (idx / (steps.length - 1)) * 100;

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-16 pt-5">
        <div className="flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5" aria-label="Înapoi la meniu"><Monogram size={40} /><span className="font-display font-extrabold tracking-tight">Bistro CM</span></a>
          <a href="/" className="btn-ghost !min-h-[42px] text-sm"><Back size={16} /> Meniu</a>
        </div>
        {err ? <div className="card mt-10 p-6"><h1 className="font-display text-2xl font-bold">Comandă negăsită</h1><p className="mt-2 text-ink/70">{err}</p><a href="/" className="btn-primary mt-5">Înapoi la meniu</a></div>
          : !o ? <div className="mt-10 space-y-4" aria-busy="true" aria-label="Se încarcă comanda"><div className="skeleton h-72 rounded-[2rem]" /><div className="skeleton h-40 rounded-[2rem]" /></div>
            : (
              <>
                {pay === 'ok' && o.payment.status !== 'paid' && <p className="mt-5 rounded-2xl bg-ink/[.06] p-4 text-sm">Plata se confirmă în câteva momente.</p>}
                {pay === 'anulata' && o.payment.status !== 'paid' && <p className="mt-5 rounded-2xl bg-danger/15 p-4 text-sm text-danger">Plata online nu a fost finalizată. Comanda rămâne înregistrată ca neplătită — contactează restaurantul.</p>}
                {offline && <p role="status" className="mt-5 rounded-2xl bg-danger/15 p-4 text-sm text-danger">Fără conexiune. Reîncercăm automat.</p>}
                <section className="glass relative mt-6 overflow-hidden rounded-[2.2rem] p-6 md:p-8" aria-live="polite">
                  <div className={`pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl ${bad ? 'bg-danger/25' : 'bg-ember/30'}`} aria-hidden />
                  <p className="eyebrow relative">Comanda #{o.number} · {o.mode === 'delivery' ? 'livrare' : 'ridicare personală'}</p>
                  <AnimatePresence mode="wait">
                    <motion.div key={o.status} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="relative">
                      <h1 className="mt-3 font-display text-[2.4rem] font-extrabold leading-[.98] tracking-[-.035em] md:text-6xl">{STATUS_LABEL[o.status]}</h1>
                      <p className="mt-3 text-lg text-ink/70">{o.status === 'ready' ? (o.mode === 'pickup' ? 'Te așteptăm să o ridici.' : 'Urmează să plece spre tine.') : HINT[o.status]}{o.status === 'rejected' && o.rejectReason ? ` Motiv: ${o.rejectReason}` : ''}</p>
                    </motion.div>
                  </AnimatePresence>
                  {!bad && (
                    <div className="relative mt-7">
                      <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={idx} aria-label="Progresul comenzii">
                        <motion.div className="relative h-full rounded-full bg-ember" initial={false} animate={{ width: `${Math.max(pct, 4)}%` }} transition={{ type: 'spring', stiffness: 120, damping: 22 }}>
                          {!final && <span className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 translate-x-1/2 rounded-full bg-ember"><span className="absolute inset-0 rounded-full bg-ember" style={{ animation: 'pulse-ring 1.6s ease-out infinite' }} /></span>}
                        </motion.div>
                      </div>
                    </div>
                  )}
                  <div className="relative mt-6 grid gap-3 sm:grid-cols-2">
                    {o.when.type === 'scheduled' && <div className="rounded-2xl bg-ink/[.06] p-4"><p className="eyebrow">Programată pentru</p><p className="tnum mt-1 font-display text-2xl font-bold">{new Date(o.when.at).toLocaleString('ro-RO', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p></div>}
                    {eta ? <div className="rounded-2xl bg-ink/[.06] p-4"><p className="eyebrow">Estimarea restaurantului</p><p className="tnum mt-1 font-display text-2xl font-bold">în jurul orei {time(eta.toISOString())}</p><p className="text-xs text-ink/55">{o.mode === 'delivery' ? 'pregătire, fără drumul curierului' : 'gata de ridicat'}</p></div>
                      : !final && o.when.type === 'asap' && <div className="rounded-2xl bg-ink/[.06] p-4"><p className="eyebrow">Timp estimat</p><p className="mt-1 text-[15px] text-ink/75">Îl afișăm aici imediat ce restaurantul îl comunică.</p></div>}
                    {o.status === 'done' && o.pointsEarned ? <div className="rounded-2xl bg-ember/15 p-4"><p className="eyebrow">Fidelitate</p><p className="mt-1 font-display text-2xl font-bold">+{o.pointsEarned} puncte</p></div> : null}
                  </div>
                </section>

                <ol className="mt-6 px-2">
                  {steps.map((s, i) => { const done = !bad && i <= idx; const t = at(s); return (
                    <li key={s} className="relative flex gap-4 pb-5 last:pb-0">
                      {i < steps.length - 1 && <span className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 rounded ${!bad && i < idx ? 'bg-ember' : 'bg-ink/10'}`} aria-hidden />}
                      <span className={`relative grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors duration-500 ${done ? 'bg-ember text-onember' : 'bg-ink/10 text-transparent'}`}><Check size={15} strokeWidth={3} /></span>
                      <p className={`flex flex-1 items-baseline justify-between gap-3 pt-0.5 ${done ? 'font-semibold' : 'text-ink/50'}`}><span>{STATUS_LABEL[s]}{!bad && i === idx && !final && <span className="sr-only"> (stare curentă)</span>}</span>{t && <span className="tnum text-sm font-normal text-ink/55">{time(t)}</span>}</p>
                    </li>); })}
                </ol>

                <section className="card mt-6 p-5">
                  <h2 className="eyebrow">Ce ai comandat</h2>
                  <ul className="mt-2 divide-y divide-ink/10">
                    {o.lines.map((l, i) => <li key={i} className="flex gap-3 py-2.5"><span className="tnum w-7 shrink-0 font-semibold text-ember">{l.qty}×</span><span className="min-w-0 flex-1"><span className="block font-medium">{l.name}{l.by && <span className="ml-2 text-xs font-normal text-ink/50">{l.by}</span>}</span>{(l.options.length > 0 || l.note) && <span className="block text-[13px] text-ink/60">{[...l.options.map((x) => (x.qty > 1 ? `${x.qty}× ` : '') + x.name), l.note && `„${l.note}”`].filter(Boolean).join(', ')}</span>}</span><span className="tnum shrink-0 text-ink/75">{lei(l.unit * l.qty)}</span></li>)}
                  </ul>
                  <dl className="mt-3 space-y-1 border-t border-ink/10 pt-3 text-[15px] text-ink/75">
                    {o.totals.packaging > 0 && <div className="flex justify-between"><dt>Ambalaje</dt><dd className="tnum">{lei(o.totals.packaging)}</dd></div>}
                    {o.totals.promo + o.totals.reward > 0 && <div className="flex justify-between"><dt>Reduceri</dt><dd className="tnum">−{lei(o.totals.promo + o.totals.reward)}</dd></div>}
                    {o.mode === 'delivery' && <div className="flex justify-between"><dt>Livrare</dt><dd className="tnum">{o.totals.delivery == null ? 'se confirmă de restaurant' : o.totals.delivery === 0 ? 'gratuită' : lei(o.totals.delivery)}</dd></div>}
                    <div className="flex justify-between pt-1 font-display text-xl font-bold text-ink"><dt>Total</dt><dd className="tnum">{lei(o.totals.total)}</dd></div>
                    <div className="flex justify-between text-sm"><dt>Plată</dt><dd>{o.payment.method === 'stripe' ? 'card online' : o.payment.method === 'cash' ? 'numerar' : 'card la primire'}{o.payment.status === 'paid' ? ' · plătită' : ''}</dd></div>
                  </dl>
                  {o.address && <p className="mt-3 text-sm text-ink/65">Livrare la: {o.address.street}{o.address.details ? `, ${o.address.details}` : ''}, {o.address.zoneName}</p>}
                </section>
                <div className="mt-5 flex flex-wrap gap-3">
                  {phone ? <a className="btn-ghost" href={`tel:${phone}`}><Phone size={18} /> Sună la restaurant</a> : null}
                  {o.status === 'received' && <button className="btn-ghost" onClick={cancel}>Anulează comanda</button>}
                  {final && <a className="btn-primary" href="/">Comandă din nou</a>}
                </div>
              </>
            )}
      </main>
    </MotionConfig>
  );
}
