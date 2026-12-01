import raw from '@/data/menu.json';
import type { Category, OptionGroup, Product, PublicSettings, Settings } from './types';

type Raw = { source: string; extractedAt: string; categories: Category[]; products: Product[]; groups: Record<string, OptionGroup> };
const data = raw as unknown as Raw;

export const MENU_SOURCE = { url: data.source, date: data.extractedAt };
export const CATEGORIES: Category[] = data.categories;
export const GROUPS: Record<string, OptionGroup> = data.groups;
export const PRODUCTS: Product[] = data.products;
export const BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
export const CAT_BY_ID: Record<string, Category> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

/** categorii „de masă” (un preparat principal), spre deosebire de adaosuri */
export const MAIN_CATS = new Set([
  'noutati', 'salate-fresh', 'ciorbe', 'schnitzel-urias', 'specialitatile-bucatarului', 'street-food', 'preparate-din-pui',
  'preparate-din-porc', 'peste', 'paste', 'crispy-box', 'pizza-o-32-cm', 'palanet',
]);
export const SIDE_CATS = new Set(['garnituri', 'sosuri', 'salate-si-muraturi']);
export const DRINK_CATS = new Set(['bauturi', 'bere']);
export const ALCOHOL_CATS = new Set(['bere']);

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const lei = (n: number) => `${n.toFixed(2).replace('.', ',').replace(/,00$/, '')} lei`;

type S = Pick<Settings, 'overrides' | 'offers' | 'hiddenCategories'> | PublicSettings | null | undefined;

/** produsul cu modificările din administrare aplicate */
export function resolve(p: Product, s: S): Product & { available: boolean; allergens?: string } {
  const o = s?.overrides?.[p.id];
  return {
    ...p,
    name: o?.name ?? p.name, desc: o?.desc ?? p.desc, price: o?.price ?? p.price,
    img: o?.img === undefined ? p.img : o.img,
    available: o?.available !== false && !s?.hiddenCategories?.includes(p.cat),
    allergens: o?.allergens,
  };
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export const dayKey = (d: Date) => DAYS[d.getDay()];
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** oferta programată activă pentru produs (procent), dacă există */
export function activeOffer(p: Product, s: S, now = new Date()) {
  const t = hhmm(now); const day = dayKey(now);
  return s?.offers?.find((o) => o.active && o.days.includes(day) && t >= o.from && t <= o.to && (o.productIds.includes(p.id) || o.catIds.includes(p.cat))) ?? null;
}
export function priceOf(p: Product, s: S, now = new Date()) {
  const r = resolve(p, s); const off = activeOffer(p, s, now);
  const price = off ? Math.round(r.price * (100 - off.percent)) / 100 : r.price;
  return { price, base: r.price, offer: off };
}

/** stare program: null dacă programul nu e configurat */
export function openState(s: Pick<Settings, 'hours'> | null | undefined, now = new Date()): { open: boolean; label: string } | null {
  if (!s) return null;
  const today = s.hours[dayKey(now)];
  if (today == null) return null;
  const t = hhmm(now);
  const slot = today.find((x) => t >= x.open && t < x.close);
  if (slot) return { open: true, label: `Deschis până la ${slot.close}` };
  const next = today.find((x) => t < x.open);
  return { open: false, label: next ? `Deschidem la ${next.open}` : 'Închis acum' };
}
