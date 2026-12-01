'use client';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { CAT_BY_ID, resolve } from '@/lib/menu';
import { sheen } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { AddButton, Photo, Price, useQuickAdd } from './ProductBits';
import { Plus } from './icons';

type Props = { p: Product; origin: string; className?: string };
const meta = (p: Product) => [p.weight, p.best ? 'Printre cele mai comandate' : null].filter(Boolean).join(' · ');

function useOpen(p: Product, origin: string) {
  const open = useStore((s) => s.openProduct);
  return { onClick: () => open(p.id, origin), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(p.id, origin); } }, role: 'button' as const, tabIndex: 0, 'aria-label': `${p.name}, detalii` };
}
const Unavailable = () => <span className="rounded-full bg-ink/10 px-3 py-1.5 text-xs font-medium text-ink/60">Indisponibil acum</span>;

/** Card mare, editorial: fotografia ocupă tot, textul stă pe o placă de sticlă */
export function FeatureCard({ p, origin, className = '' }: Props) {
  const s = useStore((x) => x.settings); const r = resolve(p, s); const o = useOpen(p, origin);
  return (
    <motion.article {...o} onPointerMove={sheen} whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className={`sheen group relative cursor-pointer overflow-hidden rounded-[2rem] ${className}`} style={{ backgroundColor: p.tone ?? undefined }}>
      <motion.div layoutId={`ph-${origin}-${p.id}`} className="absolute inset-0"><Photo p={p} sizes="(min-width: 900px) 60vw, 100vw" className="transition duration-[1.2s] ease-out group-hover:scale-[1.05]" /></motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
      <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 rounded-[1.5rem] border border-white/15 bg-black/35 p-4 text-white backdrop-blur-xl">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-white/70">{CAT_BY_ID[p.cat]?.title}{p.weight ? ` · ${p.weight}` : ''}</p>
          <h3 className="mt-1 font-display text-[1.45rem] font-bold leading-[1.05] tracking-tight md:text-3xl">{r.name}</h3>
          <p className="mt-1 line-clamp-1 text-sm text-white/75">{r.desc}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <Price p={p} className="text-lg" />
          {r.available ? <AddButton p={p} origin={origin} size={48} /> : <Unavailable />}
        </div>
      </div>
    </motion.article>
  );
}

/** Card standard. Fără fotografie devine card tipografic — nu folosim imagini de umplutură. */
export function TileCard({ p, origin, className = '' }: Props) {
  const s = useStore((x) => x.settings); const r = resolve(p, s); const o = useOpen(p, origin);
  return (
    <motion.article {...o} onPointerMove={sheen} whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className={`card sheen group flex cursor-pointer flex-col overflow-hidden ${r.available ? '' : 'opacity-60'} ${className}`}>
      {r.img ? (
        <motion.div layoutId={`ph-${origin}-${p.id}`} className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] m-1.5 mb-0">
          <Photo p={p} sizes="(min-width: 900px) 25vw, 70vw" className="transition duration-[1.2s] ease-out group-hover:scale-[1.06]" />
        </motion.div>
      ) : (
        <div className="relative m-1.5 mb-0 flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[1.25rem] bg-ink/[.045] p-4">
          <span className="eyebrow">{CAT_BY_ID[p.cat]?.title}</span>
          <p className="line-clamp-4 font-serif text-[1.35rem] italic leading-[1.12] text-ink/80">{r.desc || r.name}</p>
        </div>
      )}
      <div className="flex flex-1 flex-col p-4 pt-3">
        <h3 className="font-display text-[1.08rem] font-bold leading-tight tracking-tight">{r.name}</h3>
        {r.img && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink/60">{r.desc}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div><Price p={p} className="text-[1.05rem]" />{meta(p) && <p className="text-xs text-ink/55">{meta(p)}</p>}</div>
          {r.available ? <AddButton p={p} origin={origin} /> : <Unavailable />}
        </div>
      </div>
    </motion.article>
  );
}

/** Rând compact. Pe ecrane tactile: glisează spre dreapta pentru a adăuga instant în coș. */
export function RowCard({ p, origin, className = '' }: Props) {
  const s = useStore((x) => x.settings); const r = resolve(p, s); const o = useOpen(p, origin);
  const quick = useQuickAdd(); const x = useMotionValue(0);
  const reveal = useTransform(x, [0, 90], [0, 1]); const scale = useTransform(x, [0, 90, 130], [0.6, 1, 1.15]);
  return (
    <div className={`relative ${className}`}>
      <motion.div aria-hidden style={{ opacity: reveal }} className="absolute inset-0 flex items-center rounded-[1.4rem] bg-ember pl-6 text-onember">
        <motion.span style={{ scale }} className="flex items-center gap-2 font-semibold"><Plus size={20} strokeWidth={2.6} /> În coș</motion.span>
      </motion.div>
      <motion.article {...o} style={{ x, touchAction: 'pan-y' }} drag={r.available ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0, right: 0.55 }} dragSnapToOrigin
        onDragEnd={(_, i) => { if (i.offset.x > 90) quick(p, origin); }}
        className={`card relative flex cursor-pointer items-center gap-3 !rounded-[1.4rem] p-2 pr-3 ${r.available ? '' : 'opacity-60'}`}>
        {r.img
          ? <motion.div layoutId={`ph-${origin}-${p.id}`} className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-2xl"><Photo p={p} sizes="120px" /></motion.div>
          : <div className="grid h-[76px] w-[76px] shrink-0 place-items-center rounded-2xl bg-ink/[.05] font-serif text-3xl italic text-ink/35" aria-hidden>{r.name[0]}</div>}
        <div className="min-w-0 flex-1 py-1">
          <h3 className="font-display text-[1.02rem] font-bold leading-tight tracking-tight">{r.name}</h3>
          <p className="mt-0.5 line-clamp-1 text-[13px] text-ink/60">{[p.weight, r.desc].filter(Boolean).join(' · ')}</p>
          <Price p={p} className="mt-1 block text-[.95rem]" />
        </div>
        {r.available ? <AddButton p={p} origin={origin} /> : <Unavailable />}
      </motion.article>
    </div>
  );
}
