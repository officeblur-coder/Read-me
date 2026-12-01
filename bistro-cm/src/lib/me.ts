'use client';
import { create } from 'zustand';
import { useEffect } from 'react';
import { useStore } from './store';
export type Me = { name: string; points: number; lifetimePoints: number; orders: number };
export const useMeStore = create<{ me: Me | null }>(() => ({ me: null }));
export function useMe(active = true) {
  const token = useStore((s) => s.customerToken); const me = useMeStore((s) => s.me);
  useEffect(() => {
    if (!token || !active) { if (!token) useMeStore.setState({ me: null }); return; }
    let dead = false;
    fetch(`/api/me?token=${encodeURIComponent(token)}`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (!dead) useMeStore.setState({ me: j }); }).catch(() => {});
    return () => { dead = true; };
  }, [token, active]);
  return me;
}
