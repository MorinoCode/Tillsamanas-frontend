import type { MetadataRoute } from 'next';

/**
 * Web app manifest. It gives mobile browsers the app name, theme colours and
 * the raster icons generated from the brand mark, so an "Add to home screen"
 * install shows the same brand as the favicon in search results.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Tillsamanas — تیل‌ساماناس',
    short_name: 'Tillsamanas',
    description:
      'Iranian community and events in Sweden · دورهمی و ایونت‌های ایرانیان سوئد',
    start_url: '/',
    display: 'standalone',
    background_color: '#F2F1E7',
    theme_color: '#F2F1E7',
    categories: ['social', 'lifestyle'],
    icons: [
      {
        src: '/assets/images/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/assets/images/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
