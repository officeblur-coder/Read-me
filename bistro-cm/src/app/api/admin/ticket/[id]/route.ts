import { NextResponse } from 'next/server';
import { getOrder, getSettings } from '@/lib/server/db';
import { bad, requireRole } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';
/** Bon de bucătărie în text simplu, 32 de coloane (lățimea imprimantelor termice de 58 mm).
 *  Punct de integrare: un agent local / serviciu de printare (ESC/POS) poate prelua acest text ca atare. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireRole('kitchen'); if (s instanceof NextResponse) return s;
  const o = getOrder((await params).id); if (!o) return bad('Comanda nu există.', 404);
  const W = 32, line = '-'.repeat(W);
  const row = (a: string, b: string) => a.slice(0, W - b.length - 1).padEnd(W - b.length) + b;
  const out = [getSettings().restaurant.name.toUpperCase(), line, row(`COMANDA #${o.number}`, o.mode === 'delivery' ? 'LIVRARE' : 'RIDICARE'), new Date(o.createdAt).toLocaleString('ro-RO'), o.when.type === 'scheduled' ? `PROGRAMAT: ${new Date(o.when.at).toLocaleString('ro-RO')}` : 'CAT MAI REPEDE', line];
  for (const l of o.lines) { out.push(row(`${l.qty} x ${l.name}`, (l.unit * l.qty).toFixed(2))); for (const op of l.options) out.push(`   + ${op.qty > 1 ? op.qty + 'x ' : ''}${op.name}`.slice(0, W)); if (l.note) out.push(`   ! ${l.note}`.slice(0, W * 2)); if (l.by) out.push(`   (${l.by})`); }
  out.push(line); if (o.kitchenNote) out.push('OBS: ' + o.kitchenNote, line);
  out.push(row('TOTAL', o.totals.total.toFixed(2) + ' lei'), `${o.customer.name} ${o.customer.phone}`); if (o.address) out.push(`${o.address.street}`, o.address.details ?? '');
  return new NextResponse(out.filter((x) => x !== '').join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
