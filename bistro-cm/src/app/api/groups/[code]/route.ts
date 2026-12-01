import { NextResponse } from 'next/server';
import { getGroup, save, uid } from '@/lib/server/db';
import { bad } from '@/lib/server/auth';
import { BY_ID } from '@/lib/menu';
import type { CartLine, Group } from '@/lib/types';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ code: string }> };
const view = (g: Group, memberId?: string | null) => ({ code: g.code, status: g.status, orderId: g.orderId, createdAt: g.createdAt, isHost: g.hostId === memberId, hostName: g.members.find((m) => m.id === g.hostId)?.name, members: g.members.map((m) => ({ id: m.id === memberId ? m.id : undefined, name: m.name, lines: m.lines, me: m.id === memberId, host: m.id === g.hostId })) });

export async function GET(req: Request, { params }: Ctx) {
  const g = getGroup((await params).code); if (!g) return bad('Comanda de grup nu există sau a expirat.', 404);
  return NextResponse.json(view(g, new URL(req.url).searchParams.get('m')), { headers: { 'Cache-Control': 'no-store' } });
}
/** intră în grup / actualizează-ți produsele */
export async function POST(req: Request, { params }: Ctx) {
  const g = getGroup((await params).code); if (!g) return bad('Comanda de grup nu există sau a expirat.', 404);
  if (g.status !== 'open') return bad('Comanda de grup a fost deja trimisă.', 409);
  const body = await req.json().catch(() => ({}));
  const lines: CartLine[] = (Array.isArray(body.lines) ? body.lines : []).filter((l: CartLine) => BY_ID[l?.productId] && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 30).slice(0, 40);
  let m = g.members.find((x) => x.id === body.memberId);
  if (!m) {
    const name = String(body.name ?? '').trim().slice(0, 30); if (name.length < 2) return bad('Scrie un nume.');
    if (g.members.length >= 30) return bad('Grupul este complet.');
    m = { id: uid(8), name, lines: [], updatedAt: '' }; g.members.push(m);
  }
  m.lines = lines; m.updatedAt = new Date().toISOString(); save();
  return NextResponse.json({ memberId: m.id, group: view(g, m.id) });
}
