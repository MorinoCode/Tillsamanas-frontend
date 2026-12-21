import { describe, expect, it } from 'vitest';
import { interestValue } from '../../lib/i18n';

describe('interestValue', () => {
  it('converts Swedish localized value to canonical English', () => {
    expect(interestValue('Fika och kaffe')).toBe('Coffee / Fika');
    expect(interestValue('Fika och kaffe ')).toBe('Coffee / Fika');
    expect(interestValue('  Fika och kaffe')).toBe('Coffee / Fika');
  });

  it('converts Persian localized value to canonical English', () => {
    expect(interestValue('فیکا و قهوه')).toBe('Coffee / Fika');
  });

  it('keeps English canonical value unchanged', () => {
    expect(interestValue('Coffee / Fika')).toBe('Coffee / Fika');
    expect(interestValue('Custom')).toBe('Custom');
  });

  it('returns original value for unknown input', () => {
    expect(interestValue('Unknown')).toBe('Unknown');
  });
});