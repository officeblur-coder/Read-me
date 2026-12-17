import { siteLang } from './i18n';

/**
 * Live statistics for the owner's admin page (/admin/). Privacy by design: no cookies, no storage, no IP kept –
 * the server counts a visitor through a daily-changing hash. Runs only on the live domain, never for bots or the
 * build step. Beacons go to /stats/c.php.
 */
const ENDPOINT = '/stats/c.php';
const LIVE = typeof window !== 'undefined' && import.meta.env.BASE_URL === '/' && /(^|\.)kitzalpen\.at$/.test(window.location.hostname) && !navigator.webdriver;

let path = '';
let shownAt = 0;      // visible time on the current page
let visibleMs = 0;
let maxScroll = 0;
let firstView = true;
let left = false;

type Beacon = { t: 'pageview' | 'ping' | 'event' | 'leave'; n?: string; v?: string; d?: number; sc?: number };

function send(b: Beacon) {
  if (!LIVE) return;
  const q = new URLSearchParams(window.location.search);
  const body: Record<string, unknown> = { ...b, p: window.location.pathname, ti: document.title, l: siteLang(), w: window.innerWidth };
  if (b.t === 'pageview' && firstView) {
    body.r = document.referrer; body.bl = navigator.language; body.tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    body.us = q.get('utm_source') || (q.get('gclid') ? 'Google Ads' : q.get('fbclid') ? 'Facebook Ads' : '');
    body.uc = q.get('utm_campaign') || '';
    firstView = false;
  }
  const json = JSON.stringify(body);
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([json], { type: 'text/plain' }))) return;
  } catch { /* fall back */ }
  fetch(ENDPOINT, { method: 'POST', body: json, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => undefined);
}

/** a named action (booking click, WhatsApp, tour, menu dish …) */
let lastEv = '';
let lastAt = 0;
export function track(name: string, value = '') {
  const k = `${name}|${value}`; const now = Date.now();
  if (k === lastEv && now - lastAt < 1500) return;   // one action, one count
  lastEv = k; lastAt = now;
  send({ t: 'event', n: name, v: value.slice(0, 140) });
}

const visibleNow = () => visibleMs + (shownAt ? Date.now() - shownAt : 0);
function leave() {
  if (!path || left) return;
  left = true;
  send({ t: 'leave', d: Math.round(visibleNow() / 1000), sc: maxScroll });
}
function pageview() {
  if (window.location.pathname === path) return;
  if (path) leave();
  path = window.location.pathname; left = false; visibleMs = 0; shownAt = document.visibilityState === 'visible' ? Date.now() : 0; maxScroll = 0;
  window.setTimeout(() => send({ t: 'pageview' }), 350);   // let the page set its title first
}

function classify(a: HTMLAnchorElement) {
  const href = a.getAttribute('href') || '';
  if (/chalet-kitzalpen\.pynbooking/.test(href)) return ['book_chalet', ''];
  if (/pynbooking/.test(href)) return ['book_room', ''];
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)/.test(href)) return ['whatsapp', ''];
  if (href.startsWith('tel:')) return ['phone', ''];
  if (href.startsWith('mailto:')) return ['email', ''];
  if (/\.pdf($|\?)/i.test(href)) return ['pdf', href.split('/').pop() || ''];
  if (/maps\.app\.goo\.gl|google\.[a-z.]+\/maps/.test(href)) return ['map', ''];
  if (/panomax|feratel/.test(href)) return ['webcam', new URL(href, location.href).hostname];
  if (/^https?:/.test(href) && !href.includes(location.hostname)) return ['outbound', new URL(href).hostname];
  return null;
}

export function startAnalytics() {
  if (!LIVE) return;
  pageview();
  window.addEventListener('hashchange', pageview);
  window.addEventListener('popstate', pageview);
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a');
    if (a) { const c = classify(a as HTMLAnchorElement); if (c) track(c[0], c[1]); }
  }, true);
  window.addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (h > 0) maxScroll = Math.max(maxScroll, Math.min(100, Math.round((window.scrollY / h) * 100)));
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (shownAt) { visibleMs += Date.now() - shownAt; shownAt = 0; } leave(); }
    else { shownAt = Date.now(); }
  });
  window.setInterval(() => { if (document.visibilityState === 'visible') send({ t: 'ping' }); }, 30000);
}
