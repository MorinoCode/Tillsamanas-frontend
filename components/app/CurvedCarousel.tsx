'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cardWidth, copiesNeeded, layoutSlots, ringDistance } from '@/lib/curvedCarousel';
import styles from './CurvedCarousel.module.css';

const STEP_EVERY_MS = 2600;
const STEP_MS = 900;
const SWIPE_PX = 40;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** Endless row of `count` cards that steps one card at a time and swells at the screen edges. */
export function CurvedCarousel({
  count,
  renderCard,
}: {
  count: number;
  /** Draws one card, `--card-height` tall; the row repeats it as often as the screen needs. */
  renderCard: (index: number) => React.ReactNode;
}) {
  const track = useRef<HTMLUListElement>(null);
  const position = useRef(0);
  const frame = useRef(0);
  const swipeFrom = useRef<number | null>(null);
  // 0 until the browser has measured the page: the server renders each card once.
  const [viewport, setViewport] = useState(0);
  const [centre, setCentre] = useState(0);
  const [hovered, setHovered] = useState(-1);

  const slots = viewport ? count * copiesNeeded(count, viewport) : count;

  useEffect(() => {
    const measure = () => setViewport(track.current!.clientWidth);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Runs after every render, so new slots are placed before they can be seen.
  const paint = () => {
    if (!viewport) return;
    const placed = layoutSlots(position.current, slots, viewport);
    Array.from(track.current!.children).forEach((node, i) => {
      Object.assign((node as HTMLElement).style, placed[i]);
    });
  };
  const paintRef = useRef(paint);
  useLayoutEffect(() => {
    paintRef.current = paint;
    paint();
  });

  const glideTo = (target: number) => {
    cancelAnimationFrame(frame.current);
    const from = position.current;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : STEP_MS;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      position.current = from + (target - from) * easeInOut(t);
      paintRef.current();
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const step = (by: number) => {
    const next = Math.round(position.current) + by;
    setCentre(next);
    glideTo(next);
  };
  const autoStep = () => {
    // Hold still while someone reads a card (hover, focus or tap) or has a dialog open.
    const isBusy =
      hovered >= 0 ||
      track.current!.querySelector('[data-open="true"]') ||
      document.querySelector('[aria-modal="true"]') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isBusy) step(1);
  };
  const autoStepRef = useRef(autoStep);
  autoStepRef.current = autoStep;

  useEffect(() => {
    const timer = setInterval(() => autoStepRef.current(), STEP_EVERY_MS);
    return () => clearInterval(timer);
    // Every step, swipes included, restarts the wait.
  }, [centre]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** One copy of each card is real to keyboards and screen readers, plus whichever is under the mouse. */
  const isLive = (i: number) => {
    const d = ringDistance(i, centre, slots) + Math.floor(count / 2);
    return i === hovered || (d >= 0 && d < count);
  };

  return (
    <ul
      ref={track}
      dir="ltr"
      className={`${styles.track} ${viewport ? styles.curved : ''}`}
      onPointerLeave={() => setHovered(-1)}
      onPointerDown={(e) => {
        swipeFrom.current = e.pointerType === 'mouse' ? null : e.clientX;
      }}
      onPointerUpCapture={(e) => {
        const moved = swipeFrom.current === null ? 0 : e.clientX - swipeFrom.current;
        if (Math.abs(moved) < SWIPE_PX) return;
        // A swipe is not a tap: keep it from opening the card underneath.
        e.stopPropagation();
        step(moved < 0 ? 1 : -1);
      }}
    >
      {Array.from({ length: slots }, (_, i) => {
        const live = isLive(i);
        return (
          <li
            key={i}
            className={styles.slot}
            data-morph-host=""
            style={viewport ? { width: cardWidth(viewport) } : undefined}
            aria-hidden={live ? undefined : true}
            onPointerEnter={() => setHovered(i)}
            onFocus={(e) => {
              // Bring a card reached by keyboard to the middle; a click must not move it.
              if ((e.target as HTMLElement).matches(':focus-visible'))
                glideTo(position.current + ringDistance(i, position.current, slots));
            }}
          >
            <div inert={!live}>{renderCard(i % count)}</div>
          </li>
        );
      })}
    </ul>
  );
}
