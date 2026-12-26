import { describe, expect, it } from 'vitest';
import {
  FA_LANDING_METADATA,
  SITE_BASE_METADATA,
  prefixedLandingMetadata,
  shareImage,
} from '../../lib/siteMetadata';

describe('site metadata', () => {
  it('anchors every absolute URL at the configured site origin', () => {
    expect(SITE_BASE_METADATA.metadataBase.toString()).toBe('https://tillsamanas.test/');
    expect(SITE_BASE_METADATA.applicationName).toBe('Tillsamanas');
    expect(SITE_BASE_METADATA.manifest).toBe('/manifest.webmanifest');
    expect(SITE_BASE_METADATA.icons).toEqual({
      icon: [
        { url: '/assets/images/favicon.svg', type: 'image/svg+xml' },
        { url: '/assets/images/icons/icon-48.png', sizes: '48x48', type: 'image/png' },
        { url: '/assets/images/icons/icon-96.png', sizes: '96x96', type: 'image/png' },
        { url: '/assets/images/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      ],
      apple: [
        {
          url: '/assets/images/icons/apple-touch-icon.png',
          sizes: '180x180',
          type: 'image/png',
        },
      ],
    });
  });

  it('describes the Persian landing with localized share cards', () => {
    expect(FA_LANDING_METADATA.title).toContain('تیل‌ساماناس');
    expect(FA_LANDING_METADATA.description).toContain('سوئد');
    expect(FA_LANDING_METADATA.openGraph?.locale).toBe('fa_IR');
    expect(FA_LANDING_METADATA.openGraph?.url).toBe('/');
    expect((FA_LANDING_METADATA.twitter as { card?: string }).card).toBe('summary_large_image');
    expect(FA_LANDING_METADATA.openGraph?.images).toEqual([shareImage('fa')]);
    expect(shareImage('fa')).toEqual({
      url: '/assets/images/og/tillsamanas-og-fa.jpg',
      width: 1200,
      height: 630,
      alt: 'تیل‌ساماناس — دورهمی و ایونت‌های ایرانیان سوئد',
    });
  });

  it('keeps English and Swedish landing metadata distinct', () => {
    const en = prefixedLandingMetadata('en');
    const sv = prefixedLandingMetadata('sv');
    expect(en.title).toContain('Iranian community');
    expect(sv.title).toContain('Iransk gemenskap');
    expect(en.openGraph?.locale).toBe('en_US');
    expect(sv.openGraph?.locale).toBe('sv_SE');
    expect(en.openGraph?.url).toBe('/en');
    expect(sv.openGraph?.url).toBe('/sv');
    expect(en.metadataBase?.toString()).toBe('https://tillsamanas.test/');
    expect(shareImage('en').alt).toContain('Iranian community');
    expect(shareImage('sv').alt).toContain('iransk gemenskap');
    expect(shareImage('en')).toMatchObject({
      url: '/assets/images/og/tillsamanas-og-en.jpg',
      width: 1200,
      height: 630,
    });
    expect(shareImage('sv')).toMatchObject({
      url: '/assets/images/og/tillsamanas-og-sv.jpg',
      width: 1200,
      height: 630,
    });
    // Each language shares its own card, not one generic image.
    expect(new Set([shareImage('fa').url, shareImage('sv').url, shareImage('en').url]).size).toBe(
      3
    );
  });
});
