import { describe, expect, it } from 'vitest';
import {
  FA_LANDING_METADATA,
  SITE_BASE_METADATA,
  prefixedLandingMetadata,
} from '../../lib/siteMetadata';

describe('site metadata', () => {
  it('anchors every absolute URL at the configured site origin', () => {
    expect(SITE_BASE_METADATA.metadataBase.toString()).toBe('https://tillsamanas.test/');
    expect(SITE_BASE_METADATA.applicationName).toBe('Tillsamanas');
    expect(SITE_BASE_METADATA.icons).toEqual({
      icon: '/assets/images/favicon.svg',
      apple: '/assets/images/favicon.svg',
    });
  });

  it('describes the Persian landing with localized share cards', () => {
    expect(FA_LANDING_METADATA.title).toContain('تیل‌ساماناس');
    expect(FA_LANDING_METADATA.description).toContain('سوئد');
    expect(FA_LANDING_METADATA.openGraph?.locale).toBe('fa_IR');
    expect((FA_LANDING_METADATA.twitter as { card?: string }).card).toBe('summary');
    expect(FA_LANDING_METADATA.openGraph?.images).toEqual([
      '/assets/images/og/tillsamanas-og.jpg',
    ]);
  });

  it('keeps English and Swedish landing metadata distinct', () => {
    const en = prefixedLandingMetadata('en');
    const sv = prefixedLandingMetadata('sv');
    expect(en.title).toContain('Iranian community');
    expect(sv.title).toContain('Iransk gemenskap');
    expect(en.openGraph?.locale).toBe('en_US');
    expect(sv.openGraph?.locale).toBe('sv_SE');
    expect(en.metadataBase?.toString()).toBe('https://tillsamanas.test/');
  });
});
