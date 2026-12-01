import 'server-only';
import { ALCOHOL_CATS, BY_ID, resolve } from '../menu';
import { computeTotals, missingGroup, toOrderLine } from '../pricing';
import type { CartLine, Order, OrderLine, OrderStatus, PublicOrder, Settings } from '../types';
import { addCustomer, addOrder, customerByPhone, customerByToken, dropCart, getGroup, getSettings, listCustomers, save, touchOrder, uid } from './db';

export type OrderInput = {
  lines?: CartLine[]; mode: 'delivery' | 'pickup';
  customer: { name: string; phone: string; email?: string };
  address?: { zoneId: string; street: string; details?: string };
  when: { type: 'asap' } | { type: 'scheduled'; at: string };
  payment: 'cash' | 'card_on_delivery' | 'stripe';
  kitchenNote?: string; promoCode?: string; rewardId?: string; customerToken?: string;
  groupCode?: string; memberId?: string; marketingConsent?: boolean; cartId?: string; adult?: boolean;
};
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const normPhone = (p: string) => p.replace(/[^\d+]/g, '').replace(/^\+?40/, '0').replace(/^(?=7)/, '0');

export function createOrder(input: OrderInput): { order: Order; customerToken: string } | { error: string } {
  const s: Settings = getSettings();
  if (!s.ordering.enabled) return { error: s.ordering.pauseMessage || 'Momentan nu preluăm comenzi online.' };
  const now = new Date();
  let pairs: { line: CartLine; by?: string }[] = [];
  const grp = input.groupCode ? getGroup(input.groupCode) : undefined;
  if (input.groupCode) {
    if (!grp || grp.status !== 'open') return { error: 'Comanda de grup nu mai este deschisă.' };
    if (grp.hostId !== input.memberId) return { error: 'Doar inițiatorul poate trimite comanda de grup.' };
    pairs = grp.members.flatMap((m) => m.lines.map((line) => ({ line, by: m.name })));
  } else pairs = (input.lines ?? []).map((line) => ({ line }));
  if (!pairs.length) return { error: 'Coșul este gol.' };
  if (pairs.length > 80) return { error: 'Prea multe produse într-o singură comandă.' };

  const lines: OrderLine[] = [];
  for (const { line, by } of pairs) {
    const p = BY_ID[line.productId];
    if (!p) return { error: 'Un produs din coș nu mai există în meniu.' };
    if (!resolve(p, s).available) return { error: `„${p.name}” nu este disponibil momentan.` };
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > 30) return { error: 'Cantitate invalidă.' };
    const miss = missingGroup(line.productId, line.sel ?? {});
    if (miss) return { error: `Alege opțiunile pentru „${p.name}” (${miss}).` };
    if (ALCOHOL_CATS.has(p.cat) && !input.adult) return { error: 'Băuturile alcoolice se vând doar persoanelor peste 18 ani.' };
    const ol = toOrderLine({ ...line, note: clean(line.note, 200) }, s, now, by);
    if (ol) lines.push(ol);
  }
  const name = clean(input.customer?.name, 60), phone = normPhone(clean(input.customer?.phone, 20));
  if (name.length < 2) return { error: 'Spune-ne cum te cheamă.' };
  if (!/^0\d{9}$/.test(phone)) return { error: 'Numărul de telefon nu pare valid.' };
  if (input.mode !== 'delivery' && input.mode !== 'pickup') return { error: 'Alege livrare sau ridicare.' };
  if (input.mode === 'delivery' && !s.ordering.delivery) return { error: 'Livrarea nu este disponibilă momentan.' };
  if (input.mode === 'pickup' && !s.ordering.pickup) return { error: 'Ridicarea personală nu este disponibilă momentan.' };
  const zone = input.mode === 'delivery' ? s.zones.find((z) => z.id === input.address?.zoneId && z.active) : null;
  let address: Order['address'];
  if (input.mode === 'delivery') {
    if (!zone) return { error: 'Adresa este în afara zonei de livrare.' };
    const street = clean(input.address?.street, 140);
    if (street.length < 5) return { error: 'Completează adresa de livrare.' };
    address = { zoneId: zone.id, zoneName: zone.name, street, details: clean(input.address?.details, 140) || undefined };
  }
  const methods = ['cash', 'card_on_delivery', 'stripe'].filter((m) => (m === 'cash' && s.ordering.cash) || (m === 'card_on_delivery' && s.ordering.cardOnDelivery) || (m === 'stripe' && !!process.env.STRIPE_SECRET_KEY));
  if (!methods.includes(input.payment)) return { error: 'Metoda de plată aleasă nu este disponibilă.' };
  let when: Order['when'] = { type: 'asap' };
  if (input.when?.type === 'scheduled') {
    const at = new Date(input.when.at);
    if (isNaN(+at) || +at < +now + 20 * 60_000 || +at > +now + 7 * 864e5) return { error: 'Alege o oră de programare validă (cel puțin 20 de minute de acum).' };
    when = { type: 'scheduled', at: at.toISOString() };
  }
  const promo = input.promoCode ? s.promos.find((p) => p.code.toLowerCase() === input.promoCode!.trim().toLowerCase() && p.active && (!p.expires || new Date(p.expires) > now)) : null;
  if (input.promoCode && !promo) return { error: 'Codul promoțional nu este valid.' };
  let customer = (input.customerToken && customerByToken(input.customerToken)) || customerByPhone(phone);
  const reward = input.rewardId ? s.loyalty.rewards.find((r) => r.id === input.rewardId) : null;
  if (reward && (!s.loyalty.enabled || !customer || customer.token !== input.customerToken || customer.points < reward.cost)) return { error: 'Recompensa nu poate fi folosită.' };

  const cartLines = pairs.map((x) => x.line);
  const totals = computeTotals({ lines: cartLines, settings: s, mode: input.mode, zone, promo, reward, now });
  const minOrder = Math.max(s.ordering.minOrder, zone?.minOrder ?? 0);
  if (totals.subtotal < minOrder) return { error: `Comanda minimă este ${minOrder} lei.` };
  if (promo && totals.promo === 0) return { error: `Codul se aplică de la ${promo.minOrder} lei.` };

  const iso = now.toISOString();
  if (!customer) customer = addCustomer({ id: uid(8), token: uid(24), name, phone, points: 0, lifetimePoints: 0, orders: 0, spent: 0, lastOrderAt: iso, marketingConsent: false });
  customer.name = name; customer.lastOrderAt = iso; customer.orders++;
  if (input.customer.email) customer.email = clean(input.customer.email, 120);
  if (input.marketingConsent) customer.marketingConsent = true;
  if (reward) customer.points -= reward.cost;

  const order = addOrder({
    id: uid(9), token: uid(18), createdAt: iso, updatedAt: iso, status: 'received', events: [{ status: 'received', at: iso }],
    mode: input.mode, customer: { name, phone, email: customer.email }, address, when,
    payment: { method: input.payment, status: input.payment === 'stripe' ? 'pending' : 'unpaid' },
    lines, totals, kitchenNote: clean(input.kitchenNote, 400) || undefined, promoCode: promo?.code, rewardId: reward?.id,
    groupCode: grp?.code, etaMinutes: null, customerId: customer.id, marketingConsent: !!input.marketingConsent,
  });
  if (grp) { grp.status = 'ordered'; grp.orderId = order.id; }
  if (input.cartId) dropCart(input.cartId);
  save();
  return { order, customerToken: customer.token };
}

