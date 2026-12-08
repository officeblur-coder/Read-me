import { useState } from 'react';
import type { Lang } from '../../content/hero';
import { GALLERY_COPY, HOUSE_DETAILS, VENUE_TABS, type GPic } from '../../content/venueGallery';

const G = `${import.meta.env.BASE_URL}images/gallery/`;

function Grid({ pics, lang }: { pics: GPic[]; lang: Lang }) {
  return (
    <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {pics.map((p, i) => (
        <li key={p.id} className={`meal-pic group overflow-hidden rounded-[18px] ${i === 0 ? 'col-span-2 row-span-2' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
          <img src={`${G}${p.id}.webp`} alt={p.alt[lang]} loading="lazy" className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] ${i === 0 ? 'aspect-[3/2]' : 'aspect-[4/3]'}`} />
        </li>
      ))}
    </ul>
  );
}
const Head = ({ eyebrow, title, id, sub }: { eyebrow: string; title: string; id: string; sub?: string }) => (
  <header className="max-w-[760px]">
    <p className="flex items-center gap-4 text-[12px] font-semibold uppercase tracking-[.36em] text-ink/75 md:text-[13px]"><span aria-hidden className="h-px w-8 bg-ink/40 md:w-12" />{eyebrow}</p>
    <h2 id={id} className="mt-4 font-display font-medium italic leading-[1.02] text-pine" style={{ fontSize: 'clamp(34px, 4.2vw, 64px)' }}>{title}</h2>
    {sub && <p className="mt-4 text-[16px] leading-relaxed text-ink/75">{sub}</p>}
  </header>
);

/** Dining room / bar switch with the owner's photos. */
export function VenueGallery({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState(VENUE_TABS[0].id);
  const c = GALLERY_COPY[lang];
  const cur = VENUE_TABS.find((x) => x.id === tab)!;
  return (
    <section aria-labelledby="d-venue" className="px-5 pb-24 sm:px-6 md:px-10 md:pb-32 lg:px-14">
      <div className="mx-auto max-w-[1360px]">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <Head eyebrow={c.venueEyebrow} title={c.venueTitle} id="d-venue" />
          <div className="inline-flex self-start rounded-full border border-pine/15 bg-white p-1.5 md:self-auto" role="tablist" aria-label={c.venueEyebrow}>
            {VENUE_TABS.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={`min-h-11 rounded-full px-5 text-[14.5px] font-semibold transition-colors ${tab === x.id ? 'bg-pine text-cream' : 'text-pine hover:bg-pine/5'}`}>{x.label[lang]}</button>
            ))}
          </div>
        </div>
        <div key={tab}><Grid pics={cur.pics} lang={lang} /></div>
      </div>
    </section>
  );
}

/** House details (pension page). */
export function HouseDetails({ lang }: { lang: Lang }) {
  const c = GALLERY_COPY[lang];
  return (
    <section aria-labelledby="p-details" className="bg-cream px-5 py-24 sm:px-6 md:px-10 md:py-32 lg:px-14">
      <div className="mx-auto max-w-[1360px]">
        <Head eyebrow={c.detailsEyebrow} title={c.detailsTitle} id="p-details" sub={c.detailsSub} />
        <Grid pics={HOUSE_DETAILS} lang={lang} />
      </div>
    </section>
  );
}
