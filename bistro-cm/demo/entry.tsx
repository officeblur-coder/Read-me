import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PRODUCTS } from '../src/lib/menu';
import { Storefront } from '../src/components/Storefront';
import { Tracker } from '../src/components/Tracker';
import { installMockApi } from './mock-api';
import { nav } from './next-navigation';

// fotografiile sunt publicate lângă pagină, la căi relative
for (const p of PRODUCTS) if (p.img) p.img = `menu/${p.id}-s.webp`;
window.confirm = () => true; // cadrul de previzualizare nu afișează dialoguri native
const settings = installMockApi();

function Note({ text }: { text: string }) {
  const [on, setOn] = useState(true);
  if (!on) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[74px] z-30 flex justify-center px-3">
      <p className="glass pointer-events-auto flex max-w-xl items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 text-[12.5px] leading-snug text-ink/80">
        <span><b className="text-ember">Demo.</b> {text}</span>
        <button onClick={() => setOn(false)} aria-label="Ascunde nota" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/10">×</button>
      </p>
    </div>
  );
}
function Privacy() {
  return <main className="mx-auto max-w-2xl px-5 py-12"><a href="/" className="btn-ghost text-sm">Înapoi la meniu</a><h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight">Confidențialitate</h1><p className="mt-4 text-ink/75">În versiunea demo nimic nu părăsește această pagină. Pagina completă de confidențialitate există în aplicația reală.</p></main>;
}
function App() {
  const [route, setRoute] = useState('/');
  useEffect(() => {
    const go = (url: string) => { setRoute(url); scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); };
    nav.go = go;
    const click = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest?.('a[href^="/"]') as HTMLAnchorElement | null; if (a) { e.preventDefault(); go(a.getAttribute('href')!); } };
    document.addEventListener('click', click); return () => document.removeEventListener('click', click);
  }, []);
  const m = route.match(/^\/comanda\/([^?]+)\?t=([^&]+)/);
  if (m) return <><Note text="Comanda nu ajunge la restaurant. Stările avansează automat, în circa 45 de secunde." /><Tracker key={m[1]} id={m[1]} token={decodeURIComponent(m[2])} /></>;
  if (route.startsWith('/confidentialitate')) return <Privacy />;
  return <><Note text="Meniu și prețuri reale; comenzile sunt simulate și nu ajung la restaurant." /><Storefront initial={settings} /></>;
}
createRoot(document.getElementById('app')!).render(<App />);
