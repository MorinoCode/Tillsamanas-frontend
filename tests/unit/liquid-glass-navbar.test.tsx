import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiquidNavbar, type LiquidNavItem } from '@/components/ui/liquid-glass-navbar';

const ITEM_WIDTH = 100;
const PAD = 14;
const ITEMS: LiquidNavItem[] = [
  { href: '/', label: 'Home' },
  { href: '/events', label: 'Events' },
  { href: '/nearby', label: 'Nearby' },
  { href: '/chat', label: 'Chat', badge: <b>7</b> },
  { href: '/#faq', label: 'FAQ' },
];

let frames: Map<number, FrameRequestCallback>;
let clock: number;
let navWidth: number;
let onScreen: (visible: boolean) => void;
let resize: () => void;

/** Run animation frames 16 ms apart until the loop stops or the budget ends. */
function play(ms: number): void {
  act(() => {
    for (const end = clock + ms; clock < end && frames.size > 0; ) {
      clock += 16;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((callback) => callback(clock));
    }
  });
}

/** A WebGL context that records the uniforms of the last frame. */
function fakeWebGL(linked = true) {
  const uniforms: Record<string, number[]> = {};
  const record = (name: string, ...values: (number | Float32Array)[]) => {
    uniforms[name] = values.flatMap((value) =>
      typeof value === 'number' ? [value] : Array.from(value)
    );
  };
  const drawArrays = vi.fn();
  const known: Record<string, unknown> = {
    drawArrays,
    getProgramParameter: () => linked,
    getUniformLocation: (_program: unknown, name: string) => name,
    getAttribLocation: () => 0,
    uniform1f: record,
    uniform2f: record,
    uniform3f: record,
    uniform4f: record,
    uniform1fv: record,
    uniform4fv: record,
  };
  const gl = new Proxy(known, { get: (target, key: string) => target[key] ?? (() => ({})) });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl as never);
  return { uniforms, drawArrays };
}

const nav = () => screen.getByRole('navigation', { name: 'Main' });
const drop = () => nav().querySelector('.nimbus-drop') as HTMLElement;
const show = (active: number) => <LiquidNavbar items={ITEMS} active={active} ariaLabel="Main" />;
const centre = (index: number) => PAD + 5 + index * ITEM_WIDTH + ITEM_WIDTH / 2;

