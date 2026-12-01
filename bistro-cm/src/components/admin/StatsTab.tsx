'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { lei } from '@/lib/menu';
import { api, errMsg } from './api';
import { Empty, ErrorNote, Section, Skeletons } from './ui';
import { Icon } from './icons';

type Stats = {
  days: number; orders: number; revenue: number; average: number; rejected: number; cancelled: number; delivery: number; pickup: number;
  byDay: { date: string; orders: number; revenue: number }[]; byHour: number[]; top: { id: string; name: string; qty: number; revenue: number }[];
};
const PERIODS = [7, 30, 90];
const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' });

export default function StatsTab() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback((n: number) => {
    setLoading(true); setError(null);
    api<Stats>(`/api/admin/stats?days=${n}`).then((d) => setData(d)).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, []);
  useEffect(() => load(days), [days, load]);

  const empty = !!data && data.orders === 0;
  const total = data ? data.delivery + data.pickup : 0;
  const pct = (n: number) => (total ? `${Math.round((n / total) * 100)}%` : '—');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label="Perioadă">
          {PERIODS.map((p) => (
            <button key={p} type="button" className="chip !min-h-[44px]" aria-pressed={days === p} onClick={() => setDays(p)}>{p} zile</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost text-sm" href="/api/admin/export?type=orders" download><Icon name="download" /> Comenzi CSV</a>
          <a className="btn-ghost text-sm" href="/api/admin/export?type=customers" download><Icon name="download" /> Clienți CSV</a>
          <a className="btn-ghost text-sm" href="/api/admin/export?type=products" download><Icon name="download" /> Produse CSV</a>
        </div>
      </div>
      <p className="text-sm text-ink/65">Cifrele sunt calculate numai din comenzile reale înregistrate pe site. Comenzile respinse și anulate nu intră în vânzări. Exporturile CSV conțin tot istoricul.</p>

      {error && <div className="space-y-3"><ErrorNote>{error}</ErrorNote><button type="button" className="btn-ghost" onClick={() => load(days)}>Încearcă din nou</button></div>}
      {!data && loading && <><div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div><Skeletons n={2} h="h-64" /></>}

      {data && (
        <div className={`space-y-5 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Tile k="Comenzi" v={String(data.orders)} />
            <Tile k="Vânzări" v={lei(data.revenue)} />
            <Tile k="Valoare medie" v={data.orders ? lei(data.average) : '—'} />
            <Tile k="Livrare / ridicare" v={`${data.delivery} / ${data.pickup}`} sub={total ? `${pct(data.delivery)} livrare · ${pct(data.pickup)} ridicare` : undefined} />
            <Tile k="Respinse" v={String(data.rejected)} sub={data.cancelled ? `și ${data.cancelled} anulate` : undefined} />
          </dl>

          {empty ? (
            <Empty title="Încă nu există comenzi în această perioadă.">Graficele și topul de produse apar după primele comenzi.</Empty>
          ) : (
            <>
              <Section title="Vânzări pe zile" desc={`Lei încasați pe zi, ultimele ${data.days} zile.`}>
                <BarChart
                  data={data.byDay.map((d) => ({ label: dayLabel(d.date), value: d.revenue, tip: `${lei(d.revenue)} · ${d.orders} ${d.orders === 1 ? 'comandă' : 'comenzi'}` }))}
                  unit="lei" valueHeader="Vânzări (lei)" format={(n) => n.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} />
              </Section>
              <Section title="Comenzi pe ore" desc="Numărul de comenzi după ora la care au fost plasate (ora serverului).">
                <BarChart
                  data={data.byHour.map((n, h) => ({ label: `${String(h).padStart(2, '0')}`, value: n, tip: `${n} ${n === 1 ? 'comandă' : 'comenzi'} între ${String(h).padStart(2, '0')}:00 și ${String(h).padStart(2, '0')}:59` }))}
                  unit="comenzi" valueHeader="Comenzi" integer format={(n) => String(n)} labelHeader="Ora" />
              </Section>
              <Section title="Cele mai vândute produse" desc="După numărul de porții vândute în perioada aleasă.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead>
                      <tr className="border-b border-ink/10 text-left text-ink/65">
                        <th scope="col" className="w-10 px-2 py-2 font-medium">Nr.</th>
                        <th scope="col" className="px-2 py-2 font-medium">Produs</th>
                        <th scope="col" className="px-2 py-2 text-right font-medium">Porții</th>
                        <th scope="col" className="px-2 py-2 text-right font-medium">Vânzări</th>
                      </tr>
                    </thead>
                    <tbody className="tnum divide-y divide-ink/10">
                      {data.top.map((p, i) => (
                        <tr key={p.id}>
                          <td className="px-2 py-2.5 text-ink/60">{i + 1}</td>
                          <td className="px-2 py-2.5 font-medium">{p.name}</td>
                          <td className="px-2 py-2.5 text-right">{p.qty}</td>
                          <td className="px-2 py-2.5 text-right">{lei(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Tile({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="card !rounded-2xl p-4">
      <dt className="text-sm text-ink/65">{k}</dt>
      <dd className="tnum mt-1 font-display text-2xl font-semibold sm:text-3xl">{v}</dd>
      {sub && <dd className="mt-0.5 text-xs text-ink/60">{sub}</dd>}
    </div>
  );
}

function niceMax(v: number, integer?: boolean) {
  if (v <= 0) return integer ? 4 : 10;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= v / 4)! * pow;
  const s = integer ? Math.max(1, Math.ceil(step)) : step;
  return Math.ceil(v / s) * s;
}

type Bar = { label: string; value: number; tip: string };

/** grafic cu bare SVG, o singură serie; tooltip la hover/atingere și tabel alternativ pentru cititoare de ecran / tastatură */
function BarChart({ data, unit, format, integer, valueHeader, labelHeader = 'Ziua' }: { data: Bar[]; unit: string; format: (n: number) => string; integer?: boolean; valueHeader: string; labelHeader?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const tid = useId();
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 220, padL = 44, padR = 8, padT = 12, padB = 26;
  const iw = w - padL - padR, ih = H - padT - padB;
  const max = niceMax(Math.max(...data.map((d) => d.value)), integer);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max).filter((t) => !integer || Number.isInteger(t));
  const slot = iw / data.length;
  const bw = Math.max(2, Math.min(28, slot - 2));
  const every = Math.ceil((data.length * 46) / iw);
  const y = (v: number) => padT + ih - (v / max) * ih;
  const hv = hover != null ? data[hover] : null;
  const tipX = hover != null ? Math.min(Math.max(padL + slot * hover + slot / 2, 90), w - 90) : 0;

  return (
    <div>
      <div ref={box} className="relative" onMouseLeave={() => setHover(null)}>
        <svg width={w} height={H} role="img" aria-describedby={tid} className="block max-w-full select-none">
          <desc id={tid}>{`Grafic cu bare, ${data.length} valori, unitate: ${unit}. Maxim: ${format(Math.max(...data.map((d) => d.value)))}. Valorile exacte sunt în tabelul de sub grafic.`}</desc>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} stroke="rgb(var(--ink))" strokeOpacity={t === 0 ? 0.35 : 0.1} strokeWidth={1} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="rgb(var(--ink))" fillOpacity={0.65} style={{ fontVariantNumeric: 'tabular-nums' }}>{format(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = padL + slot * i + (slot - bw) / 2;
            const h = d.value > 0 ? Math.max(2, (d.value / max) * ih) : 0;
            const r = Math.min(4, bw / 2, h);
            const top = padT + ih - h;
            return (
              <g key={i}>
                {h > 0 && <path d={`M${x},${padT + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${padT + ih} Z`} fill="rgb(var(--ember))" fillOpacity={hover == null || hover === i ? 1 : 0.45} />}
                {i % every === 0 && <text x={padL + slot * i + slot / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="rgb(var(--ink))" fillOpacity={0.65}>{d.label}</text>}
                <rect x={padL + slot * i} y={padT} width={slot} height={ih + padB} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {hv && (
          <div role="status" className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-xl border border-ink/10 bg-surface px-3 py-2 text-center text-xs shadow-lg" style={{ left: tipX }}>
            <p className="font-semibold">{hv.label}{labelHeader === 'Ora' ? ':00' : ''}</p>
            <p className="tnum text-ink/75">{hv.tip}</p>
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="inline-flex min-h-[40px] cursor-pointer items-center rounded-lg px-1 text-ink/70">Vezi valorile ca tabel</summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full max-w-sm text-sm">
            <thead><tr className="border-b border-ink/10 text-left text-ink/65"><th scope="col" className="py-1.5 font-medium">{labelHeader}</th><th scope="col" className="py-1.5 text-right font-medium">{valueHeader}</th></tr></thead>
            <tbody className="tnum divide-y divide-ink/10">
              {data.map((d, i) => <tr key={i}><td className="py-1.5">{d.label}</td><td className="py-1.5 text-right">{format(d.value)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
