'use client';

import { useState, useSyncExternalStore } from 'react';
import { ArrowUpRight } from '@/components/icons';
import { shareChannelUrl, type EventShareLabels } from '@/lib/eventShare';
import type { Language } from '@/lib/i18n';
import { isNativeRuntime } from '@/lib/nativeRuntime';
import { isShareCancel } from '@/lib/nativeShare';

const subscribeNoop = () => () => {};
const canShareOnServer = () => false;
const canShareInBrowser = () =>
  isNativeRuntime() ||
  (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

/**
 * Native share button shown when the browser has the Web Share API or the page
 * runs inside the Capacitor app. The app uses `@capacitor/share` so iOS and
 * Android show their system share sheet even when the WebView has no Web Share
 * API; the plugin chunk is imported only inside the native runtime. The sheet
 * gets the localized title and a channel-marked page URL; copy and channel
 * links remain the fallback.
 */
export function EventShareNative({
  lang,
  title,
  url,
  labels,
}: {
  lang: Language;
  title: string;
  url: string;
  labels: EventShareLabels;
}) {
  const supported = useSyncExternalStore(subscribeNoop, canShareInBrowser, canShareOnServer);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!supported) return null;

  async function handleShare() {
    setMessage('');
    setBusy(true);
    const target = shareChannelUrl('native', url);
    try {
      if (isNativeRuntime()) {
        const { Share } = await import('@capacitor/share');
        await Share.share({ title, url: target, dialogTitle: labels.title });
      } else {
        await navigator.share({ title, url: target });
      }
    } catch (error) {
      if (isShareCancel(error)) return;
      setMessage(labels.shareFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          void handleShare();
        }}
        disabled={busy}
        lang={lang}
        className="btn-ghost min-h-11 shrink-0 justify-center px-4 py-2 text-xs"
      >
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{labels.share}</span>
      </button>
      {message ? (
        <span role="status" aria-live="polite" className="min-w-0 text-xs font-semibold text-ink/70">
          {message}
        </span>
      ) : null}
    </span>
  );
}
