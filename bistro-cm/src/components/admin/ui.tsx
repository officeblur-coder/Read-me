'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';

export function Toggle({ checked, onChange, label, disabled, hint, compact }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; hint?: string; compact?: boolean }) {
  const sw = (
    <span className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-leaf' : 'bg-ink/25'}`}>
      <span className={`absolute left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </span>
  );
  if (compact) {
    return (
      <button type="button" role="switch" aria-checked={checked} aria-label={label} title={label} disabled={disabled} onClick={() => onChange(!checked)} className="inline-flex min-h-[44px] items-center rounded-full px-1 disabled:opacity-50">
        {sw}
      </button>
    );
  }
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="flex min-h-[48px] w-full items-center justify-between gap-4 rounded-2xl px-1 text-left disabled:opacity-50">
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="block text-[13px] text-ink/60">{hint}</span>}
      </span>
      {sw}
    </button>
  );
}

export function ErrorNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={`flex items-start gap-2 rounded-2xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger ${className}`}>
      <Icon name="warn" size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Section({ title, desc, children, actions }: { title: string; desc?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          {desc && <p className="mt-1 max-w-prose text-sm text-ink/65">{desc}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function SaveBar({ dirty, saving, error, saved, onSave, onReset, disabled }: { dirty: boolean; saving: boolean; error: string | null; saved?: boolean; onSave: () => void; onReset: () => void; disabled?: boolean }) {
  return (
    <div className="mt-5 space-y-2">
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" disabled={!dirty || saving || disabled} onClick={onSave}>
          {saving ? 'Se salvează…' : 'Salvează'}
        </button>
        {dirty && !saving && <button type="button" className="btn-ghost" onClick={onReset}>Renunță</button>}
        <span aria-live="polite" className="text-sm text-ink/65">
          {dirty ? 'Ai modificări nesalvate.' : saved ? 'Salvat.' : ''}
        </span>
      </div>
    </div>
  );
}

const numText = (v: number | null) => (v == null ? '' : String(v).replace('.', ','));

/** câmp numeric care acceptă și gol (null) și virgulă zecimală */
export function NumInput({ value, onChange, placeholder, className = 'field', id, disabled, integer, onCommit, ariaLabel }: {
  value: number | null; onChange: (n: number | null) => void; placeholder?: string; className?: string; id?: string; disabled?: boolean; integer?: boolean; onCommit?: () => void; ariaLabel?: string;
}) {
  const [text, setText] = useState(numText(value));
  const last = useRef<number | null>(value);
  useEffect(() => {
    if (value !== last.current) { last.current = value; setText(numText(value)); }
  }, [value]);
  return (
    <input
      id={id} type="text" inputMode={integer ? 'numeric' : 'decimal'} className={`${className} tnum`} placeholder={placeholder} disabled={disabled} value={text} aria-label={ariaLabel}
      onChange={(e) => {
        const v = e.target.value.replace(integer ? /[^\d]/g : /[^\d.,]/g, '');
        setText(v);
        const n = v.trim() === '' ? null : Number(v.replace(',', '.'));
        if (n === null || !isNaN(n)) { last.current = n; onChange(n); }
      }}
      onBlur={onCommit}
      onKeyDown={(e) => { if (e.key === 'Enter' && onCommit) { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }}
    />
  );
}

export function Field({ label, children, hint, className = '' }: { label: string; children: (id: string) => ReactNode; hint?: string; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </div>
  );
}

/** fereastră modală pe <dialog> nativ: focus blocat în interior și închidere cu Esc */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const tid = useId();
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={tid}
      onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`m-auto w-[calc(100%-1.5rem)] ${wide ? 'max-w-3xl' : 'max-w-xl'} rounded-[1.6rem] border border-ink/10 bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/60`}
    >
      {open && (
        <div className="max-h-[88dvh] overflow-y-auto p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={tid} className="font-display text-xl font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Închide" className="btn-ghost !min-h-[40px] !px-3"><Icon name="x" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 px-4 py-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-prose text-sm text-ink/60">{children}</p>}
    </div>
  );
}

export function Skeletons({ n = 3, h = 'h-24' }: { n?: number; h?: string }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Se încarcă">
      {Array.from({ length: n }, (_, i) => <div key={i} className={`skeleton rounded-2xl ${h}`} />)}
    </div>
  );
}

export function IconBtn({ icon, label, onClick, danger, disabled }: { icon: Parameters<typeof Icon>[0]['name']; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} disabled={disabled} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/[.07] transition hover:bg-ink/[.12] disabled:opacity-40 ${danger ? 'text-danger' : ''}`}>
      <Icon name={icon} />
    </button>
  );
}

export function ReadOnlyNote({ show }: { show: boolean }) {
  if (!show) return null;
  return <p className="mb-3 rounded-2xl bg-ink/[.06] px-3 py-2 text-sm text-ink/70">Doar administratorul poate modifica această secțiune.</p>;
}
