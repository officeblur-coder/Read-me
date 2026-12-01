// Construiește src/data/menu.json + public/menu/*.webp din exportul brut al meniului.
// Utilizare: node scripts/build-menu.mjs <menu-brut.json> <director-imagini>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [rawPath, imgDir] = process.argv.slice(2);
const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));

const CAT_TITLES = {
  'NOUTATI': 'Noutăți', 'SALATE FRESH': 'Salate fresh', 'GUSTARI': 'Gustări', 'CIORBE': 'Ciorbe',
  'SCHNITZEL URIAS': 'Schnitzel uriaș', 'SPECIALITATILE BUCATARULUI': 'Specialitățile bucătarului',
  'STREET FOOD': 'Street food', 'PREPARATE DIN PUI': 'Preparate din pui', 'PREPARATE DIN PORC': 'Preparate din porc',
  'PESTE': 'Pește', 'PASTE': 'Paste', 'CRISPY BOX': 'Crispy Box', 'PIZZA Ø 32CM': 'Pizza Ø 32 cm', 'PALANET': 'Palaneț',
  'GARNITURI': 'Garnituri', 'SOSURI': 'Sosuri', 'SALATE SI MURATURI': 'Salate și murături', 'DESERT': 'Desert',
  'BAUTURI': 'Băuturi', 'BERE': 'Bere',
};
const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/Ø/g, 'o').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const groups = {};
const products = {};
const categories = [];
const best = new Set();

for (const c of raw.categories) {
  if (c.title === 'Promoții') continue; // promoții specifice platformei sursă — nu se preiau
  if (c.title === 'Cele mai vândute') { c.items.forEach((p) => best.add(p.id)); continue; }
  const cat = { id: slugify(CAT_TITLES[c.title] ?? c.title), title: CAT_TITLES[c.title] ?? c.title, productIds: [] };
  for (const p of c.items) {
    if (products[p.id]) continue; // produsul aparține primei categorii în care apare
    const m = (p.description ?? '').match(/^(.*?)\s*-\s*([\d.,]+\s?(?:g|gr|kg|ml|l|buc\.?))\s*$/i);
    const desc = (m ? m[1] : p.description ?? '').trim();
    const weight = m ? m[2].replace(/\s+/g, '') : null;
    let grams = null;
    if (weight) { const n = parseFloat(weight.replace(',', '.')); grams = /kg|(?<!m)l$/i.test(weight) ? n * 1000 : /g|ml/i.test(weight) ? n : null; }
    let packaging = null; const groupIds = [];
    for (const g of p.attributeGroups ?? []) {
      if (g.min === 1 && g.max === 1 && g.attributes.length === 1) { packaging = { name: g.attributes[0].name, price: g.attributes[0].priceImpact }; continue; }
      const gid = String(g.id);
      groups[gid] = { id: gid, name: g.name, min: g.min, max: g.max, options: g.attributes.map((a) => ({ id: String(a.id), name: a.name, price: a.priceImpact })) };
      groupIds.push(gid);
    }
    products[p.id] = { id: String(p.id), slug: slugify(p.name), name: p.name.replace(/\s+/g, ' ').trim(), desc, weight, grams, price: p.price, cat: cat.id, img: null, tone: null, groupIds, packaging };
    cat.productIds.push(String(p.id));
  }
  if (cat.productIds.length) categories.push(cat);
}
for (const id of best) if (products[id]) products[id].best = true;

// imagini reale → webp optimizat (două dimensiuni) + ton dominant pentru placeholder
for (const p of Object.values(products)) {
  const src = path.join(imgDir, `${p.id}.bin`);
  if (!fs.existsSync(src)) continue;
  const img = sharp(src).rotate();
  await img.clone().resize({ width: 1100, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`public/menu/${p.id}.webp`);
  await img.clone().resize({ width: 520, withoutEnlargement: true }).webp({ quality: 70 }).toFile(`public/menu/${p.id}-s.webp`);
  const { dominant } = await img.stats();
  const meta = await img.metadata();
  p.img = `/menu/${p.id}`;
  p.ratio = +(meta.width / meta.height).toFixed(3);
  p.tone = `rgb(${dominant.r},${dominant.g},${dominant.b})`;
}
const cover = path.join(imgDir, 'cover.bin');
if (fs.existsSync(cover)) await sharp(cover).resize({ width: 1600 }).webp({ quality: 72 }).toFile('public/cover.webp');

const out = { source: 'glovoapp.com/ro/ro/targu-mures/stores/bistro-cm-tgm', extractedAt: new Date().toISOString().slice(0, 10), categories, products: Object.values(products), groups };
fs.writeFileSync('src/data/menu.json', JSON.stringify(out));
console.log(categories.map((c) => `${c.title}:${c.productIds.length}`).join(' | '));
console.log('produse', out.products.length, 'cu foto', out.products.filter((p) => p.img).length, 'grupuri', Object.keys(groups).length, 'fara gramaj', out.products.filter((p) => !p.weight).map((p) => p.name).join('; '));
