'use client';
import { useState } from 'react';
import type { OrderStatus, Role } from '@/lib/types';
import { lei } from '@/lib/menu';
import { ago, dateTime, errMsg, hhmm } from './api';
import { Icon } from './icons';
import { Empty, ErrorNote, NumInput, Skeletons } from './ui';
import { dueAt, type AdminOrder, type OrderPatch } from './useOrders';

const SHORT: Record<OrderStatus, string> = {
  received: 'Nouă', confirmed: 'Confirmată', preparing: 'În preparare', ready: 'Gata', delivering: 'În livrare',
  done: 'Finalizată', rejected: 'Respinsă', cancelled: 'Anulată',
};
const PAY: Record<AdminOrder['payment']['method'], string> = { cash: 'Numerar', card_on_delivery: 'Card la primire', stripe: 'Card online' };
const PAY_STATUS: Record<AdminOrder['payment']['status'], string> = { unpaid: 'neplătit', pending: 'plată în așteptare', paid: 'plătit' };
const ETA_CHIPS = [15, 20, 30, 45, 60];

type Props = { orders: AdminOrder[] | null; error: string | null; patch: (id: string, b: OrderPatch) => Promise<string | null>; role: Role; now: number; defaultPrep: number | null };

export default function OrdersTab({ orders, error, patch, role, now, defaultPrep }: Props) {
  if (!orders) {
    return error
      ? <ErrorNote>{error}</ErrorNote>
      : <div className="grid gap-4 xl:grid-cols-3"><Skeletons n={2} h="h-56" /><Skeletons n={2} h="h-56" /><Skeletons n={1} h="h-56" /></div>;
  }
  const today = new Date(now).toDateString();
  const cols: { id: string; title: string; hint: string; list: AdminOrder[] }[] = [
    { id: 'noi', title: 'Noi', hint: 'Așteaptă să fie acceptate', list: orders.filter((o) => o.status === 'received') },
    { id: 'lucru', title: 'În lucru', hint: 'Confirmate și în preparare', list: orders.filter((o) => o.status === 'confirmed' || o.status === 'preparing') },
    { id: 'gata', title: 'Gata', hint: 'Pregătite sau în livrare', list: orders.filter((o) => o.status === 'ready' || o.status === 'delivering') },
  ];
  const closed = orders.filter((o) => ['done', 'rejected', 'cancelled'].includes(o.status) && new Date(o.updatedAt).toDateString() === today).reverse();

  return (
    <div className="space-y-6">
      {error && <ErrorNote>Actualizarea automată nu funcționează: {error} Se reîncearcă.</ErrorNote>}
      <div className="grid items-start gap-4 xl:grid-cols-3">
        {cols.map((c) => (
          <section key={c.id} aria-labelledby={`col-${c.id}`} className={`rounded-[1.6rem] p-3 ${c.id === 'noi' && c.list.length ? 'bg-ember/10 ring-2 ring-ember/50' : 'bg-ink/[.04]'}`}>
            <div className="mb-3 flex items-baseline justify-between px-1">
              <h2 id={`col-${c.id}`} className="font-display text-lg font-semibold">
                {c.title} <span className="tnum ml-1 rounded-full bg-ink/10 px-2 py-0.5 text-sm">{c.list.length}</span>
              </h2>
              <span className="text-xs text-ink/60">{c.hint}</span>
            </div>
            <div className="space-y-3">
              {c.list.length === 0 && <p className="rounded-2xl border border-dashed border-ink/15 px-3 py-6 text-center text-sm text-ink/60">Nicio comandă aici.</p>}
              {c.list.map((o) => <OrderCard key={o.id} o={o} patch={patch} role={role} now={now} defaultPrep={defaultPrep} />)}
            </div>
          </section>
        ))}
      </div>

      <section aria-labelledby="col-inchise">
        <h2 id="col-inchise" className="mb-3 font-display text-lg font-semibold">
          Închise azi <span className="tnum ml-1 rounded-full bg-ink/10 px-2 py-0.5 text-sm">{closed.length}</span>
        </h2>
        {closed.length === 0
          ? <Empty title="Nicio comandă închisă azi." />
          : (
            <ul className="space-y-2">
              {closed.map((o) => <ClosedRow key={o.id} o={o} />)}
            </ul>
          )}
      </section>
    </div>
  );
}

