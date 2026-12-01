import { DRINK_CATS, MAIN_CATS, PRODUCTS, lei, norm, priceOf, resolve } from './menu';
import { MOOD_BY_ID, forMood, type MoodId } from './moods';
import type { Product, PublicSettings } from './types';

/** Motor de recomandări bazat pe reguli. Implementează contractul AssistantProvider,
 *  astfel încât un model AI să poată fi conectat ulterior fără a schimba interfața. */
export type AssistantReply = {
  text: string;
  products: Product[];
  /** propunere completă de masă (un tap = totul în coș) */
  bundle?: { items: { product: Product; qty: number }[]; total: number; perPerson: number; persons: number };
  notes: string[];
  understood: { persons?: number; budget?: number; include: string[]; exclude: string[]; mood?: MoodId };
};
export interface AssistantProvider { reply(query: string, s: PublicSettings | null, seed?: number): Promise<AssistantReply> | AssistantReply }

const WORD_NUM: Record<string, number> = { doi: 2, doua: 2, trei: 3, patru: 4, cinci: 5, sase: 6, sapte: 7, opt: 8, noua: 9, zece: 10 };
/** ingredient / tip → expresie căutată în denumire + descriere */
const TERMS: Record<string, RegExp> = {
  pui: /pui|crispy|aripioare|chicken/, porc: /porc|ceafa|scarita|coaste|bacon|sunca|carnati|afumatura/, vita: /vita|burta|bolognese|mititei/,
  rata: /rata/, peste: /salau|pastrav|ton\b|tonno|fish|peste/, ton: /\bton\b|tonno/, pizza: /pizza|trizza/, paste: /spaghete|penne|tagliatelle|paste/,
  burger: /burger/, salata: /salata/, ciorba: /ciorba/, cartofi: /cartofi/, branza: /branza|cascaval|mozzarella|formaggi|telemea|parmezan|cheddar/,
  ciuperci: /ciuperci|funghi/, ceapa: /ceapa|cipolla/, usturoi: /usturoi|mujdei/, picant: /picant|hot|iute|jalapenos|halapenos|diavola|ventricina/,
  desert: /papanasi|clatite|pancakes|desert/, dulce: /papanasi|clatite|pancakes|nutella|finetti|caramel|dulce/, shaorma: /shaorma/,
  schnitzel: /schnitzel|snitel/, masline: /masline/, ou: /\bou\b|oua/, smantana: /smantana/, bacon: /bacon/, sunca: /sunca|prosciutto/,
  porumb: /porumb/, rosii: /rosii/, ardei: /ardei|gogosari/, varza: /varza/, mamaliga: /mamalig/, platou: /platou/, palanet: /palanet/,
};
const MEAT = /pui|porc|vita|rata|carne|carnati|bacon|sunca|prosciutto|salam|ton\b|tonno|salau|pastrav|fish|burta|afumatura|ceafa|coaste|scarita|mititei|crispy|aripioare|schnitzel|snitel|bolognese|carbonara|amatriciana|pepperoni|ventricina|chicken|shaorma|burger|cordon|kaizer|costita/;
const MOOD_WORDS: [RegExp, MoodId][] = [
  [/foame|lihnit|flamand/, 'foame'], [/rapid|repede|graba/, 'rapid'], [/crocant|crispy/, 'crocant'], [/consistent|satios|copios/, 'consistent'],
  [/usor|light|dieta|sanatos/, 'usor'], [/surprinde|orice|nu stiu/, 'surpriza'],
];

