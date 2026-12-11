'use client';

/**
 * Browser error tracking, deliberately minimal.
 *
 * The DSN is read at build time. When it is empty (the default for local,
 * preview and CI) `clientErrorTrackingEnabled` is false and the SDK is never
 * imported: no Sentry chunk is fetched and the page makes no external request.
 * When a DSN is present the SDK is imported lazily, traces stay off, and only
 * errors plus Core Web Vitals that exceed the "good" budget are reported.
 */
import { scrubClientEvent } from './sentryScrub';

const DSN = (process.env.NEXT_PUBLIC_SENTRY_DSN || '').trim();

export const clientErrorTrackingEnabled = DSN.length > 0;

type SentryClient = typeof import('@sentry/nextjs');

let initialized = false;
let loadPromise: Promise<SentryClient> | null = null;

function loadSentry(): Promise<SentryClient> {
  if (!loadPromise) {
    const attempt = import('@sentry/nextjs').then((module) => {
      /* v8 ignore else -- a successful import is cached in loadPromise */
      if (!initialized) {
        module.init({
          dsn: DSN,
          environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || undefined,
          release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,
          // Error tracking only. Product analytics and tracing are opt-in
          // later, after the event model and privacy review exist.
          tracesSampleRate: 0,
          // `sendDefaultPii` defaults to false; the beforeSend scrub below is
          // still explicit because request metadata is the risky part here.
          beforeSend(event) {
            // Same policy as the server scrubber, pinned by test:sentry.
            return scrubClientEvent(event);
          },
        });
        initialized = true;
      }
      return module;
    });
    // A failed chunk load must not disable telemetry until the next page load:
    // clear the cache so a later error can retry once the network recovers.
    loadPromise = attempt.catch((error) => {
      loadPromise = null;
      throw error;
    });
  }
  return loadPromise;
}

/** Called once when the app mounts; a no-op without a DSN. */
export function initClientSentry(): void {
  if (!clientErrorTrackingEnabled || typeof window === 'undefined') return;
  void loadSentry().catch(() => undefined);
}

/**
 * Error boundaries call this. It initialises on demand so an early render
 * failure is not lost just because it happened before the mount effect.
 */
export function captureClientException(error: unknown): void {
  if (!clientErrorTrackingEnabled || typeof window === 'undefined') return;
  void loadSentry()
    .then((module) => module.captureException(error))
    .catch(() => undefined);
}

/**
 * Core Web Vitals budgets: the boundary between "good" and "needs
 * improvement" at the 75th percentile. Only a breach is sent, so a healthy
 * page adds no telemetry events at all.
 */
const VITAL_BUDGET: Record<string, number> = {
  LCP: 2_500,
  INP: 200,
  CLS: 0.1,
};

export function reportWebVital(metric: {
  name: string;
  value: number;
  id?: string;
}): void {
  if (!clientErrorTrackingEnabled) return;
  const budget = VITAL_BUDGET[metric.name];
  if (budget === undefined || !Number.isFinite(metric.value) || metric.value <= budget) {
    return;
  }
  void loadSentry()
    .then((module) => {
      module.captureEvent({
        message: 'web-vital-budget-exceeded',
        level: 'warning',
        tags: {
          // Tags are indexed. The per-measurement id is unique and would be an
          // unbounded tag; metric name and the value itself are enough.
          metric: metric.name,
        },
        measurements: {
          [metric.name]: {
            value: metric.value,
            unit: metric.name === 'CLS' ? 'none' : 'millisecond',
          },
        },
      });
    })
    .catch(() => undefined);
}
