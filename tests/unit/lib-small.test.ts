import { afterEach, describe, expect, it, vi } from 'vitest';
import { SWEDISH_CITIES } from '../../lib/cities';
import {
  COMMUNITY_GUIDELINES_VERSION,
  REPORT_REASON_LABELS,
} from '../../lib/guidelines';
import {
  AVATAR_PLACEHOLDER,
  EVENT_PLACEHOLDER,
  avatarImage,
  canOptimizeImage,
  eventImageSrc,
  hasCustomEventImage,
} from '../../lib/images';
import {
  formatDistance,
  formatLocation,
  formatPlanWhenAndLocation,
} from '../../lib/location';
import { REDACTED, scrubClientEvent } from '../../lib/sentryScrub';

const sentryInit = vi.hoisted(() => vi.fn());
vi.mock('@sentry/nextjs', () => ({ init: sentryInit }));

describe('cities', () => {
  it('is the controlled 30-city list with no duplicates', () => {
    expect(SWEDISH_CITIES).toHaveLength(30);
    expect(new Set(SWEDISH_CITIES).size).toBe(30);
    expect(SWEDISH_CITIES).toContain('Stockholm');
    expect(SWEDISH_CITIES).toContain('Visby');
  });
});

describe('guidelines', () => {
  it('mirrors the backend version', () => {
    expect(COMMUNITY_GUIDELINES_VERSION).toBe('2026-12-01');
  });

  it('labels every backend report reason in three languages', () => {
    expect(Object.keys(REPORT_REASON_LABELS).sort()).toEqual([
      'FAKE_PROFILE',
      'HARASSMENT',
      'INAPPROPRIATE_CONTENT',
      'OTHER',
      'SAFETY_RISK',
      'SPAM',
    ]);
    for (const labels of Object.values(REPORT_REASON_LABELS)) {
      expect(labels.fa).toBeTruthy();
      expect(labels.sv).toBeTruthy();
      expect(labels.en).toBeTruthy();
    }
  });
});

describe('canOptimizeImage', () => {
  it('allows local, inline and configured remote images', () => {
    expect(canOptimizeImage(undefined)).toBe(true);
    expect(canOptimizeImage(null)).toBe(true);
    expect(canOptimizeImage('/assets/a.jpg')).toBe(true);
    expect(canOptimizeImage('data:image/png;base64,abc')).toBe(true);
    expect(canOptimizeImage('blob:https://example.test/1')).toBe(true);
    expect(canOptimizeImage('https://images.unsplash.com/photo.jpg')).toBe(true);
    expect(canOptimizeImage('https://plus.unsplash.com/photo.jpg')).toBe(true);
  });

  it('leaves unconfigured or malformed URLs unoptimized', () => {
    expect(canOptimizeImage('https://example.test/photo.jpg')).toBe(false);
    expect(canOptimizeImage('not a url')).toBe(false);
    expect(canOptimizeImage('https://images.unsplash.com.evil.test/x')).toBe(false);
  });
});

describe('avatarImage', () => {
  it('falls back to the placeholder and flags off-host avatars unoptimized', () => {
    expect(avatarImage(undefined)).toEqual({ src: AVATAR_PLACEHOLDER, unoptimized: false });
    expect(avatarImage('')).toEqual({ src: AVATAR_PLACEHOLDER, unoptimized: false });
    expect(avatarImage('/assets/images/avatar-placeholder.png')).toEqual({
      src: '/assets/images/avatar-placeholder.png',
      unoptimized: false,
    });
    expect(avatarImage('https://images.unsplash.com/photo.jpg')).toEqual({
      src: 'https://images.unsplash.com/photo.jpg',
      unoptimized: false,
    });
    expect(avatarImage('https://attacker.example/a.png')).toEqual({
      src: 'https://attacker.example/a.png',
      unoptimized: true,
    });
    expect(avatarImage('not a url')).toEqual({ src: 'not a url', unoptimized: true });
  });
});

describe('event image helpers', () => {
  it('falls back to the local placeholder when no cover is supplied', () => {
    expect(EVENT_PLACEHOLDER).toBe('/assets/images/event-placeholder.png');
    expect(eventImageSrc()).toBe(EVENT_PLACEHOLDER);
    expect(eventImageSrc(null)).toBe(EVENT_PLACEHOLDER);
    expect(eventImageSrc('   ')).toBe(EVENT_PLACEHOLDER);
    expect(eventImageSrc('  https://cdn.example.test/cover.jpg ')).toBe(
      'https://cdn.example.test/cover.jpg'
    );
  });

  it('treats only a real cover URL as a custom image', () => {
    expect(hasCustomEventImage()).toBe(false);
    expect(hasCustomEventImage(null)).toBe(false);
    expect(hasCustomEventImage('  ')).toBe(false);
    expect(hasCustomEventImage(` ${EVENT_PLACEHOLDER} `)).toBe(false);
    expect(hasCustomEventImage('https://cdn.example.test/cover.jpg')).toBe(true);
  });
});

describe('formatDistance', () => {
  it('returns null for missing or non-finite distances', () => {
    expect(formatDistance(null, 'en')).toBeNull();
    expect(formatDistance(undefined, 'en')).toBeNull();
    expect(formatDistance(Number.NaN, 'en')).toBeNull();
    expect(formatDistance(Number.POSITIVE_INFINITY, 'en')).toBeNull();
  });

  it('says same city under one kilometre', () => {
    expect(formatDistance(0, 'en')).toEqual({ value: 'Same city', suffix: '' });
    expect(formatDistance(0.99, 'sv')).toEqual({ value: 'Samma stad', suffix: '' });
    expect(formatDistance(0.5, 'fa')).toEqual({ value: 'همین شهر', suffix: '' });
  });

  it('renders kilometres with the localized suffix', () => {
    expect(formatDistance(12, 'en')).toEqual({ value: '12 km', suffix: 'away' });
    expect(formatDistance(1, 'sv')).toEqual({ value: '1 km', suffix: 'bort' });
    expect(formatDistance(3, 'fa')!.value).toContain('3');
  });
});

