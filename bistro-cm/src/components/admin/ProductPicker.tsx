'use client';
import { useState } from 'react';
import { BY_ID, CATEGORIES, lei, norm } from '@/lib/menu';
import { Icon } from './icons';

/** selector de produse cu căutare; valoarea este lista de id-uri */
export function ProductPicker({ value, onChange, label }: { value: string[]; onChange: (ids: string[]) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const nq = norm(q.trim());
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-2">
        {value.map((id) => (
          <button key={id} type="button" onClick={() => toggle(id)} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-ink/10 px-3 text-sm" aria-label={`Scoate ${BY_ID[id]?.name ?? id}`}>
            {BY_ID[id]?.name ?? `Produs șters (${id})`} <Icon name="x" size={12} />
          </button>
        ))}
        <button type="button" className="btn-ghost !min-h-[36px] !px-3 text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'x' : 'plus'} size={14} /> {open ? 'Închide lista' : value.length ? 'Modifică produsele' : 'Alege produse'}
        </button>
      </div>
      {open && (
        <div className="mt-2 rounded-2xl border border-ink/10 p-2">
          <input type="search" className="field !min-h-[44px]" placeholder="Caută produs…" aria-label="Caută produs" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="mt-2 max-h-64 overflow-y-auto pr-1">
            {CATEGORIES.map((c) => {
              const ps = c.productIds.map((id) => BY_ID[id]).filter((p) => p && (!nq || norm(p.name).includes(nq)));
              if (!ps.length) return null;
              return (
                <div key={c.id}>
                  <p className="eyebrow sticky top-0 bg-surface py-1.5">{c.title}</p>
                  {ps.map((p) => (
                    <label key={p.id} className="flex min-h-[40px] cursor-pointer items-center gap-3 rounded-xl px-2 text-[15px] hover:bg-ink/[.05]">
                      <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--ember))]" checked={value.includes(p.id)} onChange={() => toggle(p.id)} />
                      <span className="flex-1">{p.name}</span>
                      <span className="tnum text-sm text-ink/60">{lei(p.price)}</span>
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
