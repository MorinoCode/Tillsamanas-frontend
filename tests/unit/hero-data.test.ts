import { describe, expect, it } from 'vitest';
import {
  FILM_DURATION_SEC,
  FILM_FPS,
  SKY_HEX,
  TOTAL_FRAMES,
  clamp,
  createCurve,
  easeOutCubic,
  getSkyColor,
  hexToTransparentRgba,
  seg,
} from '@/components/heroData';

describe('heroData helpers', () => {
  it('evaluates cubic curves at endpoints, interior segments, flat runs and turns', () => {
    // d = [1, 0, -1, 2]: zero slope products flatten m[1] and m[2], a negative
    // product turns m[3] into zero.
    const curve = createCurve([
      [0, 0],
      [1, 1],
      [2, 1],
      [3, 0],
      [4, 2],
    ]);
    expect(curve(-5)).toBe(0);
    expect(curve(0)).toBe(0);
    expect(curve(4)).toBe(2);
    expect(curve(9)).toBe(2);
    expect(curve(1.5)).toBe(1);
    expect(curve(0.25)).toBeCloseTo(0.296875, 10);
    expect(curve(0.5)).toBeCloseTo(0.625, 10);
    expect(curve(0.75)).toBeCloseTo(0.890625, 10);
    expect(curve(1.25)).toBe(1);
    expect(curve(2.5)).toBeCloseTo(0.5, 10);
    expect(curve(3.5)).toBeCloseTo(0.75, 10);
  });

  it('clamps, segments, eases and rounds frame lookups', () => {
    expect(clamp(-1, 0, 2)).toBe(0);
    expect(clamp(3, 0, 2)).toBe(2);
    expect(clamp(1, 0, 2)).toBe(1);
    expect(seg(-1, 0, 1)).toBe(0);
    expect(seg(2, 0, 1)).toBe(1);
    expect(seg(0.25, 0, 1)).toBe(0.25);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
  });

  it('maps frame indices to sky colors and transparent RGBA strings', () => {
    expect(getSkyColor(-10)).toBe(`#${SKY_HEX.slice(0, 6)}`);
    expect(getSkyColor(0)).toBe(`#${SKY_HEX.slice(0, 6)}`);
    expect(getSkyColor(TOTAL_FRAMES + 50)).toBe(
      `#${SKY_HEX.slice((TOTAL_FRAMES - 1) * 6, (TOTAL_FRAMES - 1) * 6 + 6)}`
    );
    expect(getSkyColor(10.6)).toBe(getSkyColor(11));
    expect(hexToTransparentRgba('#e4d9d4')).toBe('rgba(228, 217, 212, 0)');
    expect(hexToTransparentRgba('102030')).toBe('rgba(16, 32, 48, 0)');
    expect(FILM_DURATION_SEC).toBe(15);
    expect(FILM_FPS).toBe(24);
  });
});
