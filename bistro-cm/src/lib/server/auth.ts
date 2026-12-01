import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSettings, secret } from './db';
import type { Role } from '../types';

export type Session = { name: string; role: Role; exp: number };
const COOKIE = 'cm_admin';
const sign = (b: string) => crypto.createHmac('sha256', secret()).update(b).digest('base64url');
const eq = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** PIN-ul de administrator vine din variabila ADMIN_PIN. În dezvoltare (fără variabilă) este 2027;
 *  în producție, fără ADMIN_PIN, autentificarea de administrator este dezactivată. */
export function adminPin(): string | null {
  if (process.env.ADMIN_PIN) return process.env.ADMIN_PIN;
  return process.env.NODE_ENV === 'production' && !process.env.ALLOW_DEV_PIN ? null : '2027';
}
export const usingDevPin = () => !process.env.ADMIN_PIN;

const attempts = new Map<string, { n: number; t: number }>();
export function throttled(ip: string) {
  const a = attempts.get(ip); const now = Date.now();
  if (!a || now - a.t > 60_000) { attempts.set(ip, { n: 1, t: now }); return false; }
  a.n++; return a.n > 6;
}
export function checkPin(pin: string): Session | null {
  const exp = Date.now() + 12 * 3600_000;
  const ap = adminPin();
  if (ap && eq(pin, ap)) return { name: 'Administrator', role: 'admin', exp };
  const st = getSettings().staff.find((s) => s.pin && eq(pin, s.pin));
  return st ? { name: st.name, role: st.role, exp } : null;
}
export async function setSession(s: Session) {
  const body = Buffer.from(JSON.stringify(s)).toString('base64url');
  (await cookies()).set(COOKIE, `${body}.${sign(body)}`, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 12 * 3600 });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }
export async function getSession(): Promise<Session | null> {
  const raw = (await cookies()).get(COOKIE)?.value; if (!raw) return null;
  const [body, sig] = raw.split('.'); if (!body || !sig || !eq(sig, sign(body))) return null;
  try { const s = JSON.parse(Buffer.from(body, 'base64url').toString()) as Session; return s.exp > Date.now() ? s : null; } catch { return null; }
}
const RANK: Record<Role, number> = { kitchen: 1, manager: 2, admin: 3 };
/** întoarce sesiunea sau un răspuns 401/403 */
export async function requireRole(min: Role): Promise<Session | NextResponse> {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Neautentificat' }, { status: 401 });
  if (RANK[s.role] < RANK[min]) return NextResponse.json({ error: 'Permisiuni insuficiente' }, { status: 403 });
  return s;
}
export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
