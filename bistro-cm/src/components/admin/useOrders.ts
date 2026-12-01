'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Order, OrderStatus } from '@/lib/types';
import { api, errMsg } from './api';

export type AdminOrder = Omit<Order, 'token'>;
export type OrderPatch = { status?: OrderStatus; etaMinutes?: number | null; rejectReason?: string };
type Resp = { orders: AdminOrder[]; serverTime: string };

const POLL_MS = 4000;
const HIDDEN_POLL_MS = 20000;

/** Comenzi live: prima încărcare completă, apoi doar modificările (?since).
 *  Când fila browserului este ascunsă, interogarea se rărește (ca sunetul de comandă nouă să funcționeze în continuare). */
export function useOrders(enabled: boolean) {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const since = useRef<string | null>(null);
  const busy = useRef(false);

  const merge = useCallback((list: AdminOrder[]) => {
    if (!list.length) return;
    setOrders((prev) => {
      const map = new Map((prev ?? []).map((o) => [o.id, o]));
      for (const o of list) { const cur = map.get(o.id); if (!cur || cur.updatedAt <= o.updatedAt) map.set(o.id, o); }
      return [...map.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    });
  }, []);

  const poll = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await api<Resp>(since.current ? `/api/admin/orders?since=${encodeURIComponent(since.current)}` : '/api/admin/orders');
      if (since.current) merge(r.orders);
      else setOrders([...r.orders].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)));
      // mică suprapunere, ca să nu pierdem o modificare făcută în aceeași milisecundă
      since.current = new Date(+new Date(r.serverTime) - 1500).toISOString();
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      busy.current = false;
    }
  }, [merge]);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const loop = async () => {
      await poll();
      if (!stop) timer = setTimeout(loop, document.hidden ? HIDDEN_POLL_MS : POLL_MS);
    };
    void loop();
    const vis = () => { if (!document.hidden) { clearTimeout(timer); void loop(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
  }, [enabled, poll]);

  /** întoarce null la succes sau mesajul de eroare */
  const patch = useCallback(async (id: string, body: OrderPatch): Promise<string | null> => {
    try {
      const o = await api<AdminOrder>(`/api/admin/orders/${id}`, { method: 'PATCH', body });
      merge([o]);
      return null;
    } catch (e) {
      return errMsg(e);
    }
  }, [merge]);

  return { orders, error, patch };
}

/** ceas care forțează re-randarea la fiecare `ms` */
export function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** momentul estimat „gata”: confirmare + etaMinutes */
export function dueAt(o: AdminOrder): number | null {
  if (o.etaMinutes == null) return null;
  const c = o.events.find((e) => e.status === 'confirmed') ?? o.events.find((e) => e.status === 'preparing');
  return c ? +new Date(c.at) + o.etaMinutes * 60_000 : null;
}
