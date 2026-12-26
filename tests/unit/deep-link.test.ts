import { afterEach, describe, expect, it, vi } from 'vitest';
import { appLinkPath, claimLaunchUrl, openAppLink } from '@/lib/deepLink';

function captureLinkClicks(): string[] {
  const hrefs: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    hrefs.push(this.getAttribute('href') ?? '');
  });
  return hrefs;
}

describe('appLinkPath', () => {
  const origin = window.location.origin;

  it('returns the same-origin path with query and hash', () => {
    expect(appLinkPath(` ${origin}/en/events/evt-1?from=push#details `)).toBe(
      '/en/events/evt-1?from=push#details'
    );
    expect(appLinkPath(`${origin}/sv/guides`)).toBe('/sv/guides');
  });

  it('ignores empty, malformed, external, protocol-relative and already-open links', () => {
    expect(appLinkPath(undefined)).toBeNull();
    expect(appLinkPath(null)).toBeNull();
    expect(appLinkPath('   ')).toBeNull();
    expect(appLinkPath('not a url')).toBeNull();
    expect(appLinkPath('https://example.test/events/evt-1')).toBeNull();
    expect(appLinkPath('mailto:hello@tillsamanas.se')).toBeNull();
    expect(appLinkPath(`${origin}//evil.example/events/evt-1`)).toBeNull();
    const current = `${origin}${window.location.pathname}${window.location.search}${window.location.hash}`;
    expect(appLinkPath(current)).toBeNull();
  });
});

describe('openAppLink', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('navigates through a same-origin anchor click', () => {
    const clicks = captureLinkClicks();
    openAppLink(`${window.location.origin}/en/events/evt-1?tab=info`);
    expect(clicks).toEqual(['/en/events/evt-1?tab=info']);
  });

  it('does not click for external, protocol-relative, malformed or already-open links', () => {
    const clicks = captureLinkClicks();
    openAppLink('https://example.test/events/evt-1');
    openAppLink(`${window.location.origin}//evil.example/events/evt-1`);
    openAppLink('not a url');
    openAppLink(undefined);
    expect(clicks).toEqual([]);
  });
});

describe('claimLaunchUrl', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('claims a launch URL once per WebView session', () => {
    expect(claimLaunchUrl(undefined)).toBe(false);
    expect(claimLaunchUrl('   ')).toBe(false);
    expect(claimLaunchUrl('https://tillsamanas.se/en/events/evt-1')).toBe(true);
    expect(claimLaunchUrl('https://tillsamanas.se/en/events/evt-1')).toBe(false);
    expect(claimLaunchUrl('https://tillsamanas.se/sv/guides')).toBe(true);
  });

  it('falls back to in-memory one-time handling when session storage is unavailable', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(claimLaunchUrl('https://tillsamanas.se/en/events/evt-storage-fallback')).toBe(true);
    expect(claimLaunchUrl('https://tillsamanas.se/en/events/evt-storage-fallback')).toBe(false);
    expect(getItem).toHaveBeenCalled();
  });
});
