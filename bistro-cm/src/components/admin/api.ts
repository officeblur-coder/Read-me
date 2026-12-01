import type { Role } from '@/lib/types';

export type Session = { name: string; role: Role; devPin: boolean };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const UNAUTH_EVENT = 'cm-admin-unauthorized';

/** fetch JSON către API-ul de administrare; aruncă ApiError cu mesajul serverului */
export async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init?.method ?? 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('Fără conexiune la server. Verifică internetul și încearcă din nou.', 0);
  }
  if (!res.ok) {
    let msg = `Eroare de server (${res.status}).`;
    try {
      const j = (await res.json()) as { error?: string };
      if (j?.error) msg = j.error;
    } catch { /* răspuns fără JSON */ }
    if (res.status === 401 && !url.endsWith('/api/admin/login')) window.dispatchEvent(new Event(UNAUTH_EVENT));
    throw new ApiError(msg, res.status);
  }
  return (await res.json()) as T;
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'A apărut o eroare neașteptată.');

export const ROLE_LABEL: Record<Role, string> = { admin: 'Administrator', manager: 'Manager', kitchen: 'Bucătărie' };
export const RANK: Record<Role, number> = { kitchen: 1, manager: 2, admin: 3 };

export const newId = () => {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
};

export const hhmm = (iso: string | number | Date) => new Date(iso).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const dateOnly = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' });

/** „acum 5 min”, „acum 2 h 10 min” */
export function ago(iso: string, now: number) {
  const m = Math.max(0, Math.floor((now - +new Date(iso)) / 60_000));
  if (m < 1) return 'chiar acum';
  if (m < 60) return `acum ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `acum ${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
  return `acum ${Math.floor(h / 24)} zile`;
}
