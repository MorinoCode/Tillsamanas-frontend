import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Hero } from '@/components/Hero';
import { STILL_FRAMES } from '@/components/heroData';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Hero performance basics', () => {
  it('self-hosts the five stills as small local WebP files', () => {
    expect(STILL_FRAMES.map((still) => still.frame)).toEqual([0, 121, 183, 264, 360]);
    expect(STILL_FRAMES[0].url).toBe('/assets/hero/frame-0.webp');
    for (const still of STILL_FRAMES) {
      expect(still.url).toMatch(/^\/assets\/hero\/frame-\d\.webp$/);
      const size = fs.statSync(path.join(PUBLIC_DIR, still.url)).size;
      expect(size).toBeGreaterThan(10_000);
      expect(size).toBeLessThan(200_000);
    }
  });

  it('renders the opening headline visible in the server markup and keeps later beats hidden', () => {
    const { container } = render(<Hero lang="en" />);
    const firstBeat = container.querySelector('#s0') as HTMLElement;
    const laterBeat = container.querySelector('#s1') as HTMLElement;
    expect(firstBeat.className).toMatch(/sayFirst/);
    expect(laterBeat.className).not.toMatch(/sayFirst/);
    expect(
      screen.getByRole('heading', { level: 1, name: /It starts with\s*one invite\./ })
    ).toBeInTheDocument();
    expect(firstBeat.querySelector('h1')?.textContent).toContain('one invite.');
    expect(firstBeat.querySelector('p')?.textContent).toContain('Real gatherings');
    expect(container.querySelector('canvas')).toHaveAttribute('role', 'img');
  });

  it('wires the Hero refs into the runtime: sizes the canvas, queues a frame and cleans up', () => {
    const gradient = { addColorStop: vi.fn() };
    const ctx = {
      fillStyle: '',
      setTransform: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      createLinearGradient: vi.fn(() => gradient),
    };
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
    let rafId = 0;
    const requestAnimationFrame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => {
        rafId += 1;
        return rafId;
      });
    const cancelAnimationFrame = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => {});

    const { container, unmount } = render(<Hero lang="en" />);
    const canvas = container.querySelector('canvas') as HTMLCanvasElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    expect(getContext).toHaveBeenCalledWith('2d');
    expect(ctx.setTransform).toHaveBeenCalledWith(dpr, 0, 0, dpr, 0, 0);
    expect(canvas.width).toBe(Math.round(window.innerWidth * dpr));
    expect(canvas.height).toBe(Math.round(window.innerHeight * dpr));
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    unmount();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(rafId);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
  });
});
