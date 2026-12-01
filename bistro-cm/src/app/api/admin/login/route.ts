import { NextResponse } from 'next/server';
import { adminPin, bad, checkPin, clearSession, getSession, setSession, throttled, usingDevPin } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (throttled(ip)) return bad('Prea multe încercări. Așteaptă un minut.', 429);
  const { pin } = await req.json().catch(() => ({}));
  const s = checkPin(String(pin ?? ''));
  if (!s) return bad(adminPin() ? 'PIN greșit.' : 'PIN greșit. (Administratorul se activează setând variabila ADMIN_PIN.)', 401);
  await setSession(s);
  return NextResponse.json({ name: s.name, role: s.role, devPin: usingDevPin() });
}
export async function GET() { const s = await getSession(); return s ? NextResponse.json({ name: s.name, role: s.role, devPin: usingDevPin() }) : bad('Neautentificat', 401); }
export async function DELETE() { await clearSession(); return NextResponse.json({ ok: true }); }
