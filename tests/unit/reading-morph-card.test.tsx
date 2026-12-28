import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReadingMorphCard, {
  clamp01,
  inkCut,
  lead,
  lerp,
  ringOffset,
  seg,
  springStep,
} from '@/components/ui/reading-morph-card';
import { ReadingMorphCardStyles } from '@/components/ui/ReadingMorphCardStyles';

const CARD = { x: 100, y: 80, w: 400, h: 540 };

function rect(x: number, y: number, w: number, h: number): DOMRect {
  return {
    x,
    y,
    width: w,
    height: h,
    top: y,
    left: x,
    right: x + w,
    bottom: y + h,
    toJSON: () => ({}),
  } as DOMRect;
}

/** Deterministic ghost geometry so draw() gets real boxes in jsdom. */
function geometry(el: Element): DOMRect {
  if (el.classList.contains('rmc-card')) return rect(CARD.x, CARD.y, CARD.w, CARD.h);
  const inA = Boolean(el.closest('.rmc-ghost-a'));
  const inB = Boolean(el.closest('.rmc-ghost-b'));
  if (inA || inB) {
    if (el.classList.contains('rmc-t')) return rect(CARD.x + 24, CARD.y + 22, 260, inB ? 36 : 30);
    if (el.classList.contains('rmc-a')) return rect(CARD.x + 24, CARD.y + 55, 260, 17);
    if (el.classList.contains('rmc-gbtn')) {
      return rect(CARD.x + 300, CARD.y + (inB ? 480 : 140), 100, inB ? 42 : 38);
    }
    if (el.classList.contains('rmc-gframe')) return rect(CARD.x + 7, CARD.y + 7, CARD.w - 14, 300);
    if (el.classList.contains('rmc-syn')) return rect(CARD.x + 19, CARD.y + 340, CARD.w - 38, 58);
    if (el.classList.contains('rmc-gs')) {
      const parent = el.closest('.rmc-gstats') as HTMLElement;
      const idx = Array.from(parent.querySelectorAll('.rmc-gs')).indexOf(el);
      return rect(CARD.x + 24 + idx * 90, CARD.y + (inB ? 430 : 480), 80, 36);
    }
    if (el.classList.contains('rmc-gdiv')) return rect(CARD.x + 110, CARD.y + 482, 1, 32);
  }
  return rect(CARD.x, CARD.y, CARD.w, CARD.h);
}

let rafCallbacks: Map<number, FrameRequestCallback>;
let rafNext: number;
let rafNow: number;

function installRaf() {
  rafCallbacks = new Map();
  rafNext = 1;
  rafNow = 0;
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((cb: FrameRequestCallback) => {
      const id = rafNext++;
      rafCallbacks.set(id, cb);
      return id;
    })
  );
  vi.stubGlobal(
    'cancelAnimationFrame',
    vi.fn((id: number) => {
      rafCallbacks.delete(id);
    })
  );
}

/** Run queued animation frames until the spring settles. */
function frames(max = 600) {
  let count = 0;
  while (rafCallbacks.size > 0 && count < max) {
    const batch = Array.from(rafCallbacks.entries());
    rafCallbacks.clear();
    rafNow += 32;
    for (const [, cb] of batch) cb(rafNow);
    count += 1;
  }
  if (rafCallbacks.size > 0) throw new Error('animation did not settle');
}

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  callback: ResizeObserverCallback;
  observe = vi.fn();
  disconnect = vi.fn();
  constructor(cb: ResizeObserverCallback) {
    this.callback = cb;
    MockResizeObserver.instances.push(this);
  }
}

/** Pointer events with an explicit pointerType, which jsdom's Event ignores. */
function firePointer(target: Element, type: string, pointerType: string, relatedTarget: EventTarget | null = null) {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'pointerType', { value: pointerType });
  Object.defineProperty(ev, 'relatedTarget', { value: relatedTarget });
  fireEvent(target, ev);
}

const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts');
const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

beforeEach(() => {
  installRaf();
  MockResizeObserver.instances = [];
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return geometry(this);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts);
  else delete (document as unknown as { fonts?: FontFaceSet }).fonts;
  if (originalMatchMedia) Object.defineProperty(window, 'matchMedia', originalMatchMedia);
});

