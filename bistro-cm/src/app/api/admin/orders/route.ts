import { NextResponse } from 'next/server';
import { listOrders } from '@/lib/server/db';
import { requireRole } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';
/** ?since=ISO → doar comenzile modificate după acel moment (polling incremental); ?all=1 → tot istoricul */
export async function GET(req: Request) {
  const s = await requireRole('kitchen'); if (s instanceof NextResponse) return s;
  const q = new URL(req.url).searchParams; const since = q.get('since');
  let orders = listOrders();
  if (since) orders = orders.filter((o) => o.updatedAt > since);
  else if (!q.get('all')) { const cut = Date.now() - 36 * 3600_000; orders = orders.filter((o) => +new Date(o.createdAt) > cut || !['done', 'rejected', 'cancelled'].includes(o.status)); }
  return NextResponse.json({ orders: orders.map(({ token: _t, ...o }) => o), serverTime: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
}
