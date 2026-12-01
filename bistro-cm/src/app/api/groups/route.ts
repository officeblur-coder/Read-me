import { NextResponse } from 'next/server';
import { addGroup, uid } from '@/lib/server/db';
import { bad } from '@/lib/server/auth';
export async function POST(req: Request) {
  const { name, lines } = await req.json().catch(() => ({}));
  const n = String(name ?? '').trim().slice(0, 30); if (n.length < 2) return bad('Scrie un nume.');
  const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  const memberId = uid(8); const now = new Date().toISOString();
  const grp = addGroup({ code, hostId: memberId, createdAt: now, status: 'open', members: [{ id: memberId, name: n, lines: Array.isArray(lines) ? lines.slice(0, 40) : [], updatedAt: now }] });
  return NextResponse.json({ memberId, group: { ...grp, hostId: undefined, isHost: true } });
}
