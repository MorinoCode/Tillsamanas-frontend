import { describe, expect, it } from 'vitest';
import { cityHubBySlug } from '@/lib/cities';
import { GUIDE_COPY } from '@/lib/guideCopy';
import { GUIDE_INLINE_LINKS, splitGuideParagraph } from '@/lib/guideLinks';
import { GUIDE_SLUGS, isGuideSlug } from '@/lib/guides';
import type { Language } from '@/lib/i18n';

const LANGS: Language[] = ['fa', 'sv', 'en'];
const NEW_GUIDES = new Set(['iranian-events-sweden', 'meet-iranians-sweden']);
const WORD_CHAR = /[\p{L}\p{N}\u200C]/u;

function hasWholePhrase(text: string, phrase: string): boolean {
  for (let index = text.indexOf(phrase); index !== -1; index = text.indexOf(phrase, index + 1)) {
    const before = text[index - 1];
    const after = text[index + phrase.length];
    const startsWord = !before || !WORD_CHAR.test(before);
    const endsWord = !after || !WORD_CHAR.test(after);
    if (startsWord && endsWord) return true;
  }
  return false;
}

describe('guide inline links', () => {
  it('maps every guide and language to phrases that exist in the copy and real internal routes', () => {
    for (const slug of GUIDE_SLUGS) {
      for (const lang of LANGS) {
        const copy = GUIDE_COPY[slug][lang];
        const text = [...copy.intro, ...copy.sections.flatMap((section) => section.paragraphs)]
          .join('\n')
          .toLowerCase();
        const links = GUIDE_INLINE_LINKS[slug][lang];
        expect(links.length).toBeGreaterThanOrEqual(3);
        for (const link of links) {
          expect(text).toContain(link.phrase.toLowerCase());
          if (NEW_GUIDES.has(slug)) {
            expect(
              hasWholePhrase(text, link.phrase.toLowerCase()),
              `${slug} ${lang}: ${link.phrase}`
            ).toBe(true);
          }
          const [path, query] = link.href.split('?');
          if (query) {
            const params = new URLSearchParams(query);
            expect(path).toBe('/events');
            expect(params.get('city') === null && params.get('category') === null).toBe(false);
          } else if (path.startsWith('/guides/')) {
            expect(isGuideSlug(path.slice('/guides/'.length))).toBe(true);
          } else if (path.startsWith('/cities/')) {
            expect(cityHubBySlug(path.slice('/cities/'.length))).toBeDefined();
          } else {
            expect(['/events', '/guides', '/guidelines']).toContain(path);
          }
        }
      }
    }
  });

  it('connects Nowruz and Yalda to each other and to city hubs in the text', () => {
    for (const lang of LANGS) {
      const nowruz = GUIDE_INLINE_LINKS['nowruz-events-sweden'][lang].map((link) => link.href);
      expect(nowruz).toContain('/guides/yalda-events-sweden');
      expect(nowruz).toContain('/cities/stockholm');
      const yalda = GUIDE_INLINE_LINKS['yalda-events-sweden'][lang].map((link) => link.href);
      expect(yalda).toContain('/guides/nowruz-events-sweden');
      expect(yalda).toContain('/cities/stockholm');
    }
  });
});

describe('splitGuideParagraph', () => {
  const links = [
    { phrase: 'beta', href: '/b' },
    { phrase: 'alpha', href: '/a' },
  ];

  it('returns the unchanged paragraph when no phrase matches', () => {
    expect(splitGuideParagraph('nothing here', links, new Set())).toEqual(['nothing here']);
  });

  it('links the earliest unused phrases case-insensitively and keeps later mentions plain', () => {
    const used = new Set<number>();
    expect(splitGuideParagraph('ALPHA beta alpha', links, used)).toEqual([
      { href: '/a', label: 'ALPHA' },
      ' ',
      { href: '/b', label: 'beta' },
      ' alpha',
    ]);
    expect([...used]).toEqual([1, 0]);
    expect(splitGuideParagraph('alpha beta again', links, used)).toEqual(['alpha beta again']);
  });

  it('handles a phrase at the start, at the end and as the whole paragraph', () => {
    expect(splitGuideParagraph('alpha', links, new Set())).toEqual([
      { href: '/a', label: 'alpha' },
    ]);
    expect(splitGuideParagraph('ends with beta', links, new Set())).toEqual([
      'ends with ',
      { href: '/b', label: 'beta' },
    ]);
    expect(splitGuideParagraph('beta first', links, new Set())).toEqual([
      { href: '/b', label: 'beta' },
      ' first',
    ]);
  });
});
