'use client';

import { useEffect, useRef, useState } from 'react';
import { isNativeRuntime } from '@/lib/nativeRuntime';

const COPY_FEEDBACK_MS = 2500;

export interface CopyFeedbackMessages {
  copied: string;
  failed: string;
}

/**
 * Clipboard copy with per-button inline status. The status resets after 2.5 s;
 * a write that settles after unmount or after a newer copy click is ignored so
 * the feedback always describes the latest click.
 */
export function useCopyFeedback(messages: CopyFeedbackMessages) {
  const [status, setStatus] = useState<{ key: string; ok: boolean } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const copySeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function copyText(key: string, text: string) {
    const request = ++copySeqRef.current;
    let ok = true;
    try {
      if (isNativeRuntime()) {
        // WKWebView and some Android WebViews reject navigator.clipboard;
        // the Capacitor plugin writes through the native pasteboard instead.
        const { Clipboard } = await import('@capacitor/clipboard');
        await Clipboard.write({ string: text });
      } else {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      ok = false;
    }
    // Ignore a result that arrives after unmount or after a newer copy click.
    if (!mountedRef.current || request !== copySeqRef.current) return;
    setStatus({ key, ok });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setStatus(null);
    }, COPY_FEEDBACK_MS);
  }

  const statusText = (key: string): string =>
    status?.key === key ? (status.ok ? messages.copied : messages.failed) : '';

  return { copyText, statusText };
}
