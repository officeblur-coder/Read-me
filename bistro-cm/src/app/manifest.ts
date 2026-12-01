import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bistro CM Pandurilor', short_name: 'Bistro CM', description: 'Comandă online de la Bistro CM Pandurilor, Târgu Mureș.',
    start_url: '/?src=pwa', scope: '/', display: 'standalone', orientation: 'portrait', lang: 'ro', background_color: '#0b0908', theme_color: '#0b0908', categories: ['food'],
    icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  };
}
