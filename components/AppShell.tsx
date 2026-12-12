import React from 'react';
import { AppProvider } from '@/context/AppContext';
import { Navbar } from '@/components/Navbar';
import { MobileNav } from '@/components/MobileNav';
import { getInitialEvents } from '@/lib/serverApi';
import { Telemetry } from '@/components/Telemetry';
import { DICTIONARY, type Language } from '@/lib/i18n';

/**
 * Everything inside `<html>`: the document body, the skip link, the shared
 * provider and the chrome every screen sits in.
 *
 * It lives here instead of a single root layout because each language has its
 * own root layout — that is the only way `<html lang dir>` can be correct in the
 * HTML the server sends, rather than being patched by a script on the client.
 */
export async function AppShell({
  children,
  lang,
}: {
  children: React.ReactNode;
  lang: Language;
}) {
  // Events are shared by every route through AppContext; fetch them once on the
  // server so the first paint (and the events page) never needs a client fetch.
  const initialEvents = await getInitialEvents();

  return (
    <body className="bg-paper text-ink antialiased min-h-screen flex flex-col selection:bg-saffron selection:text-ink">
      <Telemetry />
      <a href="#main-content" className="skip-link">
        {DICTIONARY[lang].skipToContent}
      </a>
      <AppProvider initialEvents={initialEvents}>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex-1 pb-16 lg:pb-0">
          {children}
        </main>
        <MobileNav />
      </AppProvider>
    </body>
  );
}

export function fontPreloads() {
  return (
    <>
      {/* The preloaded faces are the ones the first viewport actually paints
          (body copy + the hero headline); the browser would otherwise only
          discover them after CSS parsing. */}
      <link
        rel="preload"
        href="/assets/fonts/Vazirmatn-Regular.woff2"
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
      <link
        rel="preload"
        href="/assets/fonts/Vazirmatn-Bold.woff2"
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
    </>
  );
}