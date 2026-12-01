'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export function useMedia(q: string) {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(q).matches, () => false,
  );
}
export const useDesktop = () => useMedia('(min-width: 900px)');
export const useReducedMotionPref = () => useMedia('(prefers-reduced-motion: reduce)');

/** oră curentă, actualizată la minut (pentru interfața „vie”); null până la montare ca să nu difere de server */
export function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  return now;
}
/** reflexia „liquid glass” urmărește cursorul */
export function sheen(e: React.PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}
/** interogare periodică, oprită când fila e ascunsă */
export function usePoll(fn: () => void | Promise<void>, ms: number, on = true) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!on) return; let t: ReturnType<typeof setTimeout>; let dead = false;
    const tick = async () => { if (!document.hidden) { try { await ref.current(); } catch { /* reîncearcă la următorul tick */ } } if (!dead) t = setTimeout(tick, ms); };
    tick(); const vis = () => { if (!document.hidden) { clearTimeout(t); tick(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { dead = true; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, [ms, on]);
}
