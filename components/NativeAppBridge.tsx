'use client';

import { useEffect } from 'react';
import { claimLaunchUrl, openAppLink } from '@/lib/deepLink';
import { isNativeRuntime } from '@/lib/nativeRuntime';

/**
 * Let the web UI consume Android Back first. The shared Modal shell calls
 * preventDefault() when it closes the top dialog; dialogs without an Escape
 * handler (onboarding, guidelines consent) stay in place instead of letting
 * Back navigate behind them or close the app.
 */
function overlayConsumesBack(): boolean {
  const escape = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(escape);
  return (
    escape.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"]') !== null
  );
}

interface ListenerHandle {
  remove: () => Promise<void>;
}

/**
 * Native shell behaviour for the Capacitor app:
 *
 * - Android hardware Back: `@capacitor/app` consumes the system event as soon
 *   as a JavaScript listener exists, so this listener provides every outcome in
 *   order: close the top overlay, step back through the web history, or close
 *   the app when the WebView has no entry left.
 * - Universal Links / App Links: links that launched the app (cold start, once
 *   per WebView session) or arrived while it was open load their same-origin
 *   page inside the WebView.
 *
 * Listeners are registered one at a time so a partial plugin failure removes
 * whatever was already registered. A normal browser never loads the Capacitor
 * chunk and registers no listener.
 */
export function NativeAppBridge() {
  useEffect(() => {
    if (!isNativeRuntime()) return;
    let cancelled = false;
    let back: ListenerHandle | null = null;
    let links: ListenerHandle | null = null;

    const removeListeners = () => {
      if (back) void back.remove();
      if (links) void links.remove();
      back = null;
      links = null;
    };

    void import('@capacitor/app')
      .then(async ({ App }) => {
        const backHandle = await App.addListener('backButton', ({ canGoBack }) => {
          if (overlayConsumesBack()) return;
          if (canGoBack) {
            window.history.back();
          } else {
            void App.exitApp();
          }
        });
        if (cancelled) {
          void backHandle.remove();
          return;
        }
        back = backHandle;

        const linkHandle = await App.addListener('appUrlOpen', ({ url }) => openAppLink(url));
        if (cancelled) {
          void linkHandle.remove();
          return;
        }
        links = linkHandle;

        const launch = await App.getLaunchUrl();
        if (cancelled) return;
        if (launch && claimLaunchUrl(launch.url)) openAppLink(launch.url);
      })
      .catch(() => {
        removeListeners();
      });

    return () => {
      cancelled = true;
      removeListeners();
    };
  }, []);

  return null;
}
