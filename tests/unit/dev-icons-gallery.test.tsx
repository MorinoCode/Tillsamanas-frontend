import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import DevIconsPage from '@/app/(fa)/dev/icons/page';
import { GLYPH_META, GLYPH_NAMES } from '@/components/icons/catalog';

vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

describe('dev icon gallery', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(notFound).mockClear();
  });

  it('shows every glyph at 12–32 px with its metadata', () => {
    const { container } = render(<DevIconsPage />);
    expect(container.querySelectorAll('[data-icon-gallery="sizes"] article')).toHaveLength(
      GLYPH_NAMES.length
    );
    for (const size of [12, 16, 20, 24, 32]) {
      expect(
        container.querySelectorAll(`[data-icon-gallery="sizes"] svg[width="${size}"]`)
      ).toHaveLength(GLYPH_NAMES.length);
    }
    const text = container.textContent ?? '';
    expect(text).toContain('min 12 px');
    expect(text).toContain('min 14 px');
    expect(text).toContain('directional');
  });

  it('shows every glyph at 12–32 px on all five backgrounds', () => {
    const { container } = render(<DevIconsPage />);
    for (const id of ['paper', 'raised', 'gold', 'berry', 'photo']) {
      const box = container.querySelector(
        `[data-icon-gallery="backgrounds"] [data-bg="${id}"]`
      );
      expect(box?.querySelectorAll('svg')).toHaveLength(GLYPH_NAMES.length * 5);
      for (const size of [12, 16, 20, 24, 32]) {
        expect(box?.querySelectorAll(`svg[width="${size}"]`)).toHaveLength(GLYPH_NAMES.length);
      }
    }
  });

  it('shows quiet, disabled and LTR/RTL direction samples', () => {
    const { container } = render(<DevIconsPage />);
    const directionalCount = Object.values(GLYPH_META).filter((meta) => meta.directional).length;
    expect(
      container.querySelectorAll('[data-icon-gallery="states"] .icon-quiet')
    ).toHaveLength(6);
    expect(
      container.querySelectorAll('[data-icon-gallery="states"] .opacity-40')
    ).toHaveLength(4);
    expect(container.querySelectorAll('[data-direction="ltr"] svg')).toHaveLength(
      directionalCount
    );
    expect(container.querySelectorAll('[data-direction="rtl"] svg')).toHaveLength(
      directionalCount
    );
  });

  it('is not available in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => DevIconsPage()).toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalledTimes(1);
  });
});
