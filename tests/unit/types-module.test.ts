import { describe, expect, it } from 'vitest';
import * as sharedTypes from '@/lib/types';

/**
 * `lib/types.ts` is the contract every layer imports. It is deliberately
 * type-only, so loading it must not pull runtime code into a bundle; the
 * coverage gate still counts the module, and this keeps that honest.
 */
describe('shared type module', () => {
  it('has no runtime exports', () => {
    expect(Object.keys(sharedTypes)).toEqual([]);
  });
});
