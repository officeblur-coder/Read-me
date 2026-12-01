import { NextResponse } from 'next/server';
import { listOrders } from '@/lib/server/db';
import { requireRole } from '@/lib/server/auth';
export const dynamic = 'force-dynamic';
/** statistici calculate exclusiv din comenzile reale înregistrate */
export async function GET(req: Request) {
  const s = await requireRole('manager'); if (s instanceof NextResponse) return s;
  const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 30));
  const cut = Date.now() - days * 864e5;
  const all = listOrders().filter((o) => +new Date(o.createdAt) >= cut);
  const ok = all.filter((o) => !['rejected', 'cancelled'].includes(o.status));
  const revenue = ok.reduce((a, o) => a + o.totals.total, 0);
  const byDay: Record<string, { orders: number; revenue: number }> = {};
  for (let i = days - 1; i >= 0; i--) byDay[new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)] = { orders: 0, revenue: 0 };
  const prod: Record<string, { name: string; qty: number; revenue: number }> = {};
  const byHour = Array.from({ length: 24 }, () => 0);
  for (const o of ok) {
    const d = o.createdAt.slice(0, 10); if (byDay[d]) { byDay[d].orders++; byDay[d].revenue += o.totals.total; }
    byHour[new Date(o.createdAt).getHours()]++;
    for (const l of o.lines) { const p = (prod[l.productId] ??= { name: l.name, qty: 0, revenue: 0 }); p.qty += l.qty; p.revenue += l.unit * l.qty; }
  }
  return NextResponse.json({
    days, orders: ok.length, revenue: Math.round(revenue * 100) / 100, average: ok.length ? Math.round((revenue / ok.length) * 100) / 100 : 0,
    rejected: all.filter((o) => o.status === 'rejected').length, cancelled: all.filter((o) => o.status === 'cancelled').length,
    delivery: ok.filter((o) => o.mode === 'delivery').length, pickup: ok.filter((o) => o.mode === 'pickup').length,
    byDay: Object.entries(byDay).map(([date, v]) => ({ date, orders: v.orders, revenue: Math.round(v.revenue * 100) / 100 })),
    byHour, top: Object.entries(prod).map(([id, v]) => ({ id, ...v, revenue: Math.round(v.revenue * 100) / 100 })).sort((a, b) => b.qty - a.qty).slice(0, 15),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