function ClosedRow({ o }: { o: AdminOrder }) {
  const [open, setOpen] = useState(false);
  const tone = o.status === 'done' ? 'bg-leaf/15 text-leaf' : 'bg-danger/10 text-danger';
  return (
    <li className="card !rounded-2xl p-3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-[44px] w-full flex-wrap items-center gap-x-3 gap-y-1 text-left">
        <span className="tnum font-display text-lg font-semibold">#{o.number}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{SHORT[o.status]}</span>
        <span className="text-sm text-ink/70">{o.customer.name} · {o.mode === 'delivery' ? 'Livrare' : 'Ridicare'} · {hhmm(o.updatedAt)}</span>
        <span className="tnum ml-auto font-semibold">{lei(o.totals.total)}</span>
      </button>
      {open && (
        <div className="mt-2 border-t border-ink/10 pt-2">
          {o.rejectReason && <p className="mb-2 text-sm text-danger">Motiv: {o.rejectReason}</p>}
          <Lines o={o} />
          <div className="mt-2"><TicketBtn o={o} /></div>
        </div>
      )}
    </li>
  );
}

function Lines({ o }: { o: AdminOrder }) {
  return (
    <ul className="space-y-1.5">
      {o.lines.map((l, i) => (
        <li key={i} className="text-[15px]">
          <div className="flex gap-2">
            <span className="tnum w-8 shrink-0 font-bold">{l.qty}×</span>
            <span className="flex-1 font-medium">{l.name}</span>
            <span className="tnum text-ink/65">{lei((l.unit + l.packaging) * l.qty)}</span>
          </div>
          {(l.options.length > 0 || l.note || l.by) && (
            <div className="ml-10 text-sm text-ink/75">
              {l.options.map((op, j) => <div key={j}>+ {op.qty > 1 ? `${op.qty}× ` : ''}{op.name}</div>)}
              {l.note && <div className="font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-2">Notă: {l.note}</div>}
              {l.by && <div className="text-ink/60">pentru {l.by}</div>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function TicketBtn({ o }: { o: AdminOrder }) {
  const [err, setErr] = useState<string | null>(null);
  const print = async () => {
    setErr(null);
    // fereastra se deschide direct din click, altfel browserul o blochează
    const w = window.open('', `bon-${o.id}`, 'width=380,height=640');
    if (!w) { setErr('Browserul a blocat fereastra de tipărire. Permite ferestrele pop-up pentru acest site.'); return; }
    try {
      const res = await fetch(`/api/admin/ticket/${o.id}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error(`Bonul nu a putut fi încărcat (${res.status}).`);
      const text = await res.text();
      const d = w.document;
      d.title = `Bon #${o.number}`;
      const style = d.createElement('style');
      style.textContent = '@page{margin:4mm}body{margin:0;padding:8px;background:#fff;color:#000}pre{font:13px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;margin:0}';
      d.head.appendChild(style);
      const pre = d.createElement('pre');
      pre.textContent = text;
      d.body.replaceChildren(pre);
      w.focus();
      w.print();
    } catch (e) {
      w.close();
      setErr(errMsg(e));
    }
  };
  return (
    <>
      <button type="button" className="btn-ghost !min-h-[44px] !px-4 text-sm" onClick={print}><Icon name="print" /> Bon</button>
      {err && <ErrorNote className="mt-2 w-full">{err}</ErrorNote>}
    </>
  );
}

function EtaPicker({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Timp de preparare">
        {ETA_CHIPS.map((m) => (
          <button key={m} type="button" className="chip tnum" aria-pressed={value === m} onClick={() => onChange(m)}>{m} min</button>
        ))}
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm text-ink/70">
        Alt timp:
        <NumInput integer value={value != null && !ETA_CHIPS.includes(value) ? value : null} onChange={onChange} className="field !min-h-[40px] !w-24" placeholder="min" ariaLabel="Alt timp, în minute" />
        minute
      </label>
    </div>
  );
}

function OrderCard({ o, patch, role, now, defaultPrep }: { o: AdminOrder; patch: Props['patch']; role: Role; now: number; defaultPrep: number | null }) {
  const [panel, setPanel] = useState<null | 'accept' | 'reject' | 'eta'>(null);
  const [eta, setEta] = useState<number | null>(o.etaMinutes ?? defaultPrep ?? 30);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const staff = role !== 'kitchen';

  const run = async (body: OrderPatch) => {
    setBusy(true); setErr(null);
    const e = await patch(o.id, body);
    setBusy(false);
    if (e) setErr(e); else setPanel(null);
  };

  const due = dueAt(o);
  const late = due != null && now > due && ['confirmed', 'preparing'].includes(o.status);
  const next: { status: OrderStatus; label: string } | null =
    o.status === 'confirmed' ? { status: 'preparing', label: 'În preparare' }
    : o.status === 'preparing' ? { status: 'ready', label: 'Gata' }
    : o.status === 'ready' && staff ? (o.mode === 'delivery' ? { status: 'delivering', label: 'În livrare' } : { status: 'done', label: 'Finalizată' })
    : o.status === 'delivering' && staff ? { status: 'done', label: 'Finalizată' }
    : null;
  const t = o.totals;

  return (
    <article aria-label={`Comanda ${o.number}`} className="card !rounded-3xl p-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="tnum font-display text-2xl font-semibold">#{o.number}</h3>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${o.mode === 'delivery' ? 'bg-saffron/20 text-ink' : 'bg-ink/10 text-ink/80'}`}>
          <Icon name={o.mode === 'delivery' ? 'bike' : 'bag'} size={14} /> {o.mode === 'delivery' ? 'Livrare' : 'Ridicare'}
        </span>
        <span className="rounded-full bg-ink/10 px-2.5 py-1 text-xs font-semibold text-ink/80">{SHORT[o.status]}</span>
        <span className="ml-auto text-sm text-ink/65" title={dateTime(o.createdAt)}>{hhmm(o.createdAt)} · {ago(o.createdAt, now)}</span>
      </header>

      {o.when.type === 'scheduled' && (
        <p className="mt-2 flex items-center gap-2 rounded-2xl bg-saffron/20 px-3 py-2 text-sm font-semibold text-ink">
          <Icon name="clock" size={16} /> Programată pentru {dateTime(o.when.at)}
        </p>
      )}
      {due != null && !['received', 'done', 'rejected', 'cancelled'].includes(o.status) && (
        <p className={`mt-2 text-sm font-medium ${late ? 'text-danger' : 'text-ink/70'}`}>
          Estimat gata la {hhmm(due)} ({o.etaMinutes} min){late ? ' — depășit' : ''}
        </p>
      )}

      <div className="mt-3 space-y-1 text-[15px]">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold">{o.customer.name}</span>
          <a href={`tel:${o.customer.phone}`} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-ink/[.07] px-3 text-sm font-semibold underline-offset-2 hover:underline">
            <Icon name="phone" size={14} /> <span className="tnum">{o.customer.phone}</span>
          </a>
        </p>
        {o.address && (
          <p className="flex items-start gap-1.5 text-ink/80">
            <Icon name="pin" size={16} className="mt-1 shrink-0" />
            <span>{o.address.street}{o.address.details ? `, ${o.address.details}` : ''} <span className="text-ink/60">({o.address.zoneName})</span></span>
          </p>
        )}
        {o.groupCode && <p className="text-sm text-ink/60">Comandă de grup · cod {o.groupCode}</p>}
      </div>

      <div className="mt-3 border-t border-ink/10 pt-3"><Lines o={o} /></div>

      {o.kitchenNote && (
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-saffron/15 px-3 py-2 text-sm font-medium">
          <Icon name="note" size={16} className="mt-0.5 shrink-0 text-saffron" />
          <span><span className="font-semibold">Observații: </span>{o.kitchenNote}</span>
        </p>
      )}

      <dl className="tnum mt-3 space-y-0.5 border-t border-ink/10 pt-3 text-sm text-ink/75">
        <Row k="Subtotal" v={lei(t.subtotal)} />
        {t.packaging > 0 && <Row k="Ambalaje" v={lei(t.packaging)} />}
        {t.offers > 0 && <Row k="Oferte" v={`− ${lei(t.offers)}`} />}
        {t.promo > 0 && <Row k={`Cod promoțional${o.promoCode ? ` (${o.promoCode})` : ''}`} v={`− ${lei(t.promo)}`} />}
        {t.reward > 0 && <Row k="Recompensă fidelitate" v={`− ${lei(t.reward)}`} />}
        {o.mode === 'delivery' && <Row k="Livrare" v={t.delivery == null ? 'se confirmă' : t.delivery === 0 ? 'gratuit' : lei(t.delivery)} />}
        <div className="flex justify-between pt-1 text-base font-bold text-ink"><dt>Total</dt><dd>{lei(t.total)}</dd></div>
        <div className="flex justify-between"><dt>Plată</dt><dd className={o.payment.status === 'paid' ? 'font-semibold text-leaf' : ''}>{PAY[o.payment.method]} · {PAY_STATUS[o.payment.status]}</dd></div>
      </dl>

      <ErrorNote className="mt-3">{err}</ErrorNote>

      {panel === 'accept' && (
        <div className="mt-3 space-y-3 rounded-2xl bg-ink/[.05] p-3">
          <p className="text-sm font-semibold">În cât timp este gata?</p>
          <EtaPicker value={eta} onChange={setEta} />
          <div className="flex gap-2">
            <button type="button" className="btn-primary flex-1" disabled={busy || eta == null || eta < 1} onClick={() => run({ status: 'confirmed', etaMinutes: eta })}>
              {busy ? 'Se trimite…' : `Confirmă${eta ? ` · ${eta} min` : ''}`}
            </button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => setPanel(null)}>Înapoi</button>
          </div>
        </div>
      )}
      {panel === 'reject' && (
        <form className="mt-3 space-y-3 rounded-2xl bg-danger/10 p-3" onSubmit={(e) => { e.preventDefault(); void run({ status: 'rejected', rejectReason: reason.trim() || undefined }); }}>
          <label className="block text-sm font-semibold" htmlFor={`rej-${o.id}`}>Motivul respingerii (îl vede clientul)</label>
          <input id={`rej-${o.id}`} className="field" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="de ex. produs indisponibil" autoFocus />
          <div className="flex gap-2">
            <button type="submit" className="btn flex-1 bg-danger text-bg" disabled={busy}>{busy ? 'Se trimite…' : 'Respinge comanda'}</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => setPanel(null)}>Înapoi</button>
          </div>
        </form>
      )}
      {panel === 'eta' && (
        <div className="mt-3 space-y-3 rounded-2xl bg-ink/[.05] p-3">
          <p className="text-sm font-semibold">Timp nou de preparare (din momentul confirmării)</p>
          <EtaPicker value={eta} onChange={setEta} />
          <div className="flex gap-2">
            <button type="button" className="btn-primary flex-1" disabled={busy || eta == null || eta < 1} onClick={() => run({ etaMinutes: eta })}>{busy ? 'Se salvează…' : 'Salvează timpul'}</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => setPanel(null)}>Înapoi</button>
          </div>
        </div>
      )}

      {panel === null && (
        <div className="mt-4 flex flex-wrap gap-2">
          {o.status === 'received' && staff && (
            <>
              <button type="button" className="btn-primary min-h-[52px] flex-1 text-base" disabled={busy} onClick={() => { setErr(null); setPanel('accept'); }}><Icon name="check" /> Acceptă</button>
              <button type="button" className="btn-ghost min-h-[52px] text-danger" disabled={busy} onClick={() => { setErr(null); setPanel('reject'); }}>Respinge</button>
            </>
          )}
          {o.status === 'received' && !staff && <p className="w-full text-sm text-ink/65">Comanda așteaptă confirmarea unui manager.</p>}
          {next && (
            <button type="button" className="btn-primary min-h-[52px] flex-1 text-base" disabled={busy} onClick={() => run({ status: next.status })}>
              {busy ? 'Se trimite…' : next.label}
            </button>
          )}
          {staff && ['confirmed', 'preparing', 'ready', 'delivering'].includes(o.status) && (
            <button type="button" className="btn-ghost !px-4 text-sm" disabled={busy} onClick={() => { setErr(null); setEta(o.etaMinutes ?? defaultPrep ?? 30); setPanel('eta'); }}>
              <Icon name="clock" /> {o.etaMinutes == null ? 'Setează timp' : 'Schimbă timpul'}
            </button>
          )}
          {staff && ['confirmed', 'preparing', 'ready', 'delivering'].includes(o.status) && (
            <button type="button" className="btn-ghost !px-4 text-sm text-danger" disabled={busy} onClick={() => { setErr(null); setPanel('reject'); }}>Respinge</button>
          )}
          <TicketBtn o={o} />
        </div>
      )}
    </article>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-3"><dt>{k}</dt><dd>{v}</dd></div>;
}
