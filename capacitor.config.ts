import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor shell for the Tillsamanas iOS and Android apps.
 *
 * The web client is a Next.js server application (SSR, ISR, middleware, route
 * handlers and the image optimizer), so it cannot be exported as a static
 * bundle. The native shell therefore loads the deployed HTTPS site inside the
 * Capacitor WebView; deploy a web change once and every installed app picks it
 * up. `server.url` is a deliberate choice for this architecture, not a
 * development-only live-reload setting.
 *
 * Override the target for staging or a local dev server:
 *   CAPACITOR_SERVER_URL=https://staging.tillsamanas.se npm run mobile:sync
 * Android emulators reach the host machine at http://10.0.2.2:3344.
 *
 * `appId` is the store identity. Change it before the first store submission
 * (it is baked into android/ and ios/) if the final bundle id differs.
 */
const serverUrl = (
  process.env.CAPACITOR_SERVER_URL || 'https://tillsamanas.se'
).replace(/\/+$/, '');
const cleartext = serverUrl.startsWith('http://');

const config: CapacitorConfig = {
  appId: 'se.tillsamanas.app',
  appName: 'Tillsamanas',
  // Required by the Capacitor CLI; only used for the offline error page while
  // the app loads the live site above.
  webDir: 'capacitor/www',
  server: {
    url: serverUrl,
    // Only a local dev server may use HTTP; production stays HTTPS-only.
    cleartext,
    errorPath: 'offline.html',
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // The site already uses viewport-fit=cover and env(safe-area-inset-*).
    // `native` pads older Android WebViews itself and lets WebView >= 140
    // apply the page's insets (edge-to-edge on Android 15+).
    SystemBars: {
      insetsHandling: 'native',
    },
  },
};

export default config;
