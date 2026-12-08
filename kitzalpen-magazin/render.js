const { chromium } = require('playwright');
const OUT = process.argv[2]; const HTML = process.argv[3] || 'magazin.html'; const PDF = process.argv[4] || 'kitzalpen-magazin-A5-druck.pdf';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 2 });
  const bad = []; p.on('requestfailed', (r) => bad.push(r.url()));
  await p.goto('file://' + __dirname + '/' + HTML, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: OUT + '/' + PDF, width: '154mm', height: '216mm', printBackground: true, preferCSSPageSize: true });
  const mm = 96 / 25.4; const pages = await p.$$('.page');
  await p.setViewportSize({ width: Math.round(154 * mm) + 20, height: 900 });
  for (const [i, el] of (HTML === 'magazin.html' ? pages : []).entries()) { await el.scrollIntoViewIfNeeded(); const bb = await el.boundingBox();
    await p.screenshot({ path: `${OUT}/mag-${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80, clip: { x: bb.x + 3 * mm, y: bb.y + 3 * mm, width: 148 * mm, height: 210 * mm }, fullPage: true }); }
  console.log('pages', pages.length, 'failed', bad.slice(0, 10)); await b.close();
})();
