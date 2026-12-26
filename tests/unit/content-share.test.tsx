import { describe, expect, it } from 'vitest';
import { CITY_HUBS } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import {
  cityShareCaptions,
  cityShareTargets,
  cityShareUrl,
  guideShareCaptions,
  guideShareTargets,
  guideShareUrl,
} from '@/lib/contentShare';
import { CITY_SHARE_LABELS, GUIDE_SHARE_LABELS, shareChannelUrl } from '@/lib/eventShare';
import { GUIDE_COPY } from '@/lib/guideCopy';
import { GUIDE_SLUGS } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/routes';

const SITE = 'https://tillsamanas.test';

function prefix(lang: Language): string {
  return lang === 'fa' ? '' : `/${lang}`;
}

describe('content share URLs and captions', () => {
  it('builds clean canonical guide URLs and captions in all three languages', () => {
    for (const slug of GUIDE_SLUGS) {
      for (const lang of LANGUAGES) {
        const copy = GUIDE_COPY[slug][lang];
        const url = `${SITE}${prefix(lang)}/guides/${slug}`;
        expect(guideShareUrl(slug, lang)).toBe(url);

        const captions = guideShareCaptions(slug);
        expect(Object.keys(captions)).toEqual(LANGUAGES);
        for (const captionLang of LANGUAGES) {
          expect(captions[captionLang]).toContain(GUIDE_COPY[slug][captionLang].metaTitle);
          expect(captions[captionLang]).toContain(
            guideShareUrl(slug, captionLang)
          );
          expect(captions[captionLang]).not.toContain('utm_');
        }
        expect(captions[lang].split('\n')[0]).toBe(copy.metaTitle);
        expect(captions[lang]).toContain(url);
        expect(captions[lang].split('\n').at(-1)).toMatch(
          new RegExp(`^(خواندن راهنما|Läs guiden|Read the guide): `)
        );
      }
    }
  });

  it('builds guide channel links with channel markers and the clean canonical caption', () => {
    for (const lang of LANGUAGES) {
      const slug = 'iranian-events-malmo';
      const copy = GUIDE_COPY[slug][lang];
      const url = guideShareUrl(slug, lang);
      const caption = guideShareCaptions(slug)[lang];
      const body = caption.slice(0, caption.lastIndexOf('\n\n'));
      const targets = guideShareTargets(slug, lang);

      expect(targets.telegram).toBe(
        `https://t.me/share/url?url=${encodeURIComponent(shareChannelUrl('telegram', url))}&text=${encodeURIComponent(body)}`
      );
      expect(targets.whatsapp).toBe(
        `https://wa.me/?text=${encodeURIComponent(`${body}\n\n${shareChannelUrl('whatsapp', url)}`)}`
      );
      expect(targets.phone).toBe(
        `sms:?body=${encodeURIComponent(`${body}\n\n${shareChannelUrl('sms', url)}`)}`
      );
      expect(new URL(targets.telegram).searchParams.get('url')).toBe(
        shareChannelUrl('telegram', url)
      );
      expect(targets.whatsapp).toContain(encodeURIComponent('utm_source=whatsapp'));
      expect(targets.phone).toContain(encodeURIComponent('utm_source=sms'));
      expect(caption).toContain(url);
      expect(caption).not.toContain('utm_');
      expect(caption).toContain(copy.metaTitle);
    }
  });

  it('builds clean canonical city URLs, captions and channel links in all three languages', () => {
    for (const hub of CITY_HUBS) {
      for (const lang of LANGUAGES) {
        const copy = CITY_HUB_COPY[hub.slug][lang];
        const url = `${SITE}${prefix(lang)}/cities/${hub.slug}`;
        expect(cityShareUrl(hub.slug, lang)).toBe(url);

        const captions = cityShareCaptions(hub.slug);
        expect(Object.keys(captions)).toEqual(LANGUAGES);
        expect(captions[lang].split('\n')[0]).toBe(copy.metaTitle);
        expect(captions[lang]).toContain(url);
        expect(captions[lang]).not.toContain('utm_');
        expect(captions[lang]).toMatch(
          /(دیدن راهنمای شهر|Läs stadsguiden|Read the city guide): /
        );

        const caption = captions[lang];
        const body = caption.slice(0, caption.lastIndexOf('\n\n'));
        const targets = cityShareTargets(hub.slug, lang);
        expect(targets.telegram).toBe(
          `https://t.me/share/url?url=${encodeURIComponent(shareChannelUrl('telegram', url))}&text=${encodeURIComponent(body)}`
        );
        expect(targets.whatsapp).toContain(encodeURIComponent(shareChannelUrl('whatsapp', url)));
        expect(targets.phone).toContain(encodeURIComponent(shareChannelUrl('sms', url)));
        expect(body).toContain(copy.metaTitle);
        expect(body).not.toContain('utm_');
      }
    }
  });

  it('shortens long summaries at a word boundary in content captions', () => {
    for (const lang of LANGUAGES) {
      const caption = cityShareCaptions('stockholm')[lang];
      const summary = caption.split('\n\n')[1];
      expect(summary.length).toBeLessThanOrEqual(140);
    }
  });
});

describe('content share labels', () => {
  it.each(LANGUAGES)('provides complete guide and city share labels in %s', (lang) => {
    for (const labels of [GUIDE_SHARE_LABELS[lang], CITY_SHARE_LABELS[lang]]) {
      for (const value of [
        labels.title,
        labels.hint,
        labels.linkLabel,
        labels.copyLink,
        labels.copyCaption,
        labels.copied,
        labels.copyFailed,
        labels.rowCopyFailed,
        labels.share,
        labels.shareFailed,
        labels.channels.telegram,
        labels.channels.whatsapp,
        labels.channels.phone,
      ]) {
        expect(value.length).toBeGreaterThan(2);
      }
      expect(Object.keys(labels.captionLangs)).toEqual(LANGUAGES);
      expect(labels.hint.toLowerCase()).not.toContain('host');
    }
    expect(GUIDE_SHARE_LABELS[lang].title).not.toBe(CITY_SHARE_LABELS[lang].title);
    expect(GUIDE_SHARE_LABELS[lang].title).not.toContain('ایونت');
    expect(CITY_SHARE_LABELS[lang].hint.length).toBeGreaterThan(20);
  });
});
