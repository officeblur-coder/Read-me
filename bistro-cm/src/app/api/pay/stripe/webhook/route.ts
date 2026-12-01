import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getOrder } from '@/lib/server/db';
import { touchOrder } from '@/lib/server/db';

/** Webhook Stripe: marchează comanda ca plătită. Necesită STRIPE_WEBHOOK_SECRET. */
export async function POST(req: Request) {
  const wh = process.env.STRIPE_WEBHOOK_SECRET; if (!wh) return NextResponse.json({ error: 'neconfigurat' }, { status: 501 });
  const raw = await req.text();
  const sig = Object.fromEntries((req.headers.get('stripe-signature') ?? '').split(',').map((p) => p.split('=') as [string, string]));
  const expected = crypto.createHmac('sha256', wh).update(`${sig.t}.${raw}`).digest('hex');
  if (!sig.v1 || sig.v1.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig.v1), Buffer.from(expected)) || Math.abs(Date.now() / 1000 - Number(sig.t)) > 300) return NextResponse.json({ error: 'semnătură invalidă' }, { status: 400 });
  const ev = JSON.parse(raw);
  if (ev.type === 'checkout.session.completed' && ev.data?.object?.payment_status === 'paid') {
    const o = getOrder(ev.data.object.metadata?.order_id);
    if (o) { o.payment.status = 'paid'; touchOrder(o); }
  }
  return NextResponse.json({ received: true });
}
