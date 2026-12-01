import { NextResponse } from 'next/server';
import { listCarts, listCustomers } from '@/lib/server/db';
import { requireRole } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';
export async function GET() {
  const s = await requireRole('manager'); if (s instanceof NextResponse) return s;
  return NextResponse.json({ customers: listCustomers().map(({ token: _t, ...c }) => c), abandonedCarts: listCarts() }, { headers: { 'Cache-Control': 'no-store' } });
}
