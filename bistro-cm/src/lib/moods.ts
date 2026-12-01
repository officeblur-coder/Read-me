import { DRINK_CATS, MAIN_CATS, PRODUCTS, SIDE_CATS, norm, priceOf, resolve } from './menu';
import type { Product, PublicSettings } from './types';

/** Stările de poftă. Fiecare regulă se sprijină exclusiv pe datele reale din meniu
 *  (categorie, gramaj, preț, cuvinte din denumire/descriere) — nimic inventat. */
export type MoodId = 'foame' | 'rapid' | 'crocant' | 'consistent' | 'usor' | 'grup' | 'sub30' | 'surpriza';
export type Mood = { id: MoodId; label: string; short: string; why: string; test: (p: Product, price: number) => boolean };

const has = (p: Product, re: RegExp) => re.test(norm(p.name + ' ' + p.desc));
const main = (p: Product) => MAIN_CATS.has(p.cat);
const GROUP_RE = /platou|combo|duo|trizza|persoane/;

export const MOODS: Mood[] = [
  { id: 'foame', label: 'Mi-e foame rău', short: 'Foame rău', why: 'Porții de peste 600 g', test: (p) => main(p) && (p.grams ?? 0) >= 600 && !GROUP_RE.test(norm(p.name)) },
  { id: 'rapid', label: 'Vreau ceva rapid', short: 'Rapid', why: 'Street food și box-uri, gata de mâncat din mână', test: (p) => ['street-food', 'crispy-box'].includes(p.cat) },
  { id: 'crocant', label: 'Am poftă de ceva crocant', short: 'Crocant', why: 'Crispy, pane, prăjit', test: (p) => !DRINK_CATS.has(p.cat) && p.cat !== 'sosuri' && has(p, /crispy|pane\b|prajit|schnitzel|snitel|rondele|chips|fulgi porumb|crocant/) },
  { id: 'consistent', label: 'Vreau ceva consistent', short: 'Consistent', why: 'Fel principal de minimum 450 g', test: (p) => main(p) && (p.grams ?? 0) >= 450 && (p.grams ?? 0) < 1500 },
  { id: 'usor', label: 'Vreau ceva ușor', short: 'Ușor', why: 'Salate, ciorbe și pește', test: (p) => ['salate-fresh', 'ciorbe', 'peste'].includes(p.cat) || (p.cat === 'salate-si-muraturi') },
  { id: 'grup', label: 'Suntem mai mulți', short: 'Mai mulți', why: 'Platouri, combo-uri și porții duo', test: (p) => has(p, GROUP_RE) || p.cat === 'pizza-o-32-cm' },
  { id: 'sub30', label: 'Vreau ceva sub 30 lei', short: 'Sub 30 lei', why: 'Preparate sub 30 lei', test: (p, price) => price < 30 && !SIDE_CATS.has(p.cat) && !DRINK_CATS.has(p.cat) },
  { id: 'surpriza', label: 'Surprinde-mă', short: 'Surprinde-mă', why: 'O alegere la întâmplare din meniu', test: (p) => main(p) && !GROUP_RE.test(norm(p.name)) },
];
export const MOOD_BY_ID = Object.fromEntries(MOODS.map((m) => [m.id, m])) as Record<MoodId, Mood>;

const rank = (p: Product) => (p.img ? 2 : 0) + (p.best ? 3 : 0);

export function forMood(id: MoodId, s: PublicSettings | null, now = new Date()): Product[] {
  const m = MOOD_BY_ID[id];
  const list = PRODUCTS.filter((p) => resolve(p, s).available && m.test(p, priceOf(p, s, now).price));
  if (id === 'grup') return list.sort((a, b) => Number(b.cat !== 'pizza-o-32-cm') - Number(a.cat !== 'pizza-o-32-cm') || rank(b) - rank(a));
  if (id === 'foame') return list.sort((a, b) => (b.grams ?? 0) - (a.grams ?? 0));
  if (id === 'sub30') return list.sort((a, b) => rank(b) - rank(a) || b.price - a.price);
  return list.sort((a, b) => rank(b) - rank(a));
}

/** Interfață vie: momentul zilei → selecție potrivită din meniul real */
export type Daypart = { id: 'dimineata' | 'pranz' | 'seara' | 'noapte'; title: string; line: string; products: Product[] };
export function daypart(s: PublicSettings | null, now = new Date()): Daypart {
  const h = now.getHours();
  const ok = (p: Product) => resolve(p, s).available;
  const pick = (f: (p: Product) => boolean, n = 10) => PRODUCTS.filter((p) => ok(p) && f(p)).sort((a, b) => rank(b) - rank(a)).slice(0, n);
  if (h >= 5 && h < 11) return { id: 'dimineata', title: 'Pentru început de zi', line: 'Pancakes, clătite, bruschette și sandvișuri', products: pick((p) => has(p, /pancakes|clatite|bruschette|sandwich|papanasi/)) };
  if (h >= 11 && h < 16) return { id: 'pranz', title: 'La prânz', line: 'Ciorbe, paste și feluri principale consistente', products: pick((p) => ['ciorbe', 'paste', 'preparate-din-pui', 'preparate-din-porc', 'street-food', 'schnitzel-urias'].includes(p.cat), 12) };
  if (h >= 16 && h < 23) return { id: 'seara', title: 'Pentru diseară', line: 'Pizza, specialități și platouri de împărțit', products: pick((p) => ['pizza-o-32-cm', 'specialitatile-bucatarului', 'noutati', 'crispy-box'].includes(p.cat), 12) };
  return { id: 'noapte', title: 'Poftă târzie', line: 'Street food și pizza', products: pick((p) => ['street-food', 'pizza-o-32-cm', 'crispy-box'].includes(p.cat), 12) };
}

/** produse complementare (cross-sell discret), după categoria produsului */
export function pairings(p: Product, s: PublicSettings | null, exclude: string[] = []): Product[] {
  const want: string[] =
    p.cat === 'pizza-o-32-cm' || p.cat === 'noutati' ? ['sosuri', 'bauturi', 'desert']
      : p.cat === 'ciorbe' ? ['salate-si-muraturi', 'bauturi']
        : DRINK_CATS.has(p.cat) || p.cat === 'desert' ? ['desert', 'bauturi']
          : SIDE_CATS.has(p.cat) ? ['bauturi', 'sosuri']
            : ['salate-si-muraturi', 'sosuri', 'bauturi', 'garnituri'];
  const out: Product[] = [];
  for (const c of want) {
    const cand = PRODUCTS.filter((x) => x.cat === c && x.id !== p.id && !exclude.includes(x.id) && resolve(x, s).available).sort((a, b) => rank(b) - rank(a));
    out.push(...cand.slice(0, 2));
  }
  return out.slice(0, 6);
}
