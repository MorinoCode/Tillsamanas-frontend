'use client';

/**
 * Liquid Glass Navbar, adapted from Nimbus UI "Waterline" by
 * guglielmogiannattasio.it (21st.dev/@gughigug/components/liquid-glass-navbar).
 *
 * A pill of water. The active drop stretches toward the current item, splits
 * into droplets on long jumps and merges back with a ripple. The cursor lifts a
 * meniscus and every press sends a wave along the pill. A small WebGL shader
 * draws the water, only while the pill is on screen and for a few seconds after
 * the last change; without WebGL the drop is plain CSS.
 *
 * The parent owns the active item: links navigate, and the route decides.
 */

import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './liquid-glass-shader';
import './liquid-glass-navbar.css';

export interface LiquidNavItem {
  href: string;
  label: string;
  badge?: React.ReactNode;
}

interface LiquidNavbarProps {
  items: LiquidNavItem[];
  /** Index of the current item, or -1 when the page is not in the bar. */
  active: number;
  ariaLabel: string;
  className?: string;
}

/** Canvas bleed around the pill, for shadows and ripples. Mirrored in the CSS. */
const PAD = 14;
/** Padding between the pill's edge and its items. Mirrored in the CSS. */
const INSET = 5;
const MAX_DPR = 2;
/** The water ripples on its own this long after the last change, then rests. */
const AMBIENT_MS = 6000;
const UNIFORMS = ['uRes', 'uDpr', 'uTime', 'uPill', 'uBlob', 'uSy', 'uRip', 'uMouse', 'uAmb'] as const;

type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
interface Body { x: number; v: number }
interface Droplet { x: number; y: number; vx: number; vy: number; r: number; k: number }
interface Ripple { x: number; y: number; age: number; amp: number }

function makeState() {
  return {
    /** Two bodies on springs; the drop is stretched between them. */
    a: { x: 0, v: 0 } as Body,
    b: { x: 0, v: 0 } as Body,
    squash: { s: 1, v: 0 },
    lead: 0,
    lagUntil: 0,
    droplets: [] as Droplet[],
    ripples: [] as Ripple[],
    target: { x: 0, y: 0, half: 0, r: 0 },
    half: 0,
    mouse: { x: 0, y: 0, lift: 0, on: false },
    moving: false,
    split: false,
    ready: false,
    w: 0,
    h: 0,
    visible: false,
    reduce: false,
    raf: 0,
    last: 0,
    restAt: 0,
    time: 0,
    water: null as { gl: WebGLRenderingContext; u: Uniforms } | null,
  };
}
type State = ReturnType<typeof makeState>;

const pixelRatio = () => Math.min(window.devicePixelRatio, MAX_DPR);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function initWater(canvas: HTMLCanvasElement): State['water'] {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  // A shader that failed to compile also fails the link.
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])
  ) as Uniforms;
  return { gl, u };
}

/** How far the drop is pulled apart: 0 is a whole drop, 1 is a broken neck. */
function stretch(s: State, half: number): number {
  return Math.min(Math.abs(s.a.x - s.b.x) / (2 * (half + s.target.r) || 1), 1);
}

