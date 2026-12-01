import { NextResponse } from 'next/server';
import { getSettings } from '@/lib/server/db';
import { bad } from '@/lib/server/auth';
export async function POST(req: Request) {
  const { code } = await req.json().catch(() => ({}));
  const p = getSettings().promos.find((x) => x.active && x.code.toLowerCase() === String(code ?? '').trim().toLowerCase() && (!x.expires || new Date(x.expires) > new Date()));
  if (!p) return bad('Codul nu este valid sau a expirat.', 404);
  return NextResponse.json(p);
}
