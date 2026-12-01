import { NextResponse } from 'next/server';
import { getOrder } from '@/lib/server/db';
import { bad } from '@/lib/server/auth';

/** Creează o sesiune Stripe Checkout pentru o comandă existentă.
 *  Activă doar dacă STRIPE_SECRET_KEY este setată; altfel plata online nu este oferită clientului. */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return bad('Plata online nu este configurată.', 501);
  const { id, token } = await req.json().catch(() => ({}));
  const o = getOrder(id); if (!o || o.token !== token) return bad('Comanda nu a fost găsită.', 404);
  if (o.payment.method !== 'stripe' || o.payment.status === 'paid') return bad('Comanda nu necesită plată online.', 409);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const form = new URLSearchParams({
    mode: 'payment', 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'ron',
    'line_items[0][price_data][unit_amount]': String(Math.round(o.totals.total * 100)),
    'line_items[0][price_data][product_data][name]': `Comanda #${o.number} — Bistro CM Pandurilor`,
    success_url: `${origin}/comanda/${o.id}?t=${o.token}&plata=ok`, cancel_url: `${origin}/comanda/${o.id}?t=${o.token}&plata=anulata`,
    client_reference_id: o.id, 'metadata[order_id]': o.id,
  });
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
  const j = await r.json();
  if (!r.ok) return bad(j?.error?.message ?? 'Eroare la procesatorul de plăți.', 502);
  return NextResponse.json({ url: j.url });
}
