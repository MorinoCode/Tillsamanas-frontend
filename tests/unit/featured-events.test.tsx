import React from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeaturedEvents } from '@/components/app/FeaturedEvents';
import { cardWidth, copiesNeeded, layoutSlots, ringDistance } from '@/lib/curvedCarousel';
import { makeHomeCard, renderWithApp, routerMock } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

const cards = [makeHomeCard({ id: 'c1' }), makeHomeCard({ id: 'c2', linkUrl: 'https://ok.test/x' })];

describe('curved carousel geometry', () => {
  it('keeps the middle flat and swells symmetrically towards the edges', () => {
    const slots = layoutSlots(0, 8, 1440);
    expect(slots[0].clipPath).toBe('none');
    expect(slots[1].clipPath).toBe('none');
    expect(slots[2].clipPath).toContain('path(');
    expect(slots[6].clipPath).toBe(slots[2].clipPath);
    expect(slots[2].transformOrigin).toBe('0 50%');
    expect(slots[6].transformOrigin).toBe('100% 50%');
  });

  it('only wraps a slot around while it is off screen', () => {
    expect(ringDistance(7, 0, 8)).toBe(-1);
    for (const viewport of [320, 768, 1440, 2560]) {
      for (const count of [1, 2, 3]) {
        const slots = count * copiesNeeded(count, viewport);
        expect((slots / 2 - 0.5) * cardWidth(viewport)).toBeGreaterThan(viewport / 2);
      }
    }
  });
});

describe('FeaturedEvents', () => {
  beforeEach(() => {
    stubGuestBoundary({ events: [] });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  const setup = async () => {
    await renderWithApp(<FeaturedEvents cards={cards} lang="en" />, { pathname: '/en' });
    const list = screen.getAllByRole('list')[0];
    return { list, slots: Array.from(list.children) as HTMLElement[] };
  };
  const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const centred = (slots: HTMLElement[]) =>
    slots.findIndex((slot) => slot.style.transform.startsWith(`translateX(${-cardWidth(1440) / 2}px)`));
  const liveSlots = (slots: HTMLElement[]) => slots.filter((slot) => !slot.hasAttribute('aria-hidden'));

  it('steps by itself, exposes each card once and holds still under the mouse', async () => {
    const { list, slots } = await setup();
    expect(slots.length).toBeGreaterThan(cards.length);
    expect(liveSlots(slots)).toHaveLength(cards.length);
    expect(centred(slots)).toBe(0);

    await pass(3700);
    expect(centred(slots)).toBe(1);

    fireEvent.pointerEnter(slots[4], { pointerType: 'mouse' });
    expect(slots[4]).not.toHaveAttribute('aria-hidden');
    await pass(6000);
    expect(centred(slots)).toBe(1);

    fireEvent.pointerLeave(list);
    await pass(3000);
    expect(centred(slots)).toBe(2);
  });

  it('opens the card link in the visitor language, or an outside address', async () => {
    const { slots } = await setup();
    const link = (slot: HTMLElement) => slot.querySelector('a') as HTMLElement;
    expect(link(slots[0])).toHaveTextContent('Card en');
    expect(link(slots[0])).toHaveAttribute('href', '/en/events');
    expect(link(slots[1])).toHaveAttribute('href', 'https://ok.test/x');

    routerMock.push.mockClear();
    fireEvent.click(slots[0].querySelector('article') as HTMLElement);
    expect(routerMock.push).toHaveBeenCalledExactlyOnceWith('/en/events');

    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    fireEvent.click(slots[1].querySelector('article') as HTMLElement);
    vi.unstubAllGlobals();
    expect(assign).toHaveBeenCalledExactlyOnceWith('https://ok.test/x');
  });

  it('follows a swipe, but not a tap or a mouse press', async () => {
    const { list, slots } = await setup();
    const drag = async (pointerType: string, to: number) => {
      const at = (type: string, clientX: number) => {
        const event = new MouseEvent(type, { bubbles: true, clientX });
        Object.defineProperty(event, 'pointerType', { value: pointerType });
        fireEvent(list, event);
      };
      at('pointerdown', 200);
      at('pointerup', to);
      await pass(1000);
    };
    await drag('mouse', 50);
    await drag('touch', 190);
    expect(centred(slots)).toBe(0);
    await drag('touch', 300);
    expect(centred(slots)).toBe(slots.length - 1);
    await drag('touch', 100);
    expect(centred(slots)).toBe(0);
  });

  it('centres a card reached by keyboard and leaves a clicked one in place', async () => {
    const { slots } = await setup();
    const card = slots[slots.length - 1].querySelector('[role="group"]') as HTMLElement;
    const matches = vi.spyOn(card, 'matches').mockReturnValue(false);
    fireEvent.focus(card);
    await pass(1000);
    expect(centred(slots)).toBe(0);
    matches.mockReturnValue(true);
    fireEvent.focus(card);
    await pass(1000);
    expect(centred(slots)).toBe(slots.length - 1);
  });

  it('does not move by itself, or animate, when reduced motion is requested', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...original(query), matches: true })) as never;
    const { slots } = await setup();
    await pass(6000);
    expect(centred(slots)).toBe(0);
    const card = slots[1].querySelector('[role="group"]') as HTMLElement;
    vi.spyOn(card, 'matches').mockReturnValue(true);
    fireEvent.focus(card);
    await pass(50);
    window.matchMedia = original;
    expect(centred(slots)).toBe(1);
  });
});