function parse(q: string) {
  const t = ' ' + norm(q) + ' ';
  let persons: number | undefined, budget: number | undefined;
  const pm = t.match(/(\d+)\s*(?:persoane|pers\b|oameni|insi|prieteni|colegi|adulti|portii)/) ?? t.match(/suntem\s+(\d+)/) ?? t.match(/pentru\s+(\d+)\b(?!\s*(?:lei|ron))/);
  if (pm) persons = +pm[1];
  else for (const [w, n] of Object.entries(WORD_NUM)) if (new RegExp(`(?:suntem|pentru|in)\\s+${w}\\b|\\b${w}\\s+(?:persoane|oameni|insi|prieteni|colegi)`).test(t)) { persons = n; break; }
  if (!persons && /\b(?:singur|pentru mine|doar eu)\b/.test(t)) persons = 1;
  const bm = t.match(/(?:buget(?:\s+de)?|sub|maxim|maximum|pana (?:in|la)|cel mult|in limita a)\s*(\d+(?:[.,]\d+)?)/) ?? t.match(/(\d+(?:[.,]\d+)?)\s*(?:de\s+)?(?:lei|ron)\b/);
  if (bm) budget = parseFloat(bm[1].replace(',', '.'));
  const exclude: string[] = [], include: string[] = [];
  const vegetarian = /vegetarian|fara carne|de post/.test(t);
  const exRe = /fara\s+([a-z]+)/g; let m: RegExpExecArray | null;
  while ((m = exRe.exec(t))) if (m[1] !== 'carne') exclude.push(m[1]);
  for (const k of Object.keys(TERMS)) {
    if (exclude.some((e) => e.startsWith(k) || k.startsWith(e))) continue;
    if (new RegExp(`\\b${k}`).test(t.replace(/fara\s+[a-z]+/g, ''))) include.push(k);
  }
  let mood: MoodId | undefined;
  for (const [re, id] of MOOD_WORDS) if (re.test(t)) { mood = id; break; }
  if (!mood && persons && persons >= 3 && !budget) mood = 'grup';
  return { persons, budget, include, exclude, mood, vegetarian };
}

const text = (p: Product) => norm(p.name + ' ' + p.desc);
const score = (p: Product) => (p.img ? 2 : 0) + (p.best ? 3 : 0);

function rot<T>(a: T[], n: number) { const k = a.length ? n % a.length : 0; return [...a.slice(k), ...a.slice(0, k)]; }

/** compune o masă pentru N persoane într-un buget dat (ambalajul inclus în calcul) */
export function composeMeal(persons: number, budget: number, pool: Product[], s: PublicSettings | null, seed = 0): AssistantReply['bundle'] | undefined {
  const cost = (p: Product) => priceOf(p, s).price + (s?.ordering.packagingFees !== false && p.packaging ? p.packaging.price : 0);
  const mains = rot(pool.filter((p) => MAIN_CATS.has(p.cat) && !/platou|combo|duo|trizza/.test(norm(p.name))).sort((a, b) => score(b) - score(a) || cost(b) - cost(a)), seed * 3);
  const items = new Map<string, { product: Product; qty: number }>();
  let left = budget;
  const add = (p: Product) => { const it = items.get(p.id); if (it) it.qty++; else items.set(p.id, { product: p, qty: 1 }); left -= cost(p); };
  const cats = new Set<string>();
  for (let i = 0; i < persons; i++) {
    const share = left / (persons - i);
    const cand = mains.filter((p) => cost(p) <= share + 0.001);
    if (!cand.length) return undefined;
    // preferă varietate de categorii, apoi cel mai apropiat de cota pe persoană
    const fresh = cand.filter((p) => !cats.has(p.cat) && !items.has(p.id));
    const pickFrom = (fresh.length ? fresh : cand).slice(0, 8).sort((a, b) => cost(b) - cost(a));
    const p = pickFrom[(seed + i) % Math.min(pickFrom.length, 3)];
    add(p); cats.add(p.cat);
  }
  const drinks = PRODUCTS.filter((p) => p.cat === 'bauturi' && resolve(p, s).available).sort((a, b) => cost(a) - cost(b));
  if (drinks.length && left >= cost(drinks[0]) * persons) { const d = drinks.filter((x) => cost(x) * persons <= left).pop()!; for (let i = 0; i < persons; i++) add(d); }
  const total = Math.round((budget - left) * 100) / 100;
  return { items: [...items.values()], total, perPerson: Math.round((total / persons) * 100) / 100, persons };
}