const FLOW: OrderStatus[] = ['received', 'confirmed', 'preparing', 'ready', 'delivering', 'done'];
export function setStatus(order: Order, status: OrderStatus, extra?: { etaMinutes?: number | null; rejectReason?: string }) {
  const s = getSettings();
  if (extra?.etaMinutes !== undefined) order.etaMinutes = extra.etaMinutes;
  if (status !== order.status) {
    const final = ['done', 'rejected', 'cancelled'].includes(order.status);
    if (final) return 'Comanda este deja închisă.';
    if (FLOW.includes(status) && FLOW.indexOf(status) < FLOW.indexOf(order.status)) return 'Starea nu poate merge înapoi.';
    if (status === 'delivering' && order.mode === 'pickup') return 'Comanda este cu ridicare personală.';
    order.status = status; order.events.push({ status, at: new Date().toISOString() });
    if (status === 'confirmed' && order.etaMinutes == null && s.ordering.prepMinutes != null) order.etaMinutes = s.ordering.prepMinutes;
    if (status === 'rejected') order.rejectReason = extra?.rejectReason?.slice(0, 200);
    const c = listCustomers().find((x) => x.id === order.customerId);
    if (c) {
      if (status === 'done') {
        c.spent += order.totals.total;
        if (s.loyalty.enabled) { const pts = Math.floor(order.totals.subtotal * s.loyalty.pointsPerLeu); order.pointsEarned = pts; c.points += pts; c.lifetimePoints += pts; }
        if (order.payment.method !== 'stripe') order.payment.status = 'paid';
      }
      if ((status === 'rejected' || status === 'cancelled') && order.rewardId) { const r = s.loyalty.rewards.find((x) => x.id === order.rewardId); if (r) c.points += r.cost; }
    }
  }
  touchOrder(order);
  return null;
}
export function toPublic(o: Order): PublicOrder { const { token: _t, customerId: _c, ...rest } = o; return rest; }