describe('formatLocation', () => {
  it('joins a venue and city without repeating the city', () => {
    expect(formatLocation('Kafé Kaka', 'Stockholm', 'en')).toBe('Kafé Kaka, Stockholm');
    expect(formatLocation('Stockholm', 'Stockholm', 'en')).toBe('Stockholm');
    expect(formatLocation('Södermalm, Stockholm', 'Stockholm', 'en')).toBe(
      'Södermalm, Stockholm'
    );
  });

  it('trims and never leaves a dangling separator', () => {
    expect(formatLocation('  Kafé Kaka ', '  ', 'en')).toBe('Kafé Kaka');
    expect(formatLocation(null, ' Malmö ', 'en')).toBe('Malmö');
    expect(formatLocation('', '', 'en')).toBe('Location not specified');
    expect(formatLocation(null, null, 'sv')).toBe('Plats ej angiven');
    expect(formatLocation(undefined, undefined, 'fa')).toBe('مکان نامشخص');
  });
});

describe('formatPlanWhenAndLocation', () => {
  it('joins when and where with a middle dot', () => {
    expect(formatPlanWhenAndLocation('Tomorrow 18:00', 'Malmö', 'en')).toBe(
      'Tomorrow 18:00 · Malmö'
    );
  });

  it('keeps a single part instead of a dangling separator', () => {
    expect(formatPlanWhenAndLocation('Tomorrow', null, 'en')).toBe('Tomorrow · Location not specified');
    expect(formatPlanWhenAndLocation('', 'Malmö', 'en')).toBe('Malmö');
    expect(formatPlanWhenAndLocation(null, null, 'en')).toBe('Location not specified');
  });

  it('localizes the stored plan time but leaves free text alone', () => {
    expect(formatPlanWhenAndLocation('This weekend', 'Malmö', 'sv')).toBe('I helgen · Malmö');
    expect(formatPlanWhenAndLocation('Next week', 'Malmö', 'fa')).toBe(
      'هفته آینده · Malmö'
    );
    expect(formatPlanWhenAndLocation('Friday 18:00', null, 'sv')).toBe(
      'Friday 18:00 · Plats ej angiven'
    );
  });
});

describe('scrubClientEvent', () => {
  it('drops request payloads, credentials and the query string', () => {
    const event = scrubClientEvent({
      request: {
        data: { password: 'secret' },
        cookies: { session: 'x' },
        headers: { authorization: 'Bearer x' },
        query_string: 'token=secret',
        url: 'https://web.example.test/reset?token=secret',
      },
    });
    expect(event.request).toEqual({ url: 'https://web.example.test/reset' });
  });

  it('drops breadcrumbs, extra, contexts, user and logentry', () => {
    const event = scrubClientEvent({
      breadcrumbs: [{ message: 'secret' }],
      extra: { secret: true },
      contexts: { request: { secret: true } },
      user: { email: 'a@example.test' },
      logentry: { message: 'secret' },
    } as Parameters<typeof scrubClientEvent>[0]);
    expect(event).toEqual({});
  });

  it('keeps only the allowlisted web-vital message', () => {
    expect(scrubClientEvent({ message: 'web-vital-budget-exceeded' }).message).toBe(
      'web-vital-budget-exceeded'
    );
    expect(scrubClientEvent({ message: 'a@example.test failed' }).message).toBeUndefined();
    expect(scrubClientEvent({ message: 42 as unknown as string }).message).toBeUndefined();
  });

  it('redacts exception messages and stack frame context', () => {
    const event = scrubClientEvent({
      exception: {
        values: [
          {
            value: 'token secret',
            stacktrace: {
              frames: [
                {
                  vars: { password: 'x' },
                  context_line: 'secret',
                  pre_context: ['secret'],
                  post_context: ['secret'],
                },
                {},
              ],
            },
          },
          {},
        ],
      },
    });
    expect(event.exception?.values?.[0].value).toBe(REDACTED);
    expect(event.exception?.values?.[0].stacktrace?.frames?.[0]).toEqual({});
    expect(event.exception?.values?.[1]).toEqual({});
  });

  it('handles an absent request and an unparsable URL', () => {
    expect(scrubClientEvent({})).toEqual({});
    const event = scrubClientEvent({ request: { url: 'not a url' } });
    expect(event.request?.url).toBeUndefined();
    const withoutUrl = scrubClientEvent({ request: { data: { password: 'x' } } });
    expect(withoutUrl.request).toEqual({});
  });
});

describe('client Sentry optional environment', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('initializes with undefined environment and release when unset', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://key@sentry.example/1');
    vi.stubEnv('NEXT_PUBLIC_SENTRY_ENVIRONMENT', '');
    vi.stubEnv('NEXT_PUBLIC_SENTRY_RELEASE', '');
    const sentryModule = await import('../../lib/sentry');
    expect(sentryModule.clientErrorTrackingEnabled).toBe(true);
    sentryModule.initClientSentry();
    await vi.waitFor(() => expect(sentryInit).toHaveBeenCalledTimes(1));
    expect(sentryInit).toHaveBeenCalledWith(
      expect.objectContaining({ environment: undefined, release: undefined })
    );
  });
});
