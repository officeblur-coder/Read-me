'use client';
/** Strat unic de evenimente. Scripturile terților se încarcă NUMAI dacă (1) ID-ul există în mediu
 *  și (2) utilizatorul și-a dat acordul. Fără ID-uri, funcțiile de mai jos nu fac nimic. */
type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void; ttq?: { track: (e: string, d?: unknown) => void; page: () => void } };
const IDS = { ga4: process.env.NEXT_PUBLIC_GA4_ID, gtm: process.env.NEXT_PUBLIC_GTM_ID, meta: process.env.NEXT_PUBLIC_META_PIXEL_ID, tiktok: process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID };
export const hasTrackers = () => Object.values(IDS).some(Boolean);
let loaded = { analytics: false, marketing: false };
const inject = (src: string) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); };

export function loadTrackers(consent: { analytics: boolean; marketing: boolean }) {
  const w = window as W;
  if (consent.analytics && !loaded.analytics) {
    loaded.analytics = true; w.dataLayer = w.dataLayer ?? [];
    if (IDS.gtm) { w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); inject(`https://www.googletagmanager.com/gtm.js?id=${IDS.gtm}`); }
    if (IDS.ga4) { w.gtag = function () { w.dataLayer!.push(arguments); }; w.gtag('js', new Date()); w.gtag('config', IDS.ga4, { anonymize_ip: true }); inject(`https://www.googletagmanager.com/gtag/js?id=${IDS.ga4}`); }
  }
  if (consent.marketing && !loaded.marketing) {
    loaded.marketing = true;
    if (IDS.meta) { const q: unknown[] = []; const fbq = Object.assign(function (...a: unknown[]) { q.push(a); }, { queue: q, loaded: true, version: '2.0' }); w.fbq = fbq; (w as unknown as { _fbq: unknown })._fbq = fbq; inject('https://connect.facebook.net/en_US/fbevents.js'); w.fbq('init', IDS.meta); w.fbq('track', 'PageView'); }
    if (IDS.tiktok) { inject(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${IDS.tiktok}&lib=ttq`); }
  }
}
type Item = { item_id: string; item_name: string; price: number; quantity: number };
const META: Record<string, string> = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase' };
/** evenimente e-commerce GA4; `eventId` permite deduplicarea cu Conversions API pe server */
export function track(event: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase', data: { value: number; items: Item[]; transaction_id?: string }) {
  if (typeof window === 'undefined') return; const w = window as W;
  if (loaded.analytics) { const payload = { currency: 'RON', ...data }; if (w.gtag) w.gtag('event', event, payload); else w.dataLayer?.push({ event, ecommerce: payload }); }
  if (loaded.marketing) { const d = { currency: 'RON', value: data.value, content_ids: data.items.map((i) => i.item_id), content_type: 'product' }; w.fbq?.('track', META[event], d, { eventID: data.transaction_id }); w.ttq?.track(META[event], d); }
}
