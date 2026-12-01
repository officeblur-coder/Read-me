import { NextResponse } from 'next/server';
import { getOrder } from '@/lib/server/db';
import { setStatus } from '@/lib/server/orders';
import { bad, requireRole } from '@/lib/server/auth';
import type { OrderStatus } from '@/lib/types';
const ALL: OrderStatus[] = ['received', 'confirmed', 'preparing', 'ready', 'delivering', 'done', 'rejected', 'cancelled'];
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireRole('kitchen'); if (s instanceof NextResponse) return s;
  const o = getOrder((await params).id); if (!o) return bad('Comanda nu există.', 404);
  const b = await req.json().catch(() => ({}));
  const status: OrderStatus = ALL.includes(b.status) ? b.status : o.status;
  if (s.role === 'kitchen' && !['preparing', 'ready'].includes(status) && status !== o.status) return bad('Bucătăria poate marca doar „în preparare” și „pregătită”.', 403);
  const eta = b.etaMinutes === undefined ? undefined : b.etaMinutes === null ? null : Math.max(1, Math.min(600, Math.round(Number(b.etaMinutes))));
  if (eta !== undefined && eta !== null && isNaN(eta)) return bad('Timp invalid.');
  const err = setStatus(o, status, { etaMinutes: eta, rejectReason: b.rejectReason });
  if (err) return bad(err, 409);
  const { token: _t, ...pub } = o;
  return NextResponse.json(pub);
}
