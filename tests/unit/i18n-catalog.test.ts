import { describe, it, expect } from 'vitest';
import { getAllKeys } from '../../lib/messages';
import { messages } from '../../lib/messages';

describe('i18n message catalog', () => {
  const keys = getAllKeys();

  it('has identical keys across all three languages', () => {
    const faKeys = Object.keys(messages.fa).sort();
    const svKeys = Object.keys(messages.sv).sort();
    const enKeys = Object.keys(messages.en).sort();

    expect(faKeys).toEqual(svKeys);
    expect(faKeys).toEqual(enKeys);
  });

  it('has no empty values in any language', () => {
    for (const key of keys) {
      expect(messages.fa[key]).toBeTruthy();
      expect(messages.sv[key]).toBeTruthy();
      expect(messages.en[key]).toBeTruthy();
    }
  });

  it('has at least 120 keys', () => {
    expect(keys.length).toBeGreaterThanOrEqual(120);
  });
});