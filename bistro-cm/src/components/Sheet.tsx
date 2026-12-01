'use client';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { useEffect, useId, useRef } from 'react';
import { useDesktop } from '@/lib/hooks';
import { X } from './icons';

type Props = {
  open: boolean; onClose: () => void; label: string; children: React.ReactNode;
  /** pe desktop: panou lateral sau fereastră centrată */
  desktop?: 'side' | 'center'; z?: number; footer?: React.ReactNode; header?: React.ReactNode; bare?: boolean;
};
let locks = 0;
/** stiva panourilor deschise; un singur ascultător global decide cine se închide la „înapoi” */
const stack: { close: () => void }[] = [];
let selfPops = 0; let bound = false;
function bind() {
  if (bound) return; bound = true;
  addEventListener('popstate', () => { if (selfPops > 0) { selfPops--; return; } stack[stack.length - 1]?.close(); });
}

/** Bottom sheet pe mobil (se trage în jos pentru închidere), panou pe desktop.
 *  Butonul „înapoi” al telefonului închide panoul, ca într-o aplicație nativă. */
export function Sheet({ open, onClose, label, children, desktop = 'side', z = 60, footer, header, bare }: Props) {
  return <AnimatePresence>{open && <Panel {...{ onClose, label, desktop, z, footer, header, bare }}>{children}</Panel>}</AnimatePresence>;
}

function Panel({ onClose, label, children, desktop, z, footer, header, bare }: Omit<Props, 'open'>) {
  const isDesktop = useDesktop();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const id = useId();
  const close = useRef(onClose); close.current = onClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    locks++; document.documentElement.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    bind();
    const me = { close: () => close.current() }; stack.push(me);
    const token = Math.random().toString(36).slice(2);
    try { history.pushState({ ...history.state, cmSheet: token }, ''); } catch { /* cadru fără istoric */ }
    const key = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); }
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return; const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener('keydown', key);
    return () => {
      removeEventListener('keydown', key);
      const i = stack.indexOf(me); if (i >= 0) stack.splice(i, 1);
      if (--locks === 0) document.documentElement.style.overflow = '';
      if (history.state?.cmSheet === token) { selfPops++; history.back(); }
      prev?.focus?.({ preventScroll: true });
    };
  }, []);

  const mobile = { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } };
  const side = { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } };
  const center = { initial: { opacity: 0, scale: 0.94, y: 24 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.96, y: 12 } };
  const v = !isDesktop ? mobile : desktop === 'side' ? side : center;
  const shape = !isDesktop
    ? 'w-full max-h-[94dvh] rounded-t-[2rem]'
    : desktop === 'side' ? 'h-full w-[460px] rounded-[2rem]' : 'w-[min(980px,100%)] max-h-[min(88dvh,760px)] rounded-[2rem]';
  const place = !isDesktop ? 'items-end' : desktop === 'side' ? 'justify-end p-3' : 'items-center justify-center p-6';

  return (
    <div className={`fixed inset-0 flex ${place}`} style={{ zIndex: z }}>
      <motion.div className="absolute inset-0 bg-black/55 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={onClose} aria-hidden />
      <motion.div
        ref={ref} role="dialog" aria-modal="true" aria-label={label} aria-describedby={id} tabIndex={-1}
        className={`glass-strong relative flex flex-col overflow-hidden outline-none ${shape}`}
        {...v} transition={{ type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
        drag={isDesktop ? false : 'y'} dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 650) onClose(); }}
      >
        {!isDesktop && (
          <div className="absolute inset-x-0 top-0 z-20 flex h-7 cursor-grab touch-none items-center justify-center active:cursor-grabbing" onPointerDown={(e) => drag.start(e)} aria-hidden>
            <span className="h-1.5 w-11 rounded-full bg-ink/25" />
          </div>
        )}
        {!bare && (
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-7 md:pt-5" onPointerDown={(e) => !isDesktop && drag.start(e)} style={{ touchAction: 'none' }}>
            <div className="min-w-0 flex-1">{header ?? <h2 className="font-display text-2xl font-bold tracking-tight">{label}</h2>}</div>
            <button onClick={onClose} className="btn-ghost !min-h-[40px] !w-10 !px-0" aria-label="Închide"><X size={18} /></button>
          </div>
        )}
        <div id={id} className={bare ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain'}>{children}</div>
        {footer && <div className="hairline safe-b shrink-0 border-t px-5 pt-3">{footer}</div>}
      </motion.div>
    </div>
  );
}
