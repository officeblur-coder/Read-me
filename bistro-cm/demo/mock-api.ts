// API simulat în browser pentru demo. Folosește aceeași logică de prețuri ca serverul real,
// dar comenzile rămân în această pagină și stările avansează singure, pe un cronometru.
import { DEFAULT_SETTINGS } from '../src/lib/defaults';
import { BY_ID, resolve } from '../src/lib/menu';
import { computeTotals, missingGroup, toOrderLine } from '../src/lib/pricing';
import type { CartLine, Order, OrderStatus, PublicSettings } from '../src/lib/types';

const { staff: _s, promos: _p, ...rest } = DEFAULT_SETTINGS;
const settings: PublicSettings = { ...rest, hasPromos: false, payments: { stripe: false, netopia: false } };
const orders = new Map<string, Order>();
type G = { code: string; hostId: string; status: 'open' | 'ordered'; orderId?: string; members: { id: string; name: string; lines: CartLine[] }[] };
const groups = new Map<string, G>();
let seq = 1000; let points = 0;
const uid = () => Math.random().toString(36).slice(2, 11);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const bad = (error: string, status = 422) => json({ error }, status);

// secunde de la plasare până la fiecare stare (doar în demo)
const TIMELINE: [number, OrderStatus][] = [[6, 'confirmed'], [14, 'preparing'], [26, 'ready'], [34, 'delivering'], [46, 'done']];
function advance(o: Order) {
  if (['cancelled', 'rejected', 'done'].includes(o.status)) return;
  const el = (Date.now() - +new Date(o.createdAt)) / 1000;
  for (const [t, st] of TIMELINE) {
    if (el < t || o.events.some((e) => e.status === st)) continue;
    if (st === 'delivering' && o.mode === 'pickup') continue;
    o.status = st; o.events.push({ status: st, at: new Date(+new Date(o.createdAt) + t * 1000).toISOString() });
    if (st === 'confirmed') o.etaMinutes = 30;
    if (st === 'done') { o.pointsEarned = Math.floor(o.totals.subtotal * settings.loyalty.pointsPerLeu); points += o.pointsEarned; }
  }
}
const gview = (g: G, m?: string | null) => ({ code: g.code, status: g.status, orderId: g.orderId, isHost: g.hostId === m, hostName: g.members.find((x) => x.id === g.hostId)?.name, members: g.members.map((x) => ({ name: x.name, lines: x.lines, me: x.id === m, host: x.id === g.hostId })) });

async function handle(path: string, q: URLSearchParams, method: string, body: any): Promise<Response> {
  if (path === '/api/config') return json(settings);
  if (path === '/api/me') return points || orders.size ? json({ name: '', points, lifetimePoints: points, orders: orders.size }) : bad('Necunoscut', 404);
  if (path === '/api/promo') return bad('Codul nu este valid sau a expirat.', 404);
  if (path === '/api/cart') return json({ ok: true, stored: false });
  if (path === '/api/pay/stripe') return bad('Plata online nu este configurată.', 501);
  if (path === '/api/groups' && method === 'POST') {
    const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''); const id = uid();
    const g: G = { code, hostId: id, status: 'open', members: [{ id, name: String(body.name), lines: body.lines ?? [] }] }; groups.set(code, g);
    return json({ memberId: id, group: gview(g, id) });
  }
  let m = path.match(/^\/api\/groups\/(\w+)$/);
  if (m) {
    const g = groups.get(m[1].toUpperCase()); if (!g) return bad('Comanda de grup nu există sau a expirat.', 404);
    if (method === 'GET') return json(gview(g, q.get('m')));
    let me = g.members.find((x) => x.id === body.memberId);
    if (!me) { me = { id: uid(), name: String(body.name), lines: [] }; g.members.push(me); }
    me.lines = body.lines ?? []; return json({ memberId: me.id, group: gview(g, me.id) });
  }
  if (path === '/api/orders' && method === 'POST') {
    const grp = body.groupCode ? groups.get(body.groupCode) : undefined;
    const pairs: { line: CartLine; by?: string }[] = grp ? grp.members.flatMap((x) => x.lines.map((line) => ({ line, by: x.name }))) : (body.lines ?? []).map((line: CartLine) => ({ line }));
    if (!pairs.length) return bad('Coșul este gol.');
    const now = new Date(); const lines = [];
    for (const { line, by } of pairs) {
      const p = BY_ID[line.productId]; if (!p || !resolve(p, settings).available) return bad('Un produs din coș nu mai este disponibil.');
      const miss = missingGroup(line.productId, line.sel ?? {}); if (miss) return bad(`Alege opțiunile pentru „${p.name}” (${miss}).`);
      const ol = toOrderLine(line, settings, now, by); if (ol) lines.push(ol);
    }
    const zone = body.mode === 'delivery' ? settings.zones.find((z) => z.id === body.address?.zoneId && z.active) : null;
    if (body.mode === 'delivery' && !zone) return bad('Adresa este în afara zonei de livrare.');
    if (body.when?.type === 'scheduled' && +new Date(body.when.at) < Date.now() + 20 * 60_000) return bad('Alege o oră de programare validă (cel puțin 20 de minute de acum).');
    const totals = computeTotals({ lines: pairs.map((x) => x.line), settings, mode: body.mode, zone, now });
    const iso = now.toISOString(); const id = uid();
    const o: Order = { id, number: ++seq, token: uid() + uid(), createdAt: iso, updatedAt: iso, status: 'received', events: [{ status: 'received', at: iso }], mode: body.mode,
      customer: { name: body.customer.name, phone: body.customer.phone }, address: zone ? { zoneId: zone.id, zoneName: zone.name, street: body.address.street, details: body.address.details || undefined } : undefined,
      when: body.when, payment: { method: body.payment, status: 'unpaid' }, lines, totals, kitchenNote: body.kitchenNote || undefined, groupCode: grp?.code, etaMinutes: null };
    orders.set(id, o); if (grp) { grp.status = 'ordered'; grp.orderId = id; }
    return json({ id, token: o.token, number: o.number, customerToken: 'demo', order: o });
  }
  m = path.match(/^\/api\/orders\/(\w+)$/);
  if (m) {
    const o = orders.get(m[1]); if (!o || o.token !== q.get('t')) return bad('Comanda nu a fost găsită.', 404);
    advance(o);
    if (method === 'DELETE') { if (o.status !== 'received') return bad('Comanda a fost deja confirmată.', 409); o.status = 'cancelled'; o.events.push({ status: 'cancelled', at: new Date().toISOString() }); }
    return json(o);
  }
  return bad('Indisponibil în demo.', 404);
}

export function installMockApi() {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith('/api/')) return real(input, init);
    const [path, qs] = url.split('?'); let body: any = {};
    try { if (init?.body) body = JSON.parse(String(init.body)); } catch { /* corp gol */ }
    await new Promise((r) => setTimeout(r, 180));
    return handle(path, new URLSearchParams(qs ?? ''), (init?.method ?? 'GET').toUpperCase(), body);
  };
  return settings;
}
