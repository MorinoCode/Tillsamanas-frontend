import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseRetryAfter, RateLimitTracker } from '@/lib/api-client/rateLimit';
import { parsedTransport } from '@/lib/api-client/transportPolicy';

describe('rateLimit helpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('parses numeric, HTTP-date, missing, and out-of-range Retry-After headers', () => {
    const now = Date.UTC(2026, 5, 1, 12, 0, 0);
    expect(parseRetryAfter(null, now)).toBe(30);
    expect(parseRetryAfter('0', now)).toBe(1);
    expect(parseRetryAfter('12.2', now)).toBe(13);
    expect(parseRetryAfter('999', now)).toBe(300);
    expect(parseRetryAfter('not-a-date', now)).toBe(30);

    const in45s = new Date(now + 45_000).toUTCString();
    expect(parseRetryAfter(in45s, now)).toBe(45);
  });

  it('tracks endpoint-scoped rate limits, clears on matching path, and auto-expires', () => {
    vi.useFakeTimers();
    const tracker = new RateLimitTracker();
    const observed: Array<number | null> = [];
    const unsubscribe = tracker.subscribe((limit) => {
      observed.push(limit ? limit.retryAfterSeconds : null);
    });

    expect(observed).toEqual([null]);
    tracker.report('/events?city=Stockholm', '5');
    expect(tracker.isLimited('/events?city=Malmo')).toBe(true);
    expect(tracker.isLimited('/users/nearby')).toBe(false);
    expect(observed).toEqual([null, 5]);

    // Clearing an unrelated endpoint must not clear the blocked endpoint.
    tracker.clear('/users/nearby');
    expect(tracker.isLimited('/events')).toBe(true);

    // Expiry clears automatically.
    vi.advanceTimersByTime(5_000);
    expect(tracker.isLimited('/events')).toBe(false);
    expect(observed).toEqual([null, 5, null]);

    // Unsubscribed listener stops receiving updates.
    unsubscribe();
    tracker.report('/events', '10');
    expect(observed).toEqual([null, 5, null]);
    tracker.clear('/events');
    expect(tracker.isLimited('/events')).toBe(false);
  });
});

describe('parsedTransport', () => {
  it('normalizes valid refresh transport values and rejects unknown ones', () => {
    expect(parsedTransport('cookie')).toBe('cookie');
    expect(parsedTransport(' BODY ')).toBe('body');
    expect(parsedTransport('header')).toBeNull();
    expect(parsedTransport(undefined)).toBeNull();
  });
});
