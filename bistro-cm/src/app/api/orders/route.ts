import { NextResponse } from 'next/server';
import { createOrder, toPublic } from '@/lib/server/orders';
import { bad } from '@/lib/server/auth';

const hits = new Map<string, number[]>();
export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  const now = Date.now(); const h = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (h.length >= 8) return bad('Prea multe încercări. Reîncearcă într-un minut.', 429);
  hits.set(ip, [...h, now]);
  let body; try { body = await req.json(); } catch { return bad('Cerere invalidă.'); }
  const res = createOrder(body);
  if ('error' in res) return bad(res.error, 422);
  return NextResponse.json({ id: res.order.id, token: res.order.token, number: res.order.number, customerToken: res.customerToken, order: toPublic(res.order) });
}
