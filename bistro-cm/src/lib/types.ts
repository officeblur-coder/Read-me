export type Option = { id: string; name: string; price: number };
export type OptionGroup = { id: string; name: string; min: number; max: number; options: Option[] };
export type Packaging = { name: string; price: number };
export type Product = {
  id: string; slug: string; name: string; desc: string;
  weight: string | null; grams: number | null; price: number; cat: string;
  img: string | null; tone: string | null; ratio?: number;
  groupIds: string[]; packaging: Packaging | null; best?: boolean;
};
export type Category = { id: string; title: string; productIds: string[] };

/** opțiuni alese: groupId -> optionId -> cantitate */
export type Selections = Record<string, Record<string, number>>;
export type CartLine = { key: string; productId: string; qty: number; sel: Selections; note?: string };

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Zone = { id: string; name: string; fee: number | null; minOrder: number; freeFrom: number | null; active: boolean };
export type Promo = { code: string; type: 'percent' | 'fixed'; value: number; minOrder: number; active: boolean; expires?: string | null };
export type Offer = {
  id: string; title: string; percent: number; productIds: string[]; catIds: string[];
  days: DayKey[]; from: string; to: string; active: boolean;
};
export type Bundle = { id: string; title: string; productIds: string[]; price: number; active: boolean };
export type Level = { name: string; minPoints: number; perk: string };
export type Reward = { id: string; name: string; cost: number; value: number };
export type Role = 'admin' | 'manager' | 'kitchen';
export type Staff = { id: string; name: string; role: Role; pin: string };
export type ProductOverride = { price?: number; available?: boolean; name?: string; desc?: string; img?: string | null; allergens?: string };

export type Settings = {
  restaurant: { name: string; phone: string | null; address: string | null; email: string | null; city: string };
  /** null = zi neconfigurată; [] = închis */
  hours: Record<DayKey, { open: string; close: string }[] | null>;
  ordering: {
    enabled: boolean; pauseMessage: string | null; minOrder: number; prepMinutes: number | null;
    packagingFees: boolean; pickup: boolean; delivery: boolean; cash: boolean; cardOnDelivery: boolean;
  };
  zones: Zone[];
  promos: Promo[];
  offers: Offer[];
  bundles: Bundle[];
  loyalty: { enabled: boolean; pointsPerLeu: number; levels: Level[]; rewards: Reward[] };
  overrides: Record<string, ProductOverride>;
  hiddenCategories: string[];
  staff: Staff[];
};
/** ce vede clientul (fără personal / PIN-uri) */
export type PublicSettings = Omit<Settings, 'staff' | 'promos'> & { payments: { stripe: boolean; netopia: boolean }; hasPromos: boolean };

export type OrderStatus = 'received' | 'confirmed' | 'preparing' | 'ready' | 'delivering' | 'done' | 'rejected' | 'cancelled';
export type OrderLine = {
  productId: string; name: string; qty: number; unit: number; packaging: number;
  options: { group: string; name: string; qty: number; price: number }[]; note?: string; by?: string;
};
export type Totals = {
  subtotal: number; packaging: number; offers: number; promo: number; reward: number;
  delivery: number | null; total: number;
};
export type Order = {
  id: string; number: number; token: string; createdAt: string; updatedAt: string;
  status: OrderStatus; events: { status: OrderStatus; at: string }[];
  mode: 'delivery' | 'pickup';
  customer: { name: string; phone: string; email?: string };
  address?: { zoneId: string; zoneName: string; street: string; details?: string };
  when: { type: 'asap' } | { type: 'scheduled'; at: string };
  payment: { method: 'cash' | 'card_on_delivery' | 'stripe'; status: 'unpaid' | 'pending' | 'paid' };
  lines: OrderLine[]; totals: Totals; kitchenNote?: string;
  promoCode?: string; rewardId?: string; groupCode?: string;
  /** minute estimate de restaurant, din momentul confirmării; null = necomunicat */
  etaMinutes: number | null; rejectReason?: string;
  customerId?: string; pointsEarned?: number; marketingConsent?: boolean;
};
export type PublicOrder = Omit<Order, 'token' | 'customerId'>;

export type Customer = {
  id: string; token: string; name: string; phone: string; email?: string;
  points: number; lifetimePoints: number; orders: number; spent: number; lastOrderAt: string; marketingConsent: boolean;
};
export type GroupMember = { id: string; name: string; lines: CartLine[]; updatedAt: string };
export type Group = { code: string; hostId: string; createdAt: string; status: 'open' | 'ordered'; members: GroupMember[]; orderId?: string };

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Comandă primită', confirmed: 'Comandă confirmată', preparing: 'Preparatele sunt în bucătărie',
  ready: 'Comanda este pregătită', delivering: 'Comanda este în livrare', done: 'Comandă finalizată',
  rejected: 'Comandă respinsă', cancelled: 'Comandă anulată',
};
