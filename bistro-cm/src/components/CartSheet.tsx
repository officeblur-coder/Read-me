'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { BY_ID, GROUPS, MAIN_CATS, lei, resolve } from '@/lib/menu';
import { pairings } from '@/lib/moods';
import { computeTotals, lineUnit } from '@/lib/pricing';
import { track } from '@/lib/analytics';
import { groupLink, startGroup, useGroupView } from '@/lib/group';
import { useMe } from '@/lib/me';
import { cartCount, useStore } from '@/lib/store';
import type { CartLine, Promo } from '@/lib/types';
import { AddButton, Photo, Qty } from './ProductBits';
import { Sheet } from './Sheet';
import { Back, Bag, Check, Clock, Gift, Link as LinkIcon, Store, Truck, Users } from './icons';

const optText = (l: CartLine) => { const p = BY_ID[l.productId]; const out: string[] = []; for (const g of p?.groupIds ?? []) for (const o of GROUPS[g].options) { const n = l.sel[g]?.[o.id]; if (n) out.push((n > 1 ? `${n}× ` : '') + o.name); } return out.join(', '); };
const Seg = <T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; label: string; options: { v: T; label: string; icon?: React.ReactNode; disabled?: boolean }[] }) => (
  <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-[1.4rem] bg-ink/[.06] p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
    {options.map((o) => (
      <button key={o.v} type="button" role="radio" aria-checked={value === o.v} disabled={o.disabled} onClick={() => onChange(o.v)} className={`relative flex min-h-[48px] items-center justify-center gap-2 rounded-[1.1rem] px-2 text-[15px] font-semibold transition disabled:opacity-40 ${value === o.v ? 'text-bg' : 'text-ink/70'}`}>
        {value === o.v && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-[1.1rem] bg-ink" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
        <span className="relative flex items-center gap-2">{o.icon}{o.label}</span>
      </button>
    ))}
  </div>
);

function LineRow({ l, editable }: { l: CartLine; editable: boolean }) {
  const s = useStore((x) => x.settings); const setQty = useStore((x) => x.setQty); const open = useStore((x) => x.openProduct);
  const p = BY_ID[l.productId]; if (!p) return null; const r = resolve(p, s); const opts = optText(l);
  return (
    <motion.li layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, marginBottom: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 36 }} className="overflow-hidden">
      <div className="flex items-center gap-3 py-2.5">
        <button type="button" onClick={() => open(p.id, 'cart')} className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-ink/[.06]" aria-label={`Detalii ${r.name}`}>{r.img ? <Photo p={p} sizes="128px" /> : <span className="grid h-full place-items-center font-serif text-2xl italic text-ink/35" aria-hidden>{r.name[0]}</span>}</button>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{r.name}</p>
          {(opts || l.note) && <p className="mt-0.5 line-clamp-2 text-[13px] text-ink/60">{[opts, l.note && `„${l.note}”`].filter(Boolean).join(' · ')}</p>}
          <p className="tnum mt-0.5 text-sm font-medium text-ink/80">{lei(lineUnit(l, s) * l.qty)}{!r.available && <span className="ml-2 font-normal text-danger">indisponibil — scoate-l din coș</span>}</p>
        </div>
        {editable ? <Qty small value={l.qty} onChange={(n) => setQty(l.key, n)} label={`Cantitate ${r.name}`} /> : <span className="tnum text-sm text-ink/60">× {l.qty}</span>}
      </div>
    </motion.li>
  );
}
const Row = ({ k, v, strong, hint }: { k: string; v: string; strong?: boolean; hint?: string }) => (
  <div className={`flex items-baseline justify-between gap-4 ${strong ? 'pt-2 font-display text-xl font-bold' : 'text-[15px] text-ink/75'}`}><span>{k}{hint && <span className="block text-xs font-normal text-ink/50">{hint}</span>}</span><span className="tnum shrink-0">{v}</span></div>
);

