'use client';

import { useEffect } from 'react';
import { useReportWebVitals } from 'next/web-vitals';
import { initClientSentry, reportWebVital } from '@/lib/sentry';

/**
 * Mounted once inside the document body (see AppShell), so every root layout
 * gets identical behaviour. Without NEXT_PUBLIC_SENTRY_DSN this renders
 * nothing and loads no SDK code; see lib/sentry.ts for the budget rules.
 */
export function Telemetry() {
  useEffect(() => {
    initClientSentry();
  }, []);

  useReportWebVitals((metric) => {
    reportWebVital(metric);
  });

  return null;
}
