// Construiește varianta demo, fără server: un singur index.html (CSS + JS incluse) și fotografiile alăturate.
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const out = process.argv[2] ?? 'demo/dist';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'menu'), { recursive: true });
const css0 = fs.readFileSync('src/app/globals.css', 'utf8').split('\n').filter((l) => !l.startsWith("@import '@fontsource")).join('\n');
fs.writeFileSync(path.join(out, 'in.css'), css0);
execSync(`npx tailwindcss -i ${out}/in.css -o ${out}/app.css --minify -c demo/tailwind.config.ts`, { stdio: 'inherit' });
const css = fs.readFileSync(path.join(out, 'app.css'), 'utf8').replaceAll('Bricolage Grotesque Variable', 'Bricolage Grotesque').replaceAll('Geist Variable', 'Geist');
const r = await build({
  entryPoints: ['demo/entry.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_DEMO': '"1"', 'process.env.NEXT_PUBLIC_GA4_ID': 'undefined', 'process.env.NEXT_PUBLIC_GTM_ID': 'undefined', 'process.env.NEXT_PUBLIC_META_PIXEL_ID': 'undefined', 'process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID': 'undefined' },
  alias: { '@': path.resolve('src'), 'next/navigation': path.resolve('demo/next-navigation.ts') }, loader: { '.json': 'json' }, legalComments: 'none',
});
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = `<title>Bistro CM Pandurilor</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Geist:wght@400..700&family=Instrument+Serif:ital@1&display=swap">
<style>${css}</style>
<div class="ambient" aria-hidden="true"></div>
<div id="app"></div>
<script>try{document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}catch(e){}</script>
<script>${js}</script>
`;
fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of fs.readdirSync('public/menu')) if (f.endsWith('-s.webp')) fs.copyFileSync(`public/menu/${f}`, path.join(out, 'menu', f));
fs.rmSync(path.join(out, 'in.css')); fs.rmSync(path.join(out, 'app.css'));
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB', 'imagini', fs.readdirSync(path.join(out, 'menu')).length);
