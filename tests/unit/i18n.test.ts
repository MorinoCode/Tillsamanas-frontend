import { describe, expect, it } from 'vitest';
import {
  categoryLabel,
  COUNTRY_LABEL,
  DICTIONARY,
  DOCUMENT_LANG,
  EVENT_CATEGORIES,
  EXCLUSIVE_EVENT_CATEGORY,
  HOST_EVENT_CATEGORIES,
  interestLabel,
  planTypeLabel,
  planWhenLabel,
  type Language,
} from '../../lib/i18n';

const LANGUAGES: Language[] = ['fa', 'sv', 'en'];

describe('dictionary', () => {
  it('defines the same non-empty keys in all three languages', () => {
    const reference = Object.keys(DICTIONARY.fa).sort();
    for (const lang of LANGUAGES) {
      expect(Object.keys(DICTIONARY[lang]).sort()).toEqual(reference);
      for (const group of ['chatUi', 'emailChange', 'changePassword', 'planType', 'planWhen', 'interest'] as const) {
        expect(Object.keys(DICTIONARY[lang][group]).sort()).toEqual(
          Object.keys(DICTIONARY.fa[group]).sort()
        );
      }
      for (const [key, value] of Object.entries(DICTIONARY[lang])) {
        if (key === 'heroVerbs') {
          expect(Array.isArray(value)).toBe(true);
          expect(value).toHaveLength(3);
          for (const verb of value as string[]) expect(verb.length).toBeGreaterThan(0);
        } else if (key === 'chatUi' || key === 'emailChange' || key === 'changePassword' || key === 'planType' || key === 'planWhen' || key === 'interest') {
          for (const [field, text] of Object.entries(value)) {
            expect(typeof text, `${lang}/${key}/${field}`).toBe('string');
            expect(text.trim().length, `${lang}/${key}/${field}`).toBeGreaterThan(0);
          }
        } else {
          expect(typeof value).toBe('string');
          expect((value as string).trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('has no accidental identical placeholder across languages', () => {
    for (const key of ['appName', 'tagline', 'heroTitle', 'events', 'login', 'privacy'] as const) {
      const values = LANGUAGES.map((lang) => DICTIONARY[lang][key]);
      expect(new Set(values).size).toBeGreaterThan(1);
    }
  });

  it('carries the brand and the three hero verbs', () => {
    expect(DICTIONARY.fa.appName).toBe('تیل‌ساماناس');
    expect(DICTIONARY.en.appName).toBe('Tillsamanas');
    expect(DICTIONARY.sv.heroVerbs).toEqual([
      'Bjud till ett evenemang',
      'Föreslå en plan',
      'Skapa ditt eget evenemang',
    ]);
  });
});

describe('localized API labels', () => {
  it('never shows a raw event category enum', () => {
    for (const lang of LANGUAGES) {
      for (const category of [
        'EXCLUSIVE',
        'PARTY',
        'CULTURE',
        'NIGHTLIFE',
        'FIKA',
        'SPORTS',
        'GAMES',
      ]) {
        const label = categoryLabel(category, lang);
        expect(label.length).toBeGreaterThan(0);
        expect(label).not.toBe(category);
      }
    }
    expect(categoryLabel('EXCLUSIVE', 'fa')).toBe('ویژهٔ تیل‌ساماناس');
    expect(categoryLabel('EXCLUSIVE', 'sv')).toBe('Tillsamanas exclusive');
    expect(categoryLabel('EXCLUSIVE', 'en')).toBe('Tillsamanas Exclusive');
    expect(categoryLabel('GAMES', 'sv')).toBe('Spel & Maffia');
    expect(categoryLabel('GAMES', 'fa')).toBe('بازی و مافیا');
    expect(categoryLabel('UNKNOWN', 'en')).toBe('');
    expect(categoryLabel(null, 'en')).toBe('');
  });

  it('keeps the exclusive category first and out of host-selectable options', () => {
    expect(EXCLUSIVE_EVENT_CATEGORY).toBe('EXCLUSIVE');
    expect(EVENT_CATEGORIES[0]).toBe(EXCLUSIVE_EVENT_CATEGORY);
    expect(HOST_EVENT_CATEGORIES).toEqual([
      'PARTY',
      'CULTURE',
      'NIGHTLIFE',
      'FIKA',
      'SPORTS',
      'GAMES',
    ]);
    expect(HOST_EVENT_CATEGORIES).not.toContain(EXCLUSIVE_EVENT_CATEGORY);
  });

  it('localizes preset interests and keeps custom free text', () => {
    expect(interestLabel('Coffee / Fika', 'sv')).toBe('Fika och kaffe');
    expect(interestLabel('Persian music', 'fa')).toBe('موسیقی ایرانی');
    expect(interestLabel('Hiking', 'en')).toBe('Hiking');
    expect(interestLabel('Board games', 'sv')).toBe('Board games');
    expect(COUNTRY_LABEL.sv).toBe('Sverige');
    expect(COUNTRY_LABEL.fa).toBe('سوئد');
    expect(COUNTRY_LABEL.en).toBe('Sweden');
  });

  it('localizes stored plan values and keeps unknown free text', () => {
    expect(planTypeLabel('Coffee / Fika', 'sv')).toBe('Fika och kaffe');
    expect(planTypeLabel('Dinner / Food', 'fa')).toBe('شام در رستوران');
    expect(planTypeLabel('Custom plan', 'en')).toBe('Custom plan');
    expect(planTypeLabel(null, 'en')).toBe('');
    expect(planWhenLabel('This weekend', 'sv')).toBe('I helgen');
    expect(planWhenLabel('Tomorrow 18:00', 'en')).toBe('Tomorrow 18:00');
    expect(planWhenLabel(undefined, 'sv')).toBe('');
  });

  it('never resolves user-controlled keys through Object.prototype', () => {
    for (const key of ['__proto__', 'constructor', 'toString']) {
      expect(interestLabel(key, 'sv')).toBe(key);
      expect(planTypeLabel(key, 'en')).toBe(key);
      expect(planWhenLabel(key, 'fa')).toBe(key);
      expect(categoryLabel(key, 'en')).toBe('');
    }
  });
});

describe('document language', () => {
  it('maps Persian to RTL and the others to LTR', () => {
    expect(DOCUMENT_LANG).toEqual({
      fa: { lang: 'fa', dir: 'rtl' },
      sv: { lang: 'sv', dir: 'ltr' },
      en: { lang: 'en', dir: 'ltr' },
    });
  });
});
