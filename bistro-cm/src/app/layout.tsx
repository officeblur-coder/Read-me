import type { Metadata, Viewport } from 'next';
import './globals.css';
import { MENU_SOURCE } from '@/lib/menu';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Bistro CM Pandurilor — Comandă online în Târgu Mureș', template: '%s · Bistro CM Pandurilor' },
  description: 'Ce poftă ai astăzi? Pizza, schnitzel uriaș, street food, ciorbe și deserturi — comandă direct de la Bistro CM Pandurilor, Târgu Mureș. Livrare sau ridicare personală.',
  applicationName: 'Bistro CM',
  appleWebApp: { capable: true, title: 'Bistro CM', statusBarStyle: 'black-translucent' },
  openGraph: { type: 'website', locale: 'ro_RO', siteName: 'Bistro CM Pandurilor', title: 'Bistro CM Pandurilor — Ce poftă ai astăzi?', description: 'Tu alegi. Noi gătim. Pofta devine realitate.' },
  alternates: { canonical: '/' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#0b0908' }, { media: '(prefers-color-scheme: light)', color: '#f4eee5' }],
};

// tema se aplică înainte de prima vopsire (fără „flash”)
const themeScript = `try{var t=JSON.parse(localStorage.getItem('cm-store')||'{}').state?.theme;if(!t||t==='system')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a href="#continut" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">Sari la conținut</a>
        <div className="ambient" aria-hidden />
        {children}
        <span hidden data-menu-source={MENU_SOURCE.url} />
      </body>
    </html>
  );
}