export function CartSheet() {
  const router = useRouter();
  const st = useStore(); const s = st.settings; const open = st.sheet === 'cart';
  const gv = useGroupView((x) => x.view); const me = useMe(open);
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery');
  const [f, setF] = useState({ name: '', phone: '', street: '', details: '', zoneId: '', note: '', promo: '', email: '' });
  const [when, setWhen] = useState<'asap' | 'scheduled'>('asap'); const [at, setAt] = useState('');
  const [pay, setPay] = useState<'cash' | 'card_on_delivery' | 'stripe'>('cash');
  const [promo, setPromo] = useState<Promo | null>(null); const [promoMsg, setPromoMsg] = useState(''); const [rewardId, setRewardId] = useState('');
  const [remember, setRemember] = useState(false); const [marketing, setMarketing] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [gName, setGName] = useState(''); const [gOpen, setGOpen] = useState(false); const [copied, setCopied] = useState(false);

  useEffect(() => { if (!open) { setStep('cart'); setErr(''); } }, [open]);
  useEffect(() => {
    if (!open || !s) return;
    const p = st.profile;
    setF((x) => ({ ...x, name: x.name || p?.name || '', phone: x.phone || p?.phone || '', street: x.street || p?.street || '', details: x.details || p?.details || '', zoneId: x.zoneId || p?.zoneId || s.zones.find((z) => z.active)?.id || '' }));
    setRemember(st.consent.personalization);
    if (!s.ordering.delivery) setMode('pickup'); else if (!s.ordering.pickup) setMode('delivery');
    setPay(s.ordering.cash ? 'cash' : s.ordering.cardOnDelivery ? 'card_on_delivery' : 'stripe');
  }, [open, s]); // eslint-disable-line react-hooks/exhaustive-deps

  const inGroup = !!st.group && !!gv; const isHost = !!st.group?.isHost;
  const allLines = useMemo(() => (inGroup ? gv!.members.flatMap((m) => m.lines) : st.lines), [inGroup, gv, st.lines]);
  const zones = s?.zones.filter((z) => z.active) ?? []; const zone = zones.find((z) => z.id === f.zoneId) ?? null;
  const reward = s?.loyalty.rewards.find((r) => r.id === rewardId) ?? null;
  const totals = computeTotals({ lines: allLines, settings: s, mode, zone, promo, reward });
  const count = cartCount(allLines);
  const minOrder = Math.max(s?.ordering.minOrder ?? 0, mode === 'delivery' ? zone?.minOrder ?? 0 : 0);
  const unavailable = allLines.some((l) => !BY_ID[l.productId] || !resolve(BY_ID[l.productId], s).available);
  const suggest = useMemo(() => { const main = st.lines.map((l) => BY_ID[l.productId]).find((p) => p && MAIN_CATS.has(p.cat)); return main ? pairings(main, s, allLines.map((l) => l.productId)).slice(0, 4) : []; }, [st.lines, allLines, s]);
  const minAt = useMemo(() => { const d = new Date(Date.now() + 30 * 60_000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }, [open, when]); // eslint-disable-line react-hooks/exhaustive-deps
  const canOrder = !inGroup || isHost;

  const applyPromo = async () => {
    setPromoMsg(''); if (!f.promo.trim()) return;
    const r = await fetch('/api/promo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: f.promo }) }).catch(() => null);
    if (!r) return setPromoMsg('Nu am putut verifica codul. Verifică conexiunea.');
    const j = await r.json(); if (!r.ok) { setPromo(null); return setPromoMsg(j.error); }
    setPromo(j); setPromoMsg(totals.subtotal >= j.minOrder ? 'Cod aplicat.' : `Codul se aplică de la ${lei(j.minOrder)}.`);
  };
  const saveAbandoned = () => { if (st.cartId) fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: st.cartId, consent: marketing, phone: f.phone, items: allLines.map((l) => ({ name: BY_ID[l.productId]?.name, qty: l.qty })), total: totals.total }) }).catch(() => {}); };
  const goCheckout = () => { setStep('checkout'); track('begin_checkout', { value: totals.subtotal, items: allLines.map((l) => ({ item_id: l.productId, item_name: BY_ID[l.productId]?.name ?? '', price: lineUnit(l, s), quantity: l.qty })) }); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr('Spune-ne cum te cheamă.');
    if (!/^(\+?40|0)7\d{8}$/.test(f.phone.replace(/[\s.-]/g, ''))) return setErr('Scrie un număr de mobil valid, de forma 07xx xxx xxx.');
    if (mode === 'delivery' && !zone) return setErr('Alege zona de livrare.');
    if (mode === 'delivery' && f.street.trim().length < 5) return setErr('Completează adresa de livrare.');
    if (when === 'scheduled' && !at) return setErr('Alege data și ora pentru comanda programată.');
    setBusy(true);
    try {
      const body = { lines: st.lines, mode, customer: { name: f.name, phone: f.phone, email: f.email || undefined }, address: mode === 'delivery' ? { zoneId: f.zoneId, street: f.street, details: f.details } : undefined,
        when: when === 'asap' ? { type: 'asap' } : { type: 'scheduled', at: new Date(at).toISOString() }, payment: pay, kitchenNote: f.note, promoCode: promo ? promo.code : undefined, rewardId: rewardId || undefined,
        customerToken: st.customerToken ?? undefined, groupCode: inGroup ? st.group!.code : undefined, memberId: st.group?.memberId, marketingConsent: marketing, cartId: st.cartId, adult: st.adult };
      const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Comanda nu a putut fi trimisă.');
      track('purchase', { value: totals.total, transaction_id: j.id, items: allLines.map((l) => ({ item_id: l.productId, item_name: BY_ID[l.productId]?.name ?? '', price: lineUnit(l, s), quantity: l.qty })) });
      const keep = remember;
      if (keep && !st.consent.personalization) st.setConsent({ personalization: true });
      st.set({
        lines: [], group: null, customerToken: j.customerToken, sheet: null, cartId: '',
        ...(keep ? { profile: { name: f.name.trim(), phone: f.phone.trim(), street: f.street.trim() || undefined, details: f.details.trim() || undefined, zoneId: f.zoneId || undefined },
          history: [{ id: j.id, token: j.token, number: j.number, at: new Date().toISOString(), total: totals.total, lines: allLines, names: allLines.map((l) => BY_ID[l.productId]?.name ?? '') }, ...st.history].slice(0, 20) } : {}),
      });
      try { sessionStorage.setItem('cm-last-order', JSON.stringify({ id: j.id, token: j.token })); } catch { /* fără stocare */ }
      if (pay === 'stripe') {
        const pr = await fetch('/api/pay/stripe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: j.id, token: j.token }) }); const pj = await pr.json();
        if (pr.ok && pj.url) { location.href = pj.url; return; }
      }
      router.push(`/comanda/${j.id}?t=${j.token}`);
    } catch (e) { setErr(e instanceof TypeError ? 'Fără conexiune. Verifică internetul și încearcă din nou — coșul tău e păstrat.' : (e as Error).message); setBusy(false); }
  };
  const share = async (code: string) => {
    const url = groupLink(code);
    if (navigator.share) { try { await navigator.share({ title: 'Comandă de grup — Bistro CM Pandurilor', text: 'Adaugă-ți preparatele aici:', url }); return; } catch { /* anulat */ } }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { prompt('Copiază linkul:', url); }
  };
  const field = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value })) });
  const payOpts = [s?.ordering.cash && { v: 'cash' as const, label: mode === 'delivery' ? 'Numerar la livrare' : 'Numerar la ridicare' }, s?.ordering.cardOnDelivery && { v: 'card_on_delivery' as const, label: mode === 'delivery' ? 'Card la livrare' : 'Card la ridicare' }, s?.payments.stripe && { v: 'stripe' as const, label: 'Card online' }].filter(Boolean) as { v: typeof pay; label: string }[];

  const totalsBox = (
    <div className="space-y-1.5">
      <Row k="Produse" v={lei(totals.subtotal)} />
      {totals.packaging > 0 && <Row k="Ambalaje" v={lei(totals.packaging)} />}
      {totals.offers > 0 && <p className="text-[13px] text-leaf">Ai economisit {lei(totals.offers)} din ofertele active.</p>}
      {totals.promo > 0 && <Row k={`Cod ${promo?.code}`} v={`−${lei(totals.promo)}`} />}
      {totals.reward > 0 && <Row k="Recompensă" v={`−${lei(totals.reward)}`} />}
      {step === 'checkout' && mode === 'delivery' && <Row k="Livrare" v={totals.delivery == null ? 'se confirmă' : totals.delivery === 0 ? 'gratuită' : lei(totals.delivery)} hint={totals.delivery == null ? 'Taxa de livrare ți-o comunică restaurantul la confirmare' : undefined} />}
      <Row k="Total" v={lei(totals.total)} strong hint={step === 'checkout' && mode === 'delivery' && totals.delivery == null ? 'fără livrare' : undefined} />
    </div>
  );

  return (
    <Sheet open={open} onClose={() => st.setSheet(null)} label={step === 'cart' ? 'Coșul tău' : 'Finalizează comanda'} desktop="side"
      header={<div className="flex items-center gap-2">{step === 'checkout' && <button onClick={() => setStep('cart')} className="btn-ghost !min-h-[40px] !w-10 !px-0" aria-label="Înapoi la coș"><Back size={18} /></button>}<h2 className="font-display text-2xl font-bold tracking-tight">{step === 'cart' ? (inGroup ? 'Coș de grup' : 'Coșul tău') : 'Finalizează comanda'}</h2></div>}
      footer={count > 0 && s?.ordering.enabled !== false ? (
        step === 'cart' ? (
          <div className="pb-1">{totalsBox}
            {totals.subtotal < minOrder && <p className="mt-2 text-sm text-ink/65">Comanda minimă este {lei(minOrder)}. Mai adaugă {lei(minOrder - totals.subtotal)}.</p>}
            <button className="btn-primary mt-3 min-h-[54px] w-full text-base" disabled={unavailable || !canOrder} onClick={goCheckout}>{canOrder ? 'Continuă' : `Comanda o trimite ${gv?.hostName ?? 'inițiatorul'}`}</button>
          </div>
        ) : (
          <div className="pb-1">
            <AnimatePresence>{err && <motion.p role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-danger/15 px-4 py-2.5 text-sm font-medium text-danger">{err}</motion.p>}</AnimatePresence>
            <button form="checkout" type="submit" className="btn-primary mt-3 min-h-[54px] w-full text-base" disabled={busy || totals.subtotal < minOrder || !payOpts.length}>{busy ? 'Se trimite…' : pay === 'stripe' ? `Plătește ${lei(totals.total)}` : `Trimite comanda · ${lei(totals.total)}`}</button>
            <p className="mt-2 text-center text-xs text-ink/50">Restaurantul confirmă comanda și îți comunică timpul estimat.</p>
          </div>
        )
      ) : undefined}>
      {s?.ordering.enabled === false ? (
        <div className="p-6"><p className="rounded-3xl bg-ink/[.06] p-5 font-medium">{s.ordering.pauseMessage || 'Momentan nu preluăm comenzi online. Revino puțin mai târziu.'}</p></div>
      ) : count === 0 && !inGroup ? (
        <div className="flex flex-col items-center px-8 py-14 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-ink/[.06] text-ink/50"><Bag size={32} /></span>
          <p className="mt-5 font-display text-2xl font-bold tracking-tight">Coșul e gol</p><p className="mt-1 text-ink/60">Alege o poftă sau răsfoiește meniul. Pe telefon, glisează un preparat spre dreapta ca să-l adaugi.</p>
          <button className="btn-primary mt-6" onClick={() => { st.setSheet(null); setTimeout(() => document.getElementById('meniu')?.scrollIntoView({ behavior: 'smooth' }), 250); }}>Vezi meniul</button>
          <button className="btn-ghost mt-3" onClick={() => setGOpen(true)}><Users size={18} /> Începe o comandă de grup</button>
          {gOpen && <GroupStart name={gName} setName={setGName} onDone={share} />}
        </div>
      ) : step === 'cart' ? (
        <div className="px-5 pb-6">
          {inGroup ? (
            <>
              <div className="mb-3 rounded-3xl bg-ink/[.06] p-4">
                <div className="flex items-center justify-between gap-3"><div><p className="eyebrow">Comandă de grup</p><p className="tnum mt-0.5 font-display text-xl font-bold tracking-[.12em]">{gv!.code}</p></div>
                  <button className="btn-ghost !min-h-[42px] text-sm" onClick={() => share(gv!.code)}>{copied ? <><Check size={16} /> Copiat</> : <><LinkIcon size={16} /> Trimite linkul</>}</button></div>
                <p className="mt-2 text-sm text-ink/65">{isHost ? 'Fiecare își adaugă preparatele de pe telefonul lui. Tu trimiți comanda când sunteți gata.' : `Adaugă ce vrei tu. Comanda o trimite ${gv!.hostName}.`}</p>
              </div>
              {gv!.status === 'ordered' ? <p className="rounded-3xl bg-leaf/15 p-4 font-medium text-leaf">Comanda de grup a fost trimisă. <button className="underline" onClick={() => st.set({ group: null, lines: [] })}>Închide grupul</button></p> : gv!.members.map((m, i) => {
                const t = computeTotals({ lines: m.lines, settings: s, mode: 'pickup' });
                return (
                  <div key={i} className="hairline border-b py-3 last:border-0">
                    <div className="flex items-baseline justify-between"><p className="font-semibold">{m.name}{m.me && <span className="ml-2 rounded-full bg-ember/15 px-2 py-0.5 text-xs text-ember">tu</span>}{m.host && <span className="ml-2 text-xs text-ink/50">inițiator</span>}</p><p className="tnum text-sm text-ink/70">{lei(t.subtotal + t.packaging)}</p></div>
                    {m.lines.length ? <ul><AnimatePresence initial={false}>{m.lines.map((l) => <LineRow key={l.key} l={l} editable={m.me} />)}</AnimatePresence></ul> : <p className="py-2 text-sm text-ink/50">Încă nu a ales nimic.</p>}
                  </div>
                );
              })}
              <button className="mt-3 text-sm text-ink/55 underline" onClick={() => { if (confirm('Ieși din comanda de grup?')) st.set({ group: null, lines: isHost ? st.lines : [] }); }}>Ieși din comanda de grup</button>
            </>
          ) : (
            <>
              <ul><AnimatePresence initial={false}>{st.lines.map((l) => <LineRow key={l.key} l={l} editable />)}</AnimatePresence></ul>
              {suggest.length > 0 && (
                <div className="mt-4"><p className="eyebrow">Mai adaugi ceva?</p>
                  <ul className="noscroll -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
                    {suggest.map((x) => <li key={x.id} className="flex shrink-0 items-center gap-2.5 rounded-full bg-ink/[.06] p-1.5">{x.img ? <span className="h-10 w-10 overflow-hidden rounded-full"><Photo p={x} sizes="80px" /></span> : <span className="grid h-10 w-10 place-items-center rounded-full bg-ink/10 font-serif italic" aria-hidden>{x.name[0]}</span>}<span className="text-sm"><span className="block max-w-[140px] truncate font-medium">{x.name}</span><span className="tnum text-ink/55">{lei(x.price)}</span></span><AddButton p={x} size={36} origin="cart" /></li>)}
                  </ul></div>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                <button className="btn-ghost !min-h-[42px] text-sm" onClick={() => setGOpen((o) => !o)} aria-expanded={gOpen}><Users size={16} /> Comandă de grup</button>
                <button className="btn-ghost !min-h-[42px] text-sm" onClick={() => { if (confirm('Golești coșul?')) st.clear(); }}>Golește coșul</button>
              </div>
              {gOpen && <GroupStart name={gName} setName={setGName} onDone={share} />}
            </>
          )}
        </div>
      ) : (
        <form id="checkout" onSubmit={submit} noValidate className="space-y-5 px-5 pb-6">
          <Seg label="Cum primești comanda" value={mode} onChange={setMode} options={[{ v: 'delivery', label: 'Livrare', icon: <Truck size={18} />, disabled: !s?.ordering.delivery }, { v: 'pickup', label: 'Ridic eu', icon: <Store size={18} />, disabled: !s?.ordering.pickup }]} />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 sm:col-span-1"><label className="label" htmlFor="c-name">Nume</label><input id="c-name" className="field" autoComplete="name" required {...field('name')} /></div>
            <div className="col-span-2 sm:col-span-1"><label className="label" htmlFor="c-phone">Telefon</label><input id="c-phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="07xx xxx xxx" required {...field('phone')} onBlur={saveAbandoned} /></div>
          </div>
          <AnimatePresence initial={false}>
            {mode === 'delivery' ? (
              <motion.div key="d" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden">
                {zones.length > 1 && <div><label className="label" htmlFor="c-zone">Zona de livrare</label><select id="c-zone" className="field" {...field('zoneId')}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}{z.fee != null ? ` — ${z.fee === 0 ? 'gratuit' : lei(z.fee)}` : ''}</option>)}</select></div>}
                <div><label className="label" htmlFor="c-street">Adresa{zones.length === 1 ? ` (livrăm în ${zones[0].name})` : ''}</label><input id="c-street" className="field" autoComplete="street-address" placeholder="Stradă și număr" required {...field('street')} /></div>
                <div><label className="label" htmlFor="c-det">Bloc, scară, etaj, interfon <span className="font-normal text-ink/45">(opțional)</span></label><input id="c-det" className="field" autoComplete="address-line2" {...field('details')} /></div>
                {!zones.length && <p className="rounded-2xl bg-danger/15 p-3 text-sm text-danger">Nicio zonă de livrare activă. Alege ridicare personală.</p>}
                <p className="text-[13px] text-ink/55">Livrăm doar în zonele afișate. Dacă adresa ta e în afara lor, alege „Ridic eu”.</p>
              </motion.div>
            ) : (
              <motion.p key="p" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-2xl bg-ink/[.06] p-4 text-sm text-ink/75">Ridici comanda de la {s?.restaurant.name}{s?.restaurant.address ? `, ${s.restaurant.address}` : ''}. Te anunțăm aici când e gata.</motion.p>
            )}
          </AnimatePresence>
          <div>
            <Seg label="Când" value={when} onChange={setWhen} options={[{ v: 'asap', label: 'Cât mai repede' }, { v: 'scheduled', label: 'Programează', icon: <Clock size={18} /> }]} />
            {when === 'scheduled' && <div className="mt-3"><label className="label" htmlFor="c-at">Data și ora</label><input id="c-at" type="datetime-local" className="field" min={minAt} value={at} onChange={(e) => setAt(e.target.value)} /></div>}
          </div>
          {payOpts.length > 0 ? (
            <fieldset><legend className="label">Plata</legend>
              <div className="grid gap-2">{payOpts.map((o) => <label key={o.v} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl border px-4 transition ${pay === o.v ? 'border-ember bg-ember/10' : 'hairline'}`}><input type="radio" name="pay" checked={pay === o.v} onChange={() => setPay(o.v)} className="h-5 w-5 accent-[rgb(var(--ember))]" /><span className="font-medium">{o.label}</span></label>)}</div>
              {!s?.payments.stripe && <p className="mt-2 text-[13px] text-ink/50">Plata online cu cardul va fi disponibilă după activarea procesatorului de plăți.</p>}
            </fieldset>
          ) : <p className="rounded-2xl bg-danger/15 p-3 text-sm text-danger">Nicio metodă de plată activă. Contactează restaurantul.</p>}
          <div><label className="label" htmlFor="c-note">Observații pentru bucătărie <span className="font-normal text-ink/45">(opțional)</span></label><textarea id="c-note" rows={2} maxLength={400} className="field py-3" {...field('note')} /></div>
          {s?.hasPromos && (
            <div><label className="label" htmlFor="c-promo">Cod promoțional</label>
              <div className="flex gap-2"><input id="c-promo" className="field uppercase" autoCapitalize="characters" autoComplete="off" {...field('promo')} /><button type="button" className="btn-ghost shrink-0" onClick={applyPromo}>Aplică</button></div>
              {promoMsg && <p className={`mt-1.5 text-sm ${promo ? 'text-leaf' : 'text-danger'}`} role="status">{promoMsg}</p>}</div>
          )}
          {s?.loyalty.enabled && me && s.loyalty.rewards.some((r) => me.points >= r.cost) && (
            <fieldset><legend className="label flex items-center gap-1.5"><Gift size={15} /> Folosește o recompensă ({me.points} puncte)</legend>
              <div className="grid gap-2">{s.loyalty.rewards.filter((r) => me.points >= r.cost).map((r) => <label key={r.id} className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border px-4 ${rewardId === r.id ? 'border-ember bg-ember/10' : 'hairline'}`}><input type="checkbox" checked={rewardId === r.id} onChange={(e) => setRewardId(e.target.checked ? r.id : '')} className="h-5 w-5 accent-[rgb(var(--ember))]" /><span className="flex-1 font-medium">{r.name}</span><span className="tnum text-sm text-ink/55">{r.cost} puncte</span></label>)}</div>
            </fieldset>
          )}
          <div className="space-y-2.5 text-sm text-ink/75">
            <label className="flex items-start gap-3"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--ember))]" /><span>Ține minte datele și comenzile mele pe acest dispozitiv, ca data viitoare să comand dintr-o atingere.</span></label>
            <label className="flex items-start gap-3"><input type="checkbox" checked={marketing} onChange={(e) => { setMarketing(e.target.checked); }} className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--ember))]" /><span>Sunt de acord să primesc oferte și, dacă nu finalizez comanda, un memento de la restaurant.</span></label>
            <p className="text-xs text-ink/50">Trimițând comanda, datele tale sunt folosite pentru preluarea și livrarea ei. <a href="/confidentialitate" className="underline">Confidențialitate</a></p>
          </div>
          <div className="rounded-3xl bg-ink/[.05] p-4"><p className="eyebrow mb-2">Costuri</p>{totalsBox}</div>
        </form>
      )}
    </Sheet>
  );
}

function GroupStart({ name, setName, onDone }: { name: string; setName: (s: string) => void; onDone: (code: string) => void }) {
  const lines = useStore((s) => s.lines); const profile = useStore((s) => s.profile);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (!name && profile?.name) setName(profile.name.split(' ')[0]); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form className="mt-4 w-full rounded-3xl bg-ink/[.06] p-4 text-left" onSubmit={async (e) => { e.preventDefault(); setErr(''); setBusy(true); try { onDone(await startGroup(name.trim(), lines)); } catch (x) { setErr((x as Error).message || 'Nu am putut crea grupul.'); } setBusy(false); }}>
      <p className="font-semibold">Comandă de grup</p><p className="mt-1 text-sm text-ink/65">Primești un link pe care îl trimiți colegilor sau prietenilor. Fiecare își adaugă preparatele, iar comanda pleacă o singură dată.</p>
      <label className="label mt-3" htmlFor="g-name">Numele tău</label>
      <div className="flex gap-2"><input id="g-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="given-name" /><button className="btn-primary shrink-0" disabled={busy || name.trim().length < 2}>Creează</button></div>
      {err && <p role="alert" className="mt-2 text-sm text-danger">{err}</p>}
    </form>
  );
}