function drawWater({ gl, u }: NonNullable<State['water']>, s: State): void {
  const { target } = s;
  const thin = stretch(s, s.half);
  const [head, tail] = s.lead === 0 ? [s.a, s.b] : [s.b, s.a];
  const blobs = new Float32Array(24);
  blobs.set([
    head.x, target.y, s.half * (1 - 0.25 * thin), target.r * (1 - 0.12 * thin),
    tail.x, target.y, s.half * (1 - 0.8 * thin), target.r * (1 - 0.5 * thin),
  ]);
  s.droplets.slice(0, 4).forEach((d, i) => blobs.set([d.x, d.y, 0, d.r], 8 + i * 4));
  const squash = new Float32Array(6).fill(1);
  squash[0] = squash[1] = s.squash.s;
  const ripples = new Float32Array(24);
  s.ripples.slice(-6).forEach((p, i) => ripples.set([p.x, p.y, p.age, p.amp], i * 4));

  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.uniform2f(u.uRes, s.w + PAD * 2, s.h + PAD * 2);
  gl.uniform1f(u.uDpr, pixelRatio());
  gl.uniform1f(u.uTime, s.time);
  gl.uniform4f(u.uPill, PAD, PAD, s.w, s.h);
  gl.uniform4fv(u.uBlob, blobs);
  gl.uniform1fv(u.uSy, squash);
  gl.uniform4fv(u.uRip, ripples);
  gl.uniform3f(u.uMouse, s.mouse.x, s.mouse.y, s.mouse.lift);
  gl.uniform1f(u.uAmb, s.reduce ? 0 : 1);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function drawCssDrop(drop: HTMLElement, s: State): void {
  const r = s.target.r * (1 - 0.3 * stretch(s, s.half));
  const reach = s.half + r;
  drop.style.width = `${Math.abs(s.a.x - s.b.x) + 2 * reach}px`;
  drop.style.transform = `translateX(${Math.min(s.a.x, s.b.x) - reach - PAD}px) scaleY(${s.squash.s})`;
}

/** Break the neck: throw droplets between the tail and the head. */
function splitDrop(s: State): void {
  const [tail, head] = s.lead === 0 ? [s.b, s.a] : [s.a, s.b];
  s.split = true;
  s.droplets = [0.3, 0.5, 0.72].map((t, i) => ({
    x: tail.x + (head.x - tail.x) * t + (Math.random() - 0.5) * 6,
    y: s.target.y + (Math.random() - 0.5) * 10,
    vx: (tail.v + head.v) * 0.45,
    vy: (Math.random() - 0.5) * 60,
    r: 5 + Math.random() * 3 - i * 0.5,
    k: 70 + Math.random() * 90,
  }));
}

/** Advance both bodies; returns true once the drop has come to rest. */
function stepDrop(s: State, dt: number, now: number): boolean {
  const { target } = s;
  const low = PAD + INSET + s.half + target.r - 3;
  const high = PAD + s.w - INSET - s.half - target.r + 3;
  let still = true;
  [s.a, s.b].forEach((body, i) => {
    const leads = i === s.lead;
    const [spring, damping] = leads ? [210, 25] : [72, 13];
    const lag = !leads && now < s.lagUntil ? 0.08 : 1;
    body.v += (spring * (target.x - body.x) - damping * body.v) * dt * lag;
    body.x += body.v * dt;
    if (body.x < low || body.x > high) {
      s.squash.v -= Math.min(Math.abs(body.v), 900) * 0.0016;
      body.x = clamp(body.x, low, high);
      body.v *= -0.25;
    }
    if (Math.abs(target.x - body.x) > 0.3 || Math.abs(body.v) > 3) still = false;
  });

  const speed = Math.min(Math.abs([s.a, s.b][s.lead].v) / 1500, 1);
  s.squash.v += (280 * (1 - 0.2 * speed - s.squash.s) - 9 * s.squash.v) * dt;
  s.squash.s += s.squash.v * dt;
  if (Math.abs(s.squash.s - 1) > 0.002 || Math.abs(s.squash.v) > 0.02) still = false;

  const r = target.r * (1 - 0.3 * stretch(s, target.half));
  const gap = Math.abs(s.a.x - s.b.x) - 2 * target.half - 2 * r;
  if (s.moving && !s.split && gap > -6) splitDrop(s);

  s.droplets = s.droplets
    .map((d) => {
      const vx = d.vx + (d.k * (target.x - d.x) - 9 * d.vx) * dt;
      const vy = d.vy + (90 * (target.y - d.y) - 7 * d.vy) * dt;
      const x = clamp(d.x + vx * dt, PAD + 8 + d.r, PAD + s.w - 8 - d.r);
      const y = clamp(d.y + vy * dt, target.y - target.r + d.r, target.y + target.r - d.r);
      const swallowed = Math.abs(target.x - x) < target.half + target.r * 0.5;
      return { ...d, x, y, vx, vy, r: swallowed ? d.r - dt * 26 : d.r };
    })
    .filter((d) => d.r > 0.6);
  return still && s.droplets.length === 0;
}

function step(s: State, dt: number, now: number): void {
  const { target } = s;
  s.time += dt;
  s.half += (target.half - s.half) * Math.min(1, dt * 12);
  if (s.reduce) {
    s.a = { x: target.x, v: 0 };
    s.b = { x: target.x, v: 0 };
    s.half = target.half;
    s.moving = false;
  } else if (stepDrop(s, dt, now) && s.moving) {
    s.moving = false;
    s.ripples.push({ x: target.x, y: target.y, age: 0, amp: s.split ? 1.2 : 0.7 });
  }
  s.ripples = s.ripples
    .map((ripple) => ({ ...ripple, age: ripple.age + dt }))
    .filter((ripple) => ripple.age < 2.4);
  s.mouse.lift += (Number(s.mouse.on) - s.mouse.lift) * Math.min(1, dt * 7);
}

export const LiquidNavbar: React.FC<LiquidNavbarProps> = ({
  items,
  active,
  ariaLabel,
  className = '',
}) => {
  const navRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dropRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const state = useRef<State>(null as unknown as State);
  state.current ??= makeState();
  const [hasWater, setHasWater] = useState(false);

  const loop = useCallback(() => {
    const s = state.current;
    s.restAt = performance.now() + AMBIENT_MS;
    if (s.raf || !s.visible) return;
    s.last = performance.now();
    const tick = (now: number) => {
      const dt = clamp((now - s.last) / 1000, 0, 1 / 30);
      s.last = now;
      step(s, dt, now);
      if (s.water) drawWater(s.water, s);
      else drawCssDrop(dropRef.current!, s);
      const busy = s.moving || s.ripples.length > 0 || s.mouse.lift > 0.01;
      const ambient = s.water !== null && !s.reduce && now < s.restAt;
      s.raf = s.visible && (ambient || busy) ? requestAnimationFrame(tick) : 0;
    };
    s.raf = requestAnimationFrame(tick);
  }, []);

  /** Read the layout and send the drop to the active item. */
  const measure = useCallback(() => {
    const s = state.current;
    const nav = navRef.current!;
    const canvas = canvasRef.current!;
    s.w = nav.offsetWidth;
    s.h = nav.offsetHeight;
    const dpr = pixelRatio();
    const width = s.w + PAD * 2;
    const height = s.h + PAD * 2;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const item = itemRefs.current[active];
    if (!item) {
      // This page is not in the bar: no drop, and the next one appears in place.
      s.target = { ...s.target, half: 0, r: 0 };
      s.half = 0;
      s.droplets = [];
      s.moving = false;
      s.ready = false;
      loop();
      return;
    }
    const r = item.offsetHeight / 2;
    const half = Math.max(0, item.offsetWidth / 2 - r);
    const x = PAD + item.offsetLeft + item.offsetWidth / 2;
    if (!s.ready) {
      s.a = { x, v: 0 };
      s.b = { x, v: 0 };
      s.half = half;
      s.ready = true;
    } else if (Math.abs(x - s.target.x) > 0.5) {
      s.lead = Math.abs(x - s.a.x) <= Math.abs(x - s.b.x) ? 0 : 1;
      s.lagUntil = performance.now() + 70;
      s.moving = true;
      s.split = false;
    }
    s.target = { x, y: PAD + item.offsetTop + r, half, r };
    loop();
  }, [active, loop]);

  useLayoutEffect(measure, [measure]);

  // Both observers use layout effects: React clears the refs before it runs the
  // cleanup of a plain effect, and a callback in between would find them null.

  // Late fonts, a new language or a badge change the pill's width.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      if (navRef.current!.offsetWidth === state.current.w) return;
      state.current.ready = false;
      measure();
    });
    observer.observe(navRef.current!);
    return () => observer.disconnect();
  }, [measure]);

  useLayoutEffect(() => {
    const s = state.current;
    const canvas = canvasRef.current!;
    s.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let started = false;
    const onLost = (event: Event) => {
      event.preventDefault();
      s.water = null;
      setHasWater(false);
      loop();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    // Phones never show this bar, so the shader waits until it is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      s.visible = entry.isIntersecting;
      if (s.visible && !started) {
        started = true;
        s.water = initWater(canvas);
        setHasWater(s.water !== null);
      }
      loop();
    });
    observer.observe(navRef.current!);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      observer.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      s.visible = false;
    };
  }, [loop]);

  const toLocal = (event: React.PointerEvent) => {
    const box = navRef.current!.getBoundingClientRect();
    return { x: event.clientX - box.left + PAD, y: event.clientY - box.top + PAD };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const { mouse } = state.current;
    state.current.mouse = { ...mouse, ...toLocal(event), on: true };
    loop();
  };

  const onPointerLeave = () => {
    state.current.mouse.on = false;
    loop();
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (state.current.reduce) return;
    state.current.ripples.push({ ...toLocal(event), age: 0, amp: 0.8 });
    loop();
  };

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className={`nimbus-nav ${className}`}
      data-gl={hasWater ? 'on' : 'off'}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
    >
      <span className="nimbus-glass" aria-hidden="true" />
      <canvas className="nimbus-water" ref={canvasRef} aria-hidden="true" />
      <span className="nimbus-drop" ref={dropRef} aria-hidden="true" />
      {items.map((item, index) => (
        <Link
          key={item.href}
          ref={(element) => {
            itemRefs.current[index] = element;
          }}
          href={item.href}
          className="nimbus-item"
          aria-current={
            index !== active ? undefined : item.href.includes('#') ? 'location' : 'page'
          }
        >
          {item.label}
          {item.badge}
        </Link>
      ))}
    </nav>
  );
};
