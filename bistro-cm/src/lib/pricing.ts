import { BY_ID, GROUPS, priceOf, resolve } from './menu';
import type { CartLine, OrderLine, Promo, PublicSettings, Reward, Selections, Settings, Totals, Zone } from './types';

type S = Settings | PublicSettings;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function selCount(sel: Selections, gid: string) {
  return Object.values(sel[gid] ?? {}).reduce((a, b) => a + b, 0);
}
/** validează opțiunile obligatorii; întoarce numele primului grup incomplet */
export function missingGroup(productId: string, sel: Selections): string | null {
  const p = BY_ID[productId]; if (!p) return 'produs';
  for (const gid of p.groupIds) {
    const g = GROUPS[gid]; const n = selCount(sel, gid);
    if (n < g.min || n > g.max) return g.name;
  }
  return null;
}
export function optionsTotal(productId: string, sel: Selections) {
  const p = BY_ID[productId]; let t = 0;
  for (const gid of p?.groupIds ?? []) for (const o of GROUPS[gid].options) t += (sel[gid]?.[o.id] ?? 0) * o.price;
  return r2(t);
}
export function lineUnit(line: CartLine, s: S | null, now = new Date()) {
  const p = BY_ID[line.productId]; if (!p) return 0;
  return r2(priceOf(p, s, now).price + optionsTotal(line.productId, line.sel));
}
export function toOrderLine(line: CartLine, s: S, now = new Date(), by?: string): OrderLine | null {
  const p = BY_ID[line.productId]; if (!p) return null;
  const rp = resolve(p, s);
  const options: OrderLine['options'] = [];
  for (const gid of p.groupIds) for (const o of GROUPS[gid].options) {
    const q = line.sel[gid]?.[o.id] ?? 0;
    if (q > 0) options.push({ group: GROUPS[gid].name, name: o.name, qty: q, price: o.price });
  }
  return {
    productId: p.id, name: rp.name, qty: line.qty, unit: lineUnit(line, s, now),
    packaging: s.ordering.packagingFees && p.packaging ? p.packaging.price : 0, options, note: line.note || undefined, by,
  };
}

export type TotalsInput = {
  lines: CartLine[]; settings: S | null; mode: 'delivery' | 'pickup'; zone?: Zone | null;
  promo?: Promo | null; reward?: Reward | null; now?: Date;
};
export function computeTotals({ lines, settings: s, mode, zone, promo, reward, now = new Date() }: TotalsInput): Totals {
  let subtotal = 0, packaging = 0, base = 0;
  for (const l of lines) {
    const p = BY_ID[l.productId]; if (!p) continue;
    subtotal += lineUnit(l, s, now) * l.qty;
    base += (resolve(p, s).price + optionsTotal(l.productId, l.sel)) * l.qty;
    if (s?.ordering.packagingFees !== false && p.packaging) packaging += p.packaging.price * l.qty;
  }
  subtotal = r2(subtotal); packaging = r2(packaging);
  const offers = r2(base - subtotal);
  let promoD = 0;
  if (promo && promo.active && subtotal >= promo.minOrder) promoD = promo.type === 'percent' ? r2(subtotal * promo.value / 100) : Math.min(promo.value, subtotal);
  const rewardD = reward ? Math.min(reward.value, r2(subtotal - promoD)) : 0;
  let delivery: number | null = 0;
  if (mode === 'delivery') {
    if (!zone) delivery = null;
    else if (zone.fee == null) delivery = null;
    else delivery = zone.freeFrom != null && subtotal >= zone.freeFrom ? 0 : zone.fee;
  }
  const total = r2(subtotal + packaging - promoD - rewardD + (delivery ?? 0));
  return { subtotal, packaging, offers, promo: promoD, reward: rewardD, delivery, total };
}
export function lineKey(productId: string, sel: Selections, note?: string) {
  const parts = Object.keys(sel).sort().map((g) => g + ':' + Object.keys(sel[g]).filter((o) => sel[g][o] > 0).sort().map((o) => o + 'x' + sel[g][o]).join(','));
  return productId + '|' + parts.join(';') + '|' + (note ?? '');
}
export function levelFor(points: number, s: S) {
  const lv = [...s.loyalty.levels].sort((a, b) => a.minPoints - b.minPoints);
  let cur = lv[0], next: typeof cur | null = null;
  for (let i = 0; i < lv.length; i++) if (points >= lv[i].minPoints) { cur = lv[i]; next = lv[i + 1] ?? null; }
  return { cur, next };
}