describe('reading morph card motion helpers', () => {
  it('clamps, lerps and eases between bounds', () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(clamp01(0.5)).toBe(0.5);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(seg(-1, 0, 1)).toBe(0);
    expect(seg(2, 0, 1)).toBe(1);
    expect(seg(0.5, 0, 1)).toBe(0.5);
    expect(lead(-1, 2)).toBe(0);
    expect(lead(0.5, 2)).toBe(0.75);
    expect(lead(2, 3)).toBe(1);
  });

  it('steps the spring, wraps carousel offsets and cuts ink', () => {
    const [x, v] = springStep(0, 0, 1, 6, 1 / 60);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(1);
    expect(v).toBeGreaterThan(0);
    expect(ringOffset(0, 0, 3)).toBe(0);
    expect(ringOffset(0, 2.9, 3)).toBeCloseTo(0.1);
    expect(inkCut(10, 20, 15)).toEqual([15, 5]);
    expect(inkCut(10, 20, 5)).toEqual([20, 0]);
    expect(inkCut(10, 20, 50)).toEqual([0, 20]);
  });
});

describe('ReadingMorphCard', () => {
  it('loads only the first cover at high priority when asked', () => {
    const { container } = render(<ReadingMorphCard priority />);
    const slides = container.querySelectorAll('.rmc-slide');
    expect(slides[0]).toHaveAttribute('loading', 'eager');
    expect(slides[0]).toHaveAttribute('fetchpriority', 'high');
    expect(slides[1]).toHaveAttribute('loading', 'lazy');
    expect(slides[1]).not.toHaveAttribute('fetchpriority');
  });

  it('renders one readable copy of each string and morphs on hover and mouse-out', () => {
    const { container, unmount } = render(<ReadingMorphCard />);
    const card = screen.getByRole('group', { name: 'Cinderwake, by Tamsin Ardell' });
    expect(card).toHaveAttribute('aria-roledescription', 'book card');
    expect(card).toHaveAttribute('data-open', 'false');
    expect(card).toHaveAttribute('data-live', 'true');
    expect(card).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('heading', { level: 3, name: 'Cinderwake' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cinderwake' })).toBeNull();
    expect(screen.getAllByText('Cinderwake')).toHaveLength(1);
    expect(screen.getAllByText('by Tamsin Ardell')).toHaveLength(1);
    expect(screen.getAllByText('Resume Reading')).toHaveLength(1);
    expect(screen.getByText('Yesterday')).toBeInTheDocument();
    expect(container.querySelectorAll('.rmc-slide')).toHaveLength(5);
    expect(container.querySelector('.rmc-slide')).toHaveAttribute('loading', 'lazy');
    expect(screen.getByRole('button', { name: 'Resume Reading' })).toBeEnabled();
    const frame = container.querySelector('.rmc-frame') as HTMLElement;
    const ctl = container.querySelector('.rmc-ctl') as HTMLElement;
    const scrim = container.querySelector('.rmc-scrim') as HTMLElement;
    expect(frame.style.width).toBe('402px');
    expect(frame.style.borderRadius).toBe('23px');
    expect(ctl.style.opacity).toBe('0');
    expect(ctl.style.pointerEvents).toBe('none');
    expect(scrim.style.opacity).toBe('1');

    // Touch hover is ignored; mouse hover opens. Leaving and re-entering before
    // a frame coalesces into one running spring.
    firePointer(card, 'pointerover', 'touch');
    expect(card).toHaveAttribute('data-open', 'false');
    firePointer(card, 'pointerover', 'mouse');
    expect(card).toHaveAttribute('data-open', 'true');
    firePointer(card, 'pointerout', 'touch', document.body);
    expect(card).toHaveAttribute('data-open', 'true');
    firePointer(card, 'pointerout', 'mouse', document.body);
    expect(card).toHaveAttribute('data-open', 'false');
    firePointer(card, 'pointerover', 'mouse');
    expect(card).toHaveAttribute('data-open', 'true');
    act(() => frames());
    expect(frame.style.width).toBe('386px');
    expect(frame.style.height).toBe('300px');
    expect(frame.style.borderRadius).toBe('15px');
    expect(ctl.style.opacity).toBe('1');
    expect(ctl.style.pointerEvents).toBe('auto');
    expect(scrim.style.opacity).toBe('0');
    expect(screen.getByText('Yesterday')).toBeInTheDocument();
    // Default LTR keys: ArrowRight advances, ArrowLeft goes back.
    fireEvent.keyDown(card, { key: 'ArrowRight' });
    act(() => frames());
    expect(screen.getByRole('button', { name: 'Show scene 2 of 5' })).toHaveAttribute(
      'aria-current',
      'true'
    );
    fireEvent.keyDown(card, { key: 'ArrowLeft' });
    act(() => frames());
    expect(screen.getByRole('button', { name: 'Show scene 1 of 5' })).toHaveAttribute(
      'aria-current',
      'true'
    );

    firePointer(card, 'pointerout', 'mouse', document.body);
    act(() => frames());
    expect(frame.style.width).toBe('402px');
    expect(scrim.style.opacity).toBe('1');
    unmount();
  });

  it('opens on focus-visible, keeps focus inside and closes on an outside blur', () => {
    render(<ReadingMorphCard />);
    const card = screen.getByRole('group');
    const original = Element.prototype.matches;
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string
    ) {
      return selector === ':focus-visible' ? false : original.call(this, selector);
    });
    fireEvent.focus(card);
    expect(card).toHaveAttribute('data-open', 'false');
    spy.mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? true : original.call(this, selector);
    });
    fireEvent.focus(card);
    expect(card).toHaveAttribute('data-open', 'true');
    act(() => frames());
    fireEvent.blur(card, { relatedTarget: screen.getByRole('button', { name: 'Resume Reading' }) });
    expect(card).toHaveAttribute('data-open', 'true');
    fireEvent.blur(card, { relatedTarget: document.body });
    expect(card).toHaveAttribute('data-open', 'false');
    act(() => frames());
    // Escape also clears a focused open face.
    fireEvent.focus(card);
    expect(card).toHaveAttribute('data-open', 'true');
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(card).toHaveAttribute('data-open', 'false');
  });

  it('opens on focus when :focus-visible is unsupported', () => {
    render(<ReadingMorphCard />);
    const card = screen.getByRole('group');
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(() => {
      throw new Error('unsupported');
    });
    fireEvent.focus(card);
    expect(card).toHaveAttribute('data-open', 'true');
    spy.mockRestore();
    act(() => frames());
  });

  it('toggles a tapped-open face on touch, swallows both toggle clicks and closes on an outside pointerdown', () => {
    const onClick = vi.fn();
    render(
      <div onClick={onClick}>
        <ReadingMorphCard />
      </div>
    );
    const card = screen.getByRole('group');
    const action = screen.getByRole('button', { name: 'Resume Reading' });
    // Mouse pointerup is left to the normal click path.
    firePointer(card, 'pointerup', 'mouse');
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(card).toHaveAttribute('data-open', 'false');
    firePointer(action, 'pointerup', 'touch');
    expect(card).toHaveAttribute('data-open', 'false');
    const strayButton = document.createElement('button');
    card.appendChild(strayButton);
    firePointer(strayButton, 'pointerup', 'touch');
    expect(card).toHaveAttribute('data-open', 'false');
    strayButton.remove();

    // First touch tap opens the face and swallows the following click.
    firePointer(card, 'pointerdown', 'touch');
    firePointer(card, 'pointerup', 'touch');
    expect(card).toHaveAttribute('data-open', 'true');
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => frames());

    // Pointerdown inside keeps it open; outside closes it.
    firePointer(card, 'pointerdown', 'mouse');
    expect(card).toHaveAttribute('data-open', 'true');
    firePointer(document.body, 'pointerdown', 'mouse');
    expect(card).toHaveAttribute('data-open', 'false');
    act(() => frames());

    // Second tap returns the card to rest and swallows its click too, so
    // closing the face never activates the caller's handler.
    firePointer(card, 'pointerdown', 'touch');
    firePointer(card, 'pointerup', 'touch');
    fireEvent.click(card);
    expect(card).toHaveAttribute('data-open', 'true');
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => frames());
    firePointer(card, 'pointerdown', 'touch');
    firePointer(card, 'pointerup', 'touch');
    expect(card).toHaveAttribute('data-open', 'false');
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => frames());

    // A mouse click still reaches the caller once the touch taps are over.
    firePointer(card, 'pointerdown', 'mouse');
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(card).toHaveAttribute('data-open', 'false');
    act(() => frames());

    // Escape clears a tapped-open face too.
    firePointer(card, 'pointerdown', 'touch');
    firePointer(card, 'pointerup', 'touch');
    fireEvent.click(card);
    expect(card).toHaveAttribute('data-open', 'true');
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(card).toHaveAttribute('data-open', 'false');
    act(() => frames());
  });

  it('moves through a multi-scene carousel with arrows, dots, keys and custom labels', () => {
    const scenes = [
      { src: '/a.jpg', alt: 'Scene A' },
      { src: '/b.jpg', alt: 'Scene B' },
      { src: '/c.jpg', alt: 'Scene C' },
    ];
    const onClick = vi.fn();
    const { container } = render(
      <div onClick={onClick}>
        <ReadingMorphCard
          title="Trip"
          author="by Guide"
          synopsis="Three stops."
          scenes={scenes}
          stats={[
            { value: '1', label: 'One' },
            { value: '2', label: '' },
          ]}
          resumeLabel="Open"
          className="extra"
          dir="rtl"
          labels={{
            previousScene: 'Föregående',
            nextScene: 'Nästa',
            sceneLabel: (j, total) => `Bild ${j}/${total}`,
            roleDescription: 'kort',
          }}
        />
      </div>
    );
    const card = screen.getByRole('group', { name: 'Trip, by Guide' });
    expect(card).toHaveClass('rmc-card', 'extra');
    expect(card).toHaveAttribute('aria-roledescription', 'kort');
    expect(card).toHaveAttribute('dir', 'rtl');
    const prev = screen.getByRole('button', { name: 'Föregående' });
    const next = screen.getByRole('button', { name: 'Nästa' });
    const dots = [1, 2, 3].map((j) => screen.getByRole('button', { name: `Bild ${j}/3` }));
    expect(dots[0]).toHaveAttribute('aria-current', 'true');
    expect(screen.getByAltText('Scene A')).toBeInTheDocument();
    expect(screen.queryByAltText('Scene B')).toBeNull();
    expect(screen.getByText('One')).toBeInTheDocument();

    // Closed cards ignore arrows keys.
    fireEvent.keyDown(card, { key: 'ArrowLeft' });
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    firePointer(card, 'pointerover', 'mouse');
    act(() => frames());

    // RTL: ArrowLeft is next and ArrowRight is previous.
    fireEvent.keyDown(card, { key: 'ArrowLeft' });
    act(() => frames());
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    expect(screen.getByAltText('Scene B')).toBeInTheDocument();
    const slides = container.querySelectorAll('.rmc-slide');
    expect((slides[0] as HTMLElement).style.visibility).toBe('hidden');
    expect((slides[1] as HTMLElement).style.visibility).toBe('visible');
    expect((slides[2] as HTMLElement).style.transform).toContain('772px');
    fireEvent.keyDown(card, { key: 'ArrowRight' });
    act(() => frames());
    expect(dots[0]).toHaveAttribute('aria-current', 'true');
    fireEvent.keyDown(card, { key: 'a' });
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    fireEvent.click(next);
    act(() => frames());
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(prev);
    act(() => frames());
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    // Dot jumps wrap around the ring in both directions.
    fireEvent.click(dots[2]);
    act(() => frames());
    expect(dots[2]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(dots[0]);
    act(() => frames());
    expect(dots[0]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(dots[1]);
    act(() => frames());
    expect(dots[1]).toHaveAttribute('aria-current', 'true');

    // Carousel and action clicks stop at the card; the card click bubbles.
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
    firePointer(prev, 'pointerup', 'touch');
    firePointer(next, 'pointerup', 'touch');
    firePointer(dots[1], 'pointerup', 'touch');
  });

  it('reveals the light face on the first title tap, then opens on the next tap', () => {
    const onOpen = vi.fn();
    const onClick = vi.fn();
    render(
      <div onClick={onClick}>
        <ReadingMorphCard
          title="Fika"
          scenes={[{ src: '/one.jpg', alt: 'Only scene' }]}
          onOpen={onOpen}
        />
      </div>
    );
    const card = screen.getByRole('group', { name: 'Fika, by Tamsin Ardell' });
    const titleButton = screen.getByRole('button', { name: 'Fika' });

    // First title tap shows the light face only; the click is swallowed before
    // the title button can open the dialog.
    firePointer(titleButton, 'pointerdown', 'touch');
    firePointer(titleButton, 'pointerup', 'touch');
    expect(card).toHaveAttribute('data-open', 'true');
    fireEvent.click(titleButton);
    expect(onOpen).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    act(() => frames());

    // The next title tap opens once and still does not bubble to the caller.
    firePointer(titleButton, 'pointerdown', 'touch');
    firePointer(titleButton, 'pointerup', 'touch');
    fireEvent.click(titleButton);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
    act(() => frames());

    // A tap on the card body then returns it to rest.
    firePointer(card, 'pointerdown', 'touch');
    firePointer(card, 'pointerup', 'touch');
    fireEvent.click(card);
    expect(card).toHaveAttribute('data-open', 'false');
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
    act(() => frames());
  });

  it('hides carousel controls for a single scene and handles action, title and Enter activation', () => {
    const onResume = vi.fn();
    const onOpen = vi.fn();
    const onClick = vi.fn();
    render(
      <div onClick={onClick}>
        <ReadingMorphCard
          title="Fika"
          scenes={[{ src: '/one.jpg', alt: 'Only scene' }]}
          onResume={onResume}
          onOpen={onOpen}
          actionAriaLabel="Join — Fika"
        />
      </div>
    );
    const card = screen.getByRole('group', { name: 'Fika, by Tamsin Ardell' });
    expect(screen.getByAltText('Only scene')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next scene' })).toBeNull();
    // The title is a real heading with a button that opens once and does not bubble.
    const heading = screen.getByRole('heading', { level: 3, name: 'Fika' });
    const titleButton = within(heading).getByRole('button', { name: 'Fika' });
    fireEvent.click(titleButton);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
    const action = screen.getByRole('button', { name: 'Join — Fika' });
    expect(action).toBeEnabled();
    // Enter on a child control does not activate the card itself.
    fireEvent.keyDown(action, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledTimes(2);
    fireEvent.click(action);
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('disables the action when asked and keeps its accessible name', () => {
    const onResume = vi.fn();
    render(
      <ReadingMorphCard
        actionDisabled
        actionAriaLabel="Invite only — Fika"
        resumeLabel="Invite only"
        onResume={onResume}
      />
    );
    const action = screen.getByRole('button', { name: 'Invite only — Fika' });
    expect(action).toBeDisabled();
    fireEvent.click(action);
    expect(onResume).not.toHaveBeenCalled();
  });

  it('honours a forced face and ignores hover', () => {
    const { rerender } = render(<ReadingMorphCard open />);
    const card = screen.getByRole('group');
    expect(card).toHaveAttribute('data-open', 'true');
    firePointer(card, 'pointerover', 'mouse');
    firePointer(card, 'pointerout', 'mouse', document.body);
    expect(card).toHaveAttribute('data-open', 'true');
    act(() => frames());
    rerender(<ReadingMorphCard open={false} />);
    expect(card).toHaveAttribute('data-open', 'false');
    firePointer(card, 'pointerover', 'mouse');
    expect(card).toHaveAttribute('data-open', 'false');
    act(() => frames());
  });

  it('supports rest-only stats, empty stats and empty scenes', () => {
    const { rerender, container } = render(
      <ReadingMorphCard stats={[{ value: 'Only', label: 'Rest', restOnly: true }]} scenes={[]} />
    );
    expect(screen.getByText('Only')).toBeInTheDocument();
    expect(screen.getByText('Rest')).toBeInTheDocument();
    expect(container.querySelectorAll('.rmc-slide')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Previous scene' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show scene 5 of 5' })).toBeInTheDocument();
    act(() => frames());
    rerender(<ReadingMorphCard stats={[]} scenes={[{ src: '/one.jpg', alt: 'One' }]} />);
    expect(screen.queryByText('Only')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next scene' })).toBeNull();
    act(() => frames());
  });

  it('jumps instantly under reduced motion, re-measures on observer/font events and cleans up', async () => {
    const listeners: Record<string, Set<() => void>> = { loadingdone: new Set() };
    const mq = {
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((type: string, cb: () => void) => {
        if (type === 'change') listeners.change = listeners.change || new Set();
        listeners[type]?.add(cb);
      }),
      removeEventListener: vi.fn((type: string, cb: () => void) => {
        listeners[type]?.delete(cb);
      }),
      dispatchEvent: vi.fn(),
    };
    // Store the change listener through the same map.
    (listeners as Record<string, Set<() => void>>).change = new Set();
    mq.addEventListener = vi.fn((type: string, cb: () => void) => {
      listeners[type]?.add(cb);
    });
    Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: vi.fn(() => mq) });
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    let resolveReady!: () => void;
    const ready = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });
    const fonts = {
      ready,
      addEventListener: vi.fn((type: string, cb: () => void) => {
        listeners[type]?.add(cb);
      }),
      removeEventListener: vi.fn((type: string, cb: () => void) => {
        listeners[type]?.delete(cb);
      }),
    };
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });

    const { container, unmount } = render(<ReadingMorphCard />);
    expect(MockResizeObserver.instances).toHaveLength(1);
    const observer = MockResizeObserver.instances[0];
    expect(observer.observe).toHaveBeenCalled();
    const card = screen.getByRole('group');
    const frame = container.querySelector('.rmc-frame') as HTMLElement;

    firePointer(card, 'pointerover', 'mouse');
    act(() => frames());
    expect(frame.style.width).toBe('386px');

    // Resize and webfont callbacks re-measure while the card is mounted.
    act(() => observer.callback([], observer as unknown as ResizeObserver));
    const onLoadingDone = Array.from(listeners.loadingdone)[0];
    onLoadingDone();
    resolveReady();
    await ready;
    await Promise.resolve();

    // Leaving reduced motion brings the spring back.
    mq.matches = false;
    listeners.change.forEach((cb) => cb());
    firePointer(card, 'pointerout', 'mouse', document.body);
    act(() => frames());
    expect(frame.style.width).toBe('402px');

    // Unmounting mid-flight cancels the frame and removes listeners.
    firePointer(card, 'pointerover', 'mouse');
    unmount();
    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(observer.disconnect).toHaveBeenCalled();
    expect(fonts.removeEventListener).toHaveBeenCalled();
    expect(mq.removeEventListener).toHaveBeenCalled();
    onLoadingDone();

    // A webfont promise that resolves after unmount is also ignored.
    let resolveLate!: () => void;
    const lateReady = new Promise<void>((resolve) => {
      resolveLate = resolve;
    });
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: lateReady, addEventListener: vi.fn(), removeEventListener: vi.fn() },
    });
    const late = render(<ReadingMorphCard />);
    late.unmount();
    resolveLate();
    await lateReady;
    await Promise.resolve();
  });

  it('renders the title as a link with openHref: plain clicks open, modified clicks keep native behavior, touch reveal still needs two taps', () => {
    const onOpen = vi.fn();
    const onClick = vi.fn();
    render(
      <div onClick={onClick}>
        <ReadingMorphCard
          title="Fika"
          scenes={[{ src: '/one.jpg', alt: 'Only scene' }]}
          onOpen={onOpen}
          openHref="/sv/events/e1"
        />
      </div>
    );
    const card = screen.getByRole('group', { name: 'Fika, by Tamsin Ardell' });
    const link = screen.getByRole('link', { name: 'Fika' });
    expect(link).toHaveAttribute('href', '/sv/events/e1');
    expect(link).toHaveClass('rmc-open');
    expect(link).toHaveAttribute('draggable', 'false');

    // A plain click opens the dialog once and does not bubble to the card.
    fireEvent.click(link);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();

    // Modified and middle clicks are left to the browser's native behavior.
    const guard = (e: Event) => e.preventDefault();
    document.addEventListener('click', guard, true);
    try {
      for (const init of [
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
        { altKey: true },
        { button: 1 },
      ]) {
        fireEvent.click(link, init);
      }
    } finally {
      document.removeEventListener('click', guard, true);
    }
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
    act(() => frames());

    // Touch: the first tap only reveals the light face (the click is swallowed
    // before the link can navigate), the second tap opens the dialog.
    firePointer(link, 'pointerdown', 'touch');
    firePointer(link, 'pointerup', 'touch');
    expect(card).toHaveAttribute('data-open', 'true');
    fireEvent.click(link);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
    act(() => frames());

    firePointer(link, 'pointerdown', 'touch');
    firePointer(link, 'pointerup', 'touch');
    fireEvent.click(link);
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onClick).not.toHaveBeenCalled();
    act(() => frames());
  });

  it('keeps offscreen cards on the rest face until they approach the viewport', () => {
    const callbacks: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    const observed: Element[] = [];
    let disconnected = 0;
    class FakeIntersectionObserver {
      constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
        callbacks.push(cb);
      }
      observe(el: Element) {
        observed.push(el);
      }
      disconnect() {
        disconnected += 1;
      }
    }
    const onResume = vi.fn();
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    try {
      const { container, unmount } = render(<ReadingMorphCard onResume={onResume} />);
      const card = screen.getByRole('group', { name: 'Cinderwake, by Tamsin Ardell' });
      expect(observed).toHaveLength(1);
      expect(card).not.toHaveAttribute('data-live');
      // The static rest face keeps the real content readable and usable —
      // heading, stats, join button — without the decorative ghost and ink
      // twins, until the card is near the viewport.
      expect(container.querySelector('.rmc-static')).not.toBeNull();
      expect(screen.getByRole('heading', { level: 3, name: 'Cinderwake' })).toBeInTheDocument();
      expect(screen.getByText('38%')).toBeInTheDocument();
      expect(container.querySelector('.rmc-ghost-b')).toBeNull();
      expect(container.querySelector('.rmc-inkd')).toBeNull();
      // Keyboard focus on a static control keeps it mounted (no DOM swap under
      // the user), and the static join button still works.
      const join = screen.getByRole('button', { name: 'Resume Reading' });
      join.focus();
      expect(join).toHaveFocus();
      expect(card).not.toHaveAttribute('data-live');
      fireEvent.click(join);
      expect(onResume).toHaveBeenCalledTimes(1);
      expect(card).not.toHaveAttribute('data-live');

      act(() => callbacks[0]([{ isIntersecting: false }]));
      expect(card).not.toHaveAttribute('data-live');

      act(() => callbacks[0]([{ isIntersecting: true }]));
      expect(card).toHaveAttribute('data-live', 'true');
      expect(container.querySelector('.rmc-static')).toBeNull();
      expect(container.querySelector('.rmc-ghost-b')).not.toBeNull();
      expect(container.querySelector('.rmc-inkd')).not.toBeNull();
      expect(disconnected).toBe(1);

      unmount();
      expect(disconnected).toBe(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('ReadingMorphCardStyles', () => {
  it('renders the card stylesheet once and the card no longer inlines a copy', () => {
    const sheet = render(<ReadingMorphCardStyles />);
    expect(sheet.container.querySelector('style')?.textContent).toContain('.rmc-card{');
    sheet.unmount();

    const card = render(<ReadingMorphCard />);
    expect(card.container.querySelector('style')).toBeNull();
    card.unmount();
  });
});

describe('text direction', () => {
  it.each([
    ['🍸 Bar Hopping', 'ltr'],
    ['«شب شعر» Stockholm', 'rtl'],
    ['2027', null],
  ])('reads the direction of %s from its first letter', (title, expected) => {
    const { container } = render(<ReadingMorphCard title={title} dir="rtl" />);
    const card = container.querySelector('.rmc-card') as HTMLElement;
    expect(card.getAttribute('data-title-dir')).toBe(expected);
  });
});
