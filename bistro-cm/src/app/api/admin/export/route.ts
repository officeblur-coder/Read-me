import { NextResponse } from 'next/server';
import { getSettings, listCustomers, listOrders } from '@/lib/server/db';
import { requireRole } from '@/lib/server/auth';
import { CAT_BY_ID, PRODUCTS, resolve } from '@/lib/menu';
export const dynamic = 'force-dynamic';
const esc = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows: unknown[][]) => '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
/** ?type=orders|customers|products → CSV (UTF-8 cu BOM, se deschide direct în Excel) */
export async function GET(req: Request) {
  const s = await requireRole('manager'); if (s instanceof NextResponse) return s;
  const type = new URL(req.url).searchParams.get('type') ?? 'orders';
  let rows: unknown[][];
  if (type === 'customers') rows = [['Nume', 'Telefon', 'Email', 'Comenzi', 'Total cheltuit', 'Puncte', 'Ultima comandă', 'Acord marketing'], ...listCustomers().map((c) => [c.name, c.phone, c.email, c.orders, c.spent.toFixed(2), c.points, c.lastOrderAt, c.marketingConsent ? 'da' : 'nu'])];
  else if (type === 'products') { const st = getSettings(); rows = [['ID', 'Categorie', 'Denumire', 'Preț', 'Gramaj', 'Disponibil', 'Descriere'], ...PRODUCTS.map((p) => { const r = resolve(p, st); return [p.id, CAT_BY_ID[p.cat]?.title, r.name, r.price, p.weight, r.available ? 'da' : 'nu', r.desc]; })]; }
  else rows = [['Număr', 'Data', 'Stare', 'Tip', 'Client', 'Telefon', 'Adresă', 'Plată', 'Subtotal', 'Ambalaj', 'Reduceri', 'Livrare', 'Total', 'Produse'], ...listOrders().map((o) => [o.number, o.createdAt, o.status, o.mode === 'delivery' ? 'livrare' : 'ridicare', o.customer.name, o.customer.phone, o.address ? `${o.address.street}, ${o.address.zoneName}` : '', o.payment.method, o.totals.subtotal.toFixed(2), o.totals.packaging.toFixed(2), (o.totals.promo + o.totals.reward).toFixed(2), o.totals.delivery?.toFixed(2) ?? '', o.totals.total.toFixed(2), o.lines.map((l) => `${l.qty}x ${l.name}`).join(' | ')])];
  return new NextResponse(csv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="bistro-cm-${type}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
