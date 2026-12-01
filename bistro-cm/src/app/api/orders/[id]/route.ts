import { NextResponse } from 'next/server';
import { getOrder } from '@/lib/server/db';
import { setStatus, toPublic } from '@/lib/server/orders';
import { bad } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params; const o = getOrder(id);
  if (!o || o.token !== new URL(req.url).searchParams.get('t')) return bad('Comanda nu a fost găsită.', 404);
  return NextResponse.json(toPublic(o), { headers: { 'Cache-Control': 'no-store' } });
}
/** clientul poate anula doar cât timp comanda nu a fost confirmată */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params; const o = getOrder(id);
  if (!o || o.token !== new URL(req.url).searchParams.get('t')) return bad('Comanda nu a fost găsită.', 404);
  if (o.status !== 'received') return bad('Comanda a fost deja confirmată. Sună la restaurant pentru modificări.', 409);
  setStatus(o, 'cancelled');
  return NextResponse.json(toPublic(o));
}
