'use client';
import { create } from 'zustand';
import { useEffect, useRef } from 'react';
import { usePoll } from './hooks';
import { useStore } from './store';
import type { CartLine } from './types';

export type GroupView = { code: string; status: 'open' | 'ordered'; isHost: boolean; hostName?: string; orderId?: string; members: { name: string; lines: CartLine[]; me: boolean; host: boolean }[] };
export const useGroupView = create<{ view: GroupView | null; error: string | null }>(() => ({ view: null, error: null }));

/** sincronizează coșul propriu cu grupul și citește periodic ce au adăugat ceilalți */
export function useGroupSync() {
  const group = useStore((s) => s.group); const lines = useStore((s) => s.lines); const hydrated = useStore((s) => s.hydrated);
  const first = useRef(true);
  useEffect(() => {
    if (!group || !hydrated) return;
    if (first.current) { first.current = false; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/groups/${group.code}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ memberId: group.memberId, name: group.name, lines }) });
      if (r.ok) useGroupView.setState({ view: (await r.json()).group, error: null });
    }, 350);
    return () => clearTimeout(t);
  }, [group, lines, hydrated]);
  usePoll(async () => {
    if (!group) return;
    const r = await fetch(`/api/groups/${group.code}?m=${group.memberId}`);
    if (r.status === 404) { useGroupView.setState({ view: null, error: 'Comanda de grup a expirat.' }); useStore.getState().set({ group: null }); return; }
    if (r.ok) useGroupView.setState({ view: await r.json(), error: null });
  }, 4000, !!group && hydrated);
  useEffect(() => { if (!group) useGroupView.setState({ view: null }); }, [group]);
}
export async function startGroup(name: string, lines: CartLine[]) {
  const r = await fetch('/api/groups', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, lines }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error);
  useStore.getState().set({ group: { code: j.group.code, memberId: j.memberId, name, isHost: true } });
  return j.group.code as string;
}
export async function joinGroup(code: string, name: string) {
  const r = await fetch(`/api/groups/${code}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, lines: [] }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error);
  useStore.getState().set({ group: { code: j.group.code, memberId: j.memberId, name, isHost: false }, lines: [] });
}
export const groupLink = (code: string) => `${location.origin}/?grup=${code}`;
