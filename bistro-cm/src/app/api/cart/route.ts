import { NextResponse } from 'next/server';
import { dropCart, upsertCart } from '@/lib/server/db';
/** Coș abandonat: se salvează DOAR dacă clientul a bifat explicit acordul de a fi contactat. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!b.id || typeof b.id !== 'string') return NextResponse.json({ ok: false }, { status: 400 });
  if (!b.consent || (!b.phone && !b.email) || !Array.isArray(b.items) || !b.items.length) { dropCart(b.id); return NextResponse.json({ ok: true, stored: false }); }
  upsertCart({ id: b.id.slice(0, 40), phone: String(b.phone ?? '').slice(0, 20) || undefined, email: String(b.email ?? '').slice(0, 120) || undefined, items: b.items.slice(0, 40).map((i: { name: string; qty: number }) => ({ name: String(i.name).slice(0, 80), qty: Number(i.qty) || 1 })), total: Number(b.total) || 0, updatedAt: new Date().toISOString(), consent: true });
  return NextResponse.json({ ok: true, stored: true });
}
