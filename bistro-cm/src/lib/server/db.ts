import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_SETTINGS } from '../defaults';
import type { Customer, Group, Order, PublicSettings, Settings } from '../types';

/** Strat de persistență. Implementarea curentă: fișier JSON pe disc (un singur proces Node).
 *  Toate accesările trec prin funcțiile de mai jos, deci înlocuirea cu Supabase/PostgreSQL
 *  (vezi supabase/schema.sql) nu atinge restul aplicației. */
type DB = { settings: Settings; orders: Order[]; customers: Customer[]; groups: Group[]; seq: number; secret: string; carts: AbandonedCart[] };
export type AbandonedCart = { id: string; phone?: string; email?: string; items: { name: string; qty: number }[]; total: number; updatedAt: string; consent: boolean };

const DIR = process.env.DATA_DIR ?? path.join(process.cwd(), '.data');
const FILE = path.join(DIR, 'db.json');
const g = globalThis as unknown as { __cmdb?: DB; __cmTimer?: NodeJS.Timeout };

function load(): DB {
  if (g.__cmdb) return g.__cmdb;
  let db: DB;
  try {
    db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    db.settings = { ...DEFAULT_SETTINGS, ...db.settings, ordering: { ...DEFAULT_SETTINGS.ordering, ...db.settings.ordering }, loyalty: { ...DEFAULT_SETTINGS.loyalty, ...db.settings.loyalty } };
    db.carts ??= [];
  } catch {
    db = { settings: structuredClone(DEFAULT_SETTINGS), orders: [], customers: [], groups: [], seq: 1000, secret: crypto.randomBytes(32).toString('hex'), carts: [] };
  }
  g.__cmdb = db;
  return db;
}
function persist() {
  clearTimeout(g.__cmTimer);
  g.__cmTimer = setTimeout(() => {
    try { fs.mkdirSync(DIR, { recursive: true }); const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(g.__cmdb)); fs.renameSync(tmp, FILE); }
    catch (e) { console.error('[db] nu am putut salva', e); }
  }, 50);
}

export const uid = (n = 12) => crypto.randomBytes(n).toString('base64url');
export const secret = () => process.env.SESSION_SECRET ?? load().secret;

export const getSettings = () => load().settings;
export function saveSettings(patch: Partial<Settings>) { const db = load(); db.settings = { ...db.settings, ...patch }; persist(); return db.settings; }
export function publicSettings(): PublicSettings {
  const { staff: _s, promos, ...rest } = getSettings();
  return { ...rest, hasPromos: promos.some((p) => p.active), payments: { stripe: !!process.env.STRIPE_SECRET_KEY, netopia: false } };
}

export const listOrders = () => load().orders;
export const getOrder = (id: string) => load().orders.find((o) => o.id === id);
export function addOrder(o: Omit<Order, 'number'>): Order { const db = load(); const order = { ...o, number: ++db.seq }; db.orders.push(order); persist(); return order; }
export function touchOrder(o: Order) { o.updatedAt = new Date().toISOString(); persist(); }

export const listCustomers = () => load().customers;
export const customerByToken = (t: string) => load().customers.find((c) => c.token === t);
export const customerByPhone = (p: string) => load().customers.find((c) => c.phone === p);
export function addCustomer(c: Customer) { load().customers.push(c); persist(); return c; }

export const getGroup = (code: string) => load().groups.find((x) => x.code === code.toUpperCase());
export function addGroup(grp: Group) { const db = load(); db.groups = db.groups.filter((x) => Date.now() - +new Date(x.createdAt) < 864e5).concat(grp); persist(); return grp; }

export const listCarts = () => load().carts;
export function upsertCart(c: AbandonedCart) { const db = load(); db.carts = db.carts.filter((x) => x.id !== c.id && Date.now() - +new Date(x.updatedAt) < 14 * 864e5).concat(c); persist(); }
export function dropCart(id: string) { const db = load(); db.carts = db.carts.filter((x) => x.id !== id); persist(); }
export const save = persist;