beforeEach(() => {
  frames = new Map();
  clock = 1000;
  navWidth = ITEMS.length * ITEM_WIDTH + 10;
  let nextFrame = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame += 1;
    frames.set(nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal(
    'IntersectionObserver',
    // next/link observes every link too; only the bar's own observer is driven.
    class {
      constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {}
      observe(element: Element) {
        if (element.tagName !== 'NAV') return;
        onScreen = (visible) => act(() => this.callback([{ isIntersecting: visible }]));
      }
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = () => act(callback);
      }
      observe() {}
      disconnect() {
        resize = () => {};
      }
    }
  );
  const layout = (name: string, read: (element: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return read(this);
    });
  const isNav = (element: HTMLElement) => element.tagName === 'NAV';
  const indexOf = (element: HTMLElement) =>
    ITEMS.findIndex(({ href }) => href === element.getAttribute('href'));
  layout('offsetWidth', (element) => (isNav(element) ? navWidth : ITEM_WIDTH));
  layout('offsetHeight', (element) => (isNav(element) ? 50 : 40));
  layout('offsetLeft', (element) => 5 + indexOf(element) * ITEM_WIDTH);
  layout('offsetTop', () => 5);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('LiquidNavbar', () => {
  it('shows text links with badges and marks the current one', () => {
    const view = render(show(1));
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Chat/ })).toHaveTextContent('7');
    expect(nav().querySelector('a svg')).toBeNull();

    view.rerender(show(4));
    expect(screen.getByRole('link', { name: 'FAQ' })).toHaveAttribute('aria-current', 'location');
  });

  it('does not touch WebGL or animate before the bar is on screen', () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    render(show(0));
    expect(getContext).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });

  it('splits into droplets on a long jump, then settles on the new item and rests', () => {
    const { uniforms, drawArrays } = fakeWebGL();
    const view = render(show(0));
    onScreen(true);
    expect(nav()).toHaveAttribute('data-gl', 'on');
    play(32);
    expect(uniforms.uBlob[0]).toBeCloseTo(centre(0), 0);

    view.rerender(show(4));
    let droplets = 0;
    for (let i = 0; i < 40; i += 1) {
      play(16);
      droplets = Math.max(droplets, uniforms.uBlob.filter((r, at) => at >= 8 && at % 4 === 3 && r > 0).length);
    }
    expect(droplets).toBe(3);

    play(20_000);
    expect(uniforms.uBlob[0]).toBeCloseTo(centre(4), 0);
    expect(uniforms.uBlob[4]).toBeCloseTo(centre(4), 0);
    expect(uniforms.uBlob.slice(8).every((value) => value === 0)).toBe(true);
    expect(frames.size).toBe(0);
    expect(drawArrays).toHaveBeenCalled();

    // The body nearest the next item leads the way back.
    view.rerender(show(3));
    play(20_000);
    expect(uniforms.uBlob[0]).toBeCloseTo(centre(3), 0);
  });

  it('lets the trailing body lead when it is closer to a changed target', () => {
    const { uniforms } = fakeWebGL();
    const view = render(show(0));
    onScreen(true);
    view.rerender(show(4));
    play(150);
    view.rerender(show(0));
    play(20_000);
    expect(uniforms.uBlob[0]).toBeCloseTo(centre(0), 0);
    expect(uniforms.uBlob[4]).toBeCloseTo(centre(0), 0);
  });

  it('has no drop on a page outside the bar and brings it back in place', () => {
    const { uniforms } = fakeWebGL();
    const view = render(show(-1));
    onScreen(true);
    play(32);
    expect(uniforms.uBlob[3]).toBe(0);

    view.rerender(show(2));
    play(32);
    expect(uniforms.uBlob[0]).toBeCloseTo(centre(2), 0);
    expect(uniforms.uBlob[3]).toBeGreaterThan(0);
  });

  it('lifts the water under a mouse, but not a finger, and ripples on a press', () => {
    const { uniforms } = fakeWebGL();
    render(show(0));
    onScreen(true);

    fireEvent.pointerMove(nav(), { pointerType: 'touch', clientX: 50, clientY: 10 });
    play(200);
    expect(uniforms.uMouse[2]).toBe(0);

    fireEvent.pointerMove(nav(), { pointerType: 'mouse', clientX: 50, clientY: 10 });
    play(200);
    expect(uniforms.uMouse[2]).toBeGreaterThan(0.5);
    fireEvent.pointerDown(nav(), { clientX: 50, clientY: 10 });
    play(32);
    expect(uniforms.uRip[3]).toBeCloseTo(0.8);

    fireEvent.pointerLeave(nav());
    play(20_000);
    expect(uniforms.uMouse[2]).toBeLessThan(0.01);
    expect(frames.size).toBe(0);
  });

  it('pauses off screen and starts the shader only once', () => {
    fakeWebGL();
    render(show(0));
    onScreen(true);
    play(32);
    onScreen(false);
    play(32);
    expect(frames.size).toBe(0);
    onScreen(true);
    expect(frames.size).toBe(1);
    expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['WebGL is missing', () => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)],
    ['the shader does not link', () => fakeWebGL(false)],
  ])('moves a CSS drop when %s', (_reason, arrange) => {
    arrange();
    const view = render(show(0));
    onScreen(true);
    expect(nav()).toHaveAttribute('data-gl', 'off');
    play(100);
    expect(drop().style.transform).toContain('translateX(5px)');
    view.rerender(show(1));
    play(20_000);
    expect(parseFloat(drop().style.transform.slice('translateX('.length))).toBeCloseTo(105, 0);
    expect(frames.size).toBe(0);
  });

  it('falls back to the CSS drop when the WebGL context is lost', () => {
    fakeWebGL();
    render(show(0));
    onScreen(true);
    fireEvent(nav().querySelector('canvas') as HTMLElement, new Event('webglcontextlost'));
    expect(nav()).toHaveAttribute('data-gl', 'off');
    play(100);
    expect(drop().style.width).toBe('100px');
  });

  it('jumps without ripples for people who prefer reduced motion', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const { uniforms } = fakeWebGL();
    const view = render(show(0));
    onScreen(true);
    view.rerender(show(4));
    fireEvent.pointerDown(nav(), { clientX: 50, clientY: 10 });
    play(16);
    expect(uniforms.uBlob[0]).toBe(centre(4));
    expect(uniforms.uRip.every((value) => value === 0)).toBe(true);
    expect(uniforms.uAmb).toEqual([0]);
    expect(frames.size).toBe(0);
  });

  it('stops observing and animating as soon as a suspended page hides it', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const pending = new Promise(() => {});
    const Page = ({ loading }: { loading: boolean }) => {
      if (loading) throw pending;
      return null;
    };
    const page = (loading: boolean) => (
      <React.Suspense fallback="Loading">
        {show(0)}
        <Page loading={loading} />
      </React.Suspense>
    );
    const view = render(page(false));
    onScreen(true);
    expect(frames.size).toBe(1);

    view.rerender(page(true));
    expect(frames.size).toBe(0);
    navWidth = 0;
    expect(resize).not.toThrow();

    navWidth = 610;
    view.rerender(page(false));
    onScreen(true);
    play(100);
    expect(drop().style.transform).toContain('translateX(5px)');
  });

  it('resizes its canvas only when the bar changes width', () => {
    render(show(0));
    const canvas = nav().querySelector('canvas') as HTMLCanvasElement;
    expect(canvas.style.width).toBe('538px');
    canvas.style.width = '1px';
    resize();
    expect(canvas.style.width).toBe('1px');
    navWidth = 610;
    resize();
    expect(canvas.style.width).toBe('638px');
  });
});
