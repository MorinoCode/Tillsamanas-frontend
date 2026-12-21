import { describe, it, expect } from 'vitest';
import fa from '@/lib/messages/fa';
import sv from '@/lib/messages/sv';
import en from '@/lib/messages/en';
import { getAllKeys, getMessages, hasKey } from '@/lib/messages';

type MessageCatalog = typeof fa;

describe('Message catalogs', () => {
  const catalogs: Record<string, MessageCatalog> = { fa, sv, en };
  const languages = ['fa', 'sv', 'en'] as const;

  it('all three catalogs have identical keys', () => {
    const keys = languages.map((lang) => new Set(Object.keys(catalogs[lang])));
    const [faKeys, svKeys, enKeys] = keys;

    expect(faKeys.size).toBe(svKeys.size);
    expect(faKeys.size).toBe(enKeys.size);

    for (const key of faKeys) {
      expect(svKeys.has(key)).toBe(true);
      expect(enKeys.has(key)).toBe(true);
    }
  });

  it('no catalog has empty string values for any key', () => {
    for (const lang of languages) {
      const catalog = catalogs[lang];
      for (const key of Object.keys(catalog)) {
        const value = catalog[key as keyof MessageCatalog];
        if (typeof value === 'string') {
          expect(value.length).toBeGreaterThan(0);
        } else if (typeof value === 'object' && value !== null) {
          if (Array.isArray(value)) {
            for (const item of value) {
              expect(typeof item).toBe('string');
              expect(item.length).toBeGreaterThan(0);
            }
          } else {
            for (const nestedKey of Object.keys(value)) {
              const nestedValue = (value as Record<string, unknown>)[nestedKey];
              if (typeof nestedValue === 'string') {
                expect(nestedValue.length).toBeGreaterThan(0);
              } else if (Array.isArray(nestedValue)) {
                for (const item of nestedValue) {
                  expect(item.length).toBeGreaterThan(0);
                }
              }
            }
          }
        }
      }
    }
  });

  it('getAllKeys returns all keys from the fa catalog', () => {
    const keys = getAllKeys();
    expect(keys.length).toBe(Object.keys(fa).length);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('getMessages returns correct catalog for each language', () => {
    expect(getMessages('fa')).toBe(fa);
    expect(getMessages('sv')).toBe(sv);
    expect(getMessages('en')).toBe(en);
  });

  it('hasKey returns true for existing keys and false for non-existing keys', () => {
    const sampleKey = 'appName' as const;
    const nonExistentKey = 'nonExistentKey';

    expect(hasKey(sampleKey, 'fa')).toBe(true);
    expect(hasKey(sampleKey, 'sv')).toBe(true);
    expect(hasKey(sampleKey, 'en')).toBe(true);

    expect(hasKey(nonExistentKey, 'fa')).toBe(false);
    expect(hasKey(nonExistentKey, 'sv')).toBe(false);
    expect(hasKey(nonExistentKey, 'en')).toBe(false);
  });
});