import { Storefront } from '@/components/Storefront';
import { publicSettings } from '@/lib/server/db';
import { CATEGORIES, BY_ID, resolve } from '@/lib/menu';

export const dynamic = 'force-dynamic';

export default function Page() {
  const settings = publicSettings();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  // Schema.org: doar informații reale; câmpurile neconfigurate (telefon, adresă, program) sunt omise
  const r = settings.restaurant;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Restaurant', name: r.name, url: site || undefined,
    ...(r.phone ? { telephone: r.phone } : {}),
    address: { '@type': 'PostalAddress', addressLocality: r.city, addressCountry: 'RO', ...(r.address ? { streetAddress: r.address } : {}) },
    potentialAction: { '@type': 'OrderAction', target: site || '/', deliveryMethod: ['http://purl.org/goodrelations/v1#DeliveryModeOwnFleet', 'http://purl.org/goodrelations/v1#DeliveryModePickUp'] },
    hasMenu: {
      '@type': 'Menu', inLanguage: 'ro',
      hasMenuSection: CATEGORIES.filter((c) => !settings.hiddenCategories.includes(c.id)).map((c) => ({
        '@type': 'MenuSection', name: c.title,
        hasMenuItem: c.productIds.map((id) => resolve(BY_ID[id], settings)).filter((p) => p.available).map((p) => ({ '@type': 'MenuItem', name: p.name, description: p.desc || undefined, offers: { '@type': 'Offer', price: p.price.toFixed(2), priceCurrency: 'RON' } })),
      })),
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Storefront initial={settings} />
    </>
  );
}