export const rulesAssistant: AssistantProvider = {
  reply(query, s, seed = 0) {
    const u = parse(query);
    const notes: string[] = [];
    let pool = PRODUCTS.filter((p) => resolve(p, s).available);
    for (const k of u.include) pool = pool.filter((p) => TERMS[k].test(text(p)));
    for (const e of u.exclude) {
      const re = TERMS[e] ?? new RegExp(e.replace(/[^a-z]/g, ''));
      pool = pool.filter((p) => !re.test(text(p)));
    }
    if (u.exclude.length) notes.push(`Am exclus preparatele care menționează „${u.exclude.join('”, „')}” în descrierea din meniu. Pentru alergii, confirmă cu restaurantul.`);
    if (u.vegetarian) { pool = pool.filter((p) => !MEAT.test(text(p))); notes.push('Fără carne sau pește în descriere — verifică ingredientele complete cu restaurantul.'); }
    if (u.mood && u.mood !== 'surpriza') { const ids = new Set(forMood(u.mood, s).map((p) => p.id)); const f = pool.filter((p) => ids.has(p.id)); if (f.length) pool = f; }
    const understood = { persons: u.persons, budget: u.budget, include: u.include, exclude: u.exclude, mood: u.mood };

    if (u.persons && u.budget) {
      const bundle = composeMeal(u.persons, u.budget, pool, s, seed);
      if (bundle) return { text: `O masă pentru ${u.persons} ${u.persons === 1 ? 'persoană' : 'persoane'} în ${lei(u.budget)}: ${lei(bundle.total)} în total, cam ${lei(bundle.perPerson)} de persoană${s?.ordering.packagingFees !== false ? ', ambalaj inclus' : ''}.`, products: bundle.items.map((i) => i.product), bundle, notes, understood };
      const min = Math.min(...pool.filter((p) => MAIN_CATS.has(p.cat)).map((p) => priceOf(p, s).price));
      return { text: `Cu ${lei(u.budget)} pentru ${u.persons} persoane nu iese câte un fel principal de fiecare. Cel mai accesibil fel principal din selecție este ${lei(min)}.`, products: pool.filter((p) => MAIN_CATS.has(p.cat)).sort((a, b) => priceOf(a, s).price - priceOf(b, s).price).slice(0, 6), notes, understood };
    }
    if (u.budget) {
      pool = pool.filter((p) => priceOf(p, s).price <= u.budget! && !DRINK_CATS.has(p.cat) && p.cat !== 'sosuri');
      const mains = pool.filter((p) => MAIN_CATS.has(p.cat));
      const list = (mains.length ? mains : pool).sort((a, b) => score(b) - score(a) || priceOf(b, s).price - priceOf(a, s).price);
      return { text: list.length ? `${list.length} preparate până în ${lei(u.budget)}${u.include.length ? ` cu ${u.include.join(', ')}` : ''}.` : `Nu am găsit nimic până în ${lei(u.budget)} cu aceste criterii.`, products: rot(list, seed * 4).slice(0, 12), notes, understood };
    }
    if (u.mood === 'surpriza' && !u.include.length) {
      const list = forMood('surpriza', s).filter((p) => pool.includes(p));
      const pick = list[(Math.floor(Math.random() * list.length) + seed) % list.length];
      return { text: 'Alegerea mea pentru tine:', products: pick ? [pick] : [], notes, understood };
    }
    const hasCriteria = u.include.length || u.exclude.length || u.mood || u.vegetarian || u.persons;
    if (!hasCriteria) {
      // căutare liberă după cuvinte din denumire/descriere
      const words = norm(query).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
      const found = PRODUCTS.filter((p) => resolve(p, s).available && words.some((w) => text(p).includes(w)));
      if (found.length) return { text: `Am găsit ${found.length} ${found.length === 1 ? 'preparat' : 'preparate'} pentru „${query.trim()}”.`, products: found.sort((a, b) => score(b) - score(a)).slice(0, 12), notes, understood };
      return { text: 'Nu am găsit asta în meniu. Încearcă un ingredient, un buget sau numărul de persoane — de exemplu „ceva cu pui, fără ceapă” sau „suntem 3, buget 120 lei”.', products: [], notes, understood };
    }
    const mainsFirst = pool.sort((a, b) => Number(MAIN_CATS.has(b.cat)) - Number(MAIN_CATS.has(a.cat)) || score(b) - score(a));
    const parts = [u.mood ? MOOD_BY_ID[u.mood].why.toLowerCase() : '', u.include.length ? `cu ${u.include.join(', ')}` : '', u.exclude.length ? `fără ${u.exclude.join(', ')}` : ''].filter(Boolean).join(', ');
    return { text: mainsFirst.length ? `${mainsFirst.length} ${mainsFirst.length === 1 ? 'potrivire' : 'potriviri'}${parts ? ': ' + parts : ''}.` : 'Nimic din meniu nu se potrivește tuturor criteriilor. Încearcă să relaxezi unul dintre ele.', products: rot(mainsFirst, seed * 4).slice(0, 12), notes, understood };
  },
};
