import { NextResponse } from 'next/server';
import { getSettings, saveSettings } from '@/lib/server/db';
import { adminPin, bad, requireRole } from '@/lib/server/auth';
import type { Settings } from '@/lib/types';
export const dynamic = 'force-dynamic';
const MANAGER_KEYS: (keyof Settings)[] = ['overrides', 'hiddenCategories', 'promos', 'offers', 'bundles', 'ordering', 'hours'];
const ADMIN_KEYS: (keyof Settings)[] = [...MANAGER_KEYS, 'restaurant', 'zones', 'loyalty', 'staff'];

export async function GET() {
  const s = await requireRole('manager'); if (s instanceof NextResponse) return s;
  const st = getSettings();
  return NextResponse.json(s.role === 'admin' ? st : { ...st, staff: [] }, { headers: { 'Cache-Control': 'no-store' } });
}
/** PUT cu un obiect parțial: fiecare cheie de nivel 1 trimisă înlocuiește valoarea existentă */
export async function PUT(req: Request) {
  const s = await requireRole('manager'); if (s instanceof NextResponse) return s;
  const body = await req.json().catch(() => null); if (!body || typeof body !== 'object') return bad('Cerere invalidă.');
  const allowed = s.role === 'admin' ? ADMIN_KEYS : MANAGER_KEYS;
  const patch: Partial<Settings> = {};
  for (const k of Object.keys(body) as (keyof Settings)[]) {
    if (!allowed.includes(k)) return bad(`Nu ai permisiunea să modifici „${k}”.`, 403);
    (patch as Record<string, unknown>)[k] = body[k];
  }
  if (patch.staff && patch.staff.some((x) => !/^\d{4,8}$/.test(x.pin))) return bad('PIN-urile trebuie să aibă 4–8 cifre.');
  if (patch.staff && (new Set(patch.staff.map((x) => x.pin)).size !== patch.staff.length || patch.staff.some((x) => x.pin === adminPin()))) return bad('Fiecare membru al echipei are nevoie de un PIN unic, diferit de cel de administrator.');
  if (patch.zones && patch.zones.some((z) => z.fee != null && (isNaN(z.fee) || z.fee < 0))) return bad('Taxă de livrare invalidă.');
  if (patch.overrides) for (const o of Object.values(patch.overrides)) if (o.price != null && (!(o.price > 0) || o.price > 10000)) return bad('Preț invalid.');
  const st = saveSettings(patch);
  return NextResponse.json(s.role === 'admin' ? st : { ...st, staff: [] });
}
