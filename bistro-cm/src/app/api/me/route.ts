import { NextResponse } from 'next/server';
import { customerByToken } from '@/lib/server/db';
import { bad } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';
export function GET(req: Request) {
  const c = customerByToken(new URL(req.url).searchParams.get('token') ?? '');
  if (!c) return bad('Necunoscut', 404);
  return NextResponse.json({ name: c.name, points: c.points, lifetimePoints: c.lifetimePoints, orders: c.orders });
}
