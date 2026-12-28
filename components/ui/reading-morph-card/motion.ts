import { EVENT_PLACEHOLDER, SHARE_IMAGE_URL } from '@/lib/images';

export interface ReadingStat {
  value: string;
  label: string;
  /** Shown only on the dark face (the light face keeps three stats beside the button). */
  restOnly?: boolean;
}

export interface ReadingScene {
  src: string;
  alt: string;
}

export interface ReadingMorphCardLabels {
  /** Screen-reader role description, e.g. "event card". */
  roleDescription?: string;
  previousScene?: string;
  nextScene?: string;
  sceneLabel?: (index: number, total: number) => string;
}

export interface ReadingMorphCardProps {
  title?: string;
  author?: string;
  synopsis?: string;
  stats?: ReadingStat[];
  /** The first scene is the cover painting; the rest join it in the carousel. */
  scenes?: ReadingScene[];
  resumeLabel?: string;
  onResume?: () => void;
  /** Keyboard activation of the card itself (Enter); pointer clicks bubble to the caller's wrapper. */
  onOpen?: () => void;
  /**
   * When set, the title is a real link to this URL: plain clicks still call
   * `onOpen`, while modified/middle clicks and touch reveals keep native
   * browser behavior (open in new tab, copy link address).
   */
  openHref?: string;
  /** Force a face: true = light, false = dark. Leave undefined for hover/focus/tap. */
  open?: boolean;
  /**
   * Load the cover image at once with high fetch priority (the first card on a
   * list, which can be the LCP element); every other cover stays lazy.
   */
  priority?: boolean;
  /** Card width; it never grows past its container. */
  width?: string;
  /** Card height. Must be a definite length. */
  height?: string;
  className?: string;
  labels?: ReadingMorphCardLabels;
  actionDisabled?: boolean;
  actionAriaLabel?: string;
  /** Writing direction; omit to inherit the document direction. */
  dir?: 'ltr' | 'rtl';
}

export type Box = { x: number; y: number; w: number; h: number };

export type Geo = {
  frame: [Box, Box];
  title: [Box, Box];
  author: [Box, Box];
  btn: [Box, Box];
  stats: [Box, Box][];
  dividers: Box[];
  synopsis: Box;
};

export type Live = {
  frame: HTMLDivElement;
  scrim: HTMLDivElement;
  ctl: HTMLDivElement | null;
  title: HTMLElement;
  author: HTMLDivElement;
  btn: HTMLButtonElement;
  btnShadow: HTMLDivElement;
  glass: HTMLSpanElement;
  solid: HTMLSpanElement;
  labelL: HTMLSpanElement;
  labelD: HTMLSpanElement;
  syn: HTMLParagraphElement;
  slides: HTMLImageElement[];
  stats: HTMLDivElement[];
  dividers: HTMLDivElement[];
};

export type AnimState = {
  m: number;
  mv: number;
  s: number;
  sv: number;
  raf: number;
  last: number;
  reduced: boolean;
};

export const DEFAULT_SCENES: ReadingScene[] = [
  { src: '/assets/images/launch/launch-02.jpg', alt: 'Guests at a Tillsamanas gathering' },
  { src: '/assets/images/launch/launch-04.jpg', alt: 'A Tillsamanas evening event' },
  { src: '/assets/images/about/dj-tillsamanas.jpg', alt: 'DJ at a Tillsamanas gathering' },
  { src: EVENT_PLACEHOLDER, alt: 'Tillsamanas event illustration' },
  { src: SHARE_IMAGE_URL.en, alt: 'Tillsamanas community' },
];

export const DEFAULT_STATS: ReadingStat[] = [
  { value: '38%', label: 'Progress' },
  { value: '31 min', label: 'Avg. Session' },
  { value: '164', label: 'Pages Read' },
  { value: 'Yesterday', label: 'Last Read', restOnly: true },
];

export const R_OUT = 22;
export const INSET = 7;
export const R_IN = R_OUT - INSET;
export const OMEGA = 6;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Title size on the dark rest face and on the open light face. */
export const TITLE_REST_PX = 30;
export const TITLE_OPEN_PX = 28;
/** A host can shrink the titles of its cards with `--rmc-title-scale`. */
export const titleSize = (px: number) => `calc(${px}px * var(--rmc-title-scale, 1))`;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Progress of x through [a, b], eased in and out. */
export function seg(x: number, a: number, b: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** One exact step of a critically damped spring: no overshoot, reversible mid-flight. */
export function springStep(x: number, v: number, target: number, omega: number, dt: number) {
  const d = x - target;
  const c = v + omega * d;
  const e = Math.exp(-omega * dt);
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e];
}

/** Offset, in slide widths, of slide j from the carousel position s on a ring of n slides. */
export function ringOffset(j: number, s: number, n: number) {
  const k = j + n * Math.round((s - j) / n);
  return k - s;
}

/** Leading curve: reaches its end before p does (power 2 or 3). */
export const lead = (p: number, k: number) => 1 - Math.pow(1 - clamp01(p), k);

/** Clip insets for a box (top y, height h) split at the frame edge fb: [light ink bottom inset, dark ink top inset]. */
export function inkCut(y: number, h: number, fb: number) {
  const cut = Math.min(Math.max(fb - y, 0), h);
  return [h - cut, cut];
}

/** Measure both ghost faces relative to the card bounding box. */
export function measureMorphGeometry(
  card: HTMLDivElement,
  ghostA: HTMLDivElement,
  ghostB: HTMLDivElement,
  stats: ReadingStat[]
): Geo {
  // The live layers take over from the server-rendered rest face from here on.
  card.dataset.live = 'true';
  // A transformed host (the landing carousel) would skew every rect, so measure it untransformed.
  const host = card.closest<HTMLElement>('[data-morph-host]');
  const hostTransform = host?.style.transform ?? '';
  if (host) host.style.transform = 'none';
  const cr = card.getBoundingClientRect();
  const r = (el: Element): Box => {
    const q = el.getBoundingClientRect();
    return { x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height };
  };
  const q = (root: HTMLElement, sel: string) => root.querySelector(sel) as Element;
  const qa = (root: HTMLElement, sel: string) =>
    Array.prototype.slice.call(root.querySelectorAll(sel)) as Element[];
  const statsA = qa(ghostA, '.rmc-gs').map(r);
  const statsBEls = qa(ghostB, '.rmc-gs').map(r);
  let bi = 0;
  const pairs: [Box, Box][] = statsA.map((sa, i) => {
    if (stats[i].restOnly) {
      const prev = statsBEls[Math.max(bi - 1, 0)] || sa;
      const prevA = statsA[Math.max(i - 1, 0)];
      return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }];
    }
    const sb = statsBEls[bi++];
    return [sa, sb];
  });
  const dividers = qa(ghostA, '.rmc-gdiv').map(r);
  const geo: Geo = {
    // At rest the frame overhangs the card by 1px, so no card colour shows at its rounded edge.
    frame: [{ x: -1, y: -1, w: cr.width + 2, h: cr.height + 2 }, r(q(ghostB, '.rmc-gframe'))],
    title: [r(q(ghostA, '.rmc-t')), r(q(ghostB, '.rmc-t'))],
    author: [r(q(ghostA, '.rmc-a')), r(q(ghostB, '.rmc-a'))],
    btn: [r(q(ghostA, '.rmc-gbtn')), r(q(ghostB, '.rmc-gbtn'))],
    stats: pairs,
    dividers,
    synopsis: r(q(ghostB, '.rmc-syn')),
  };
  if (host) host.style.transform = hostTransform;
  return geo;
}

/** Paint one frame of every live layer from the current spring values. */
export function drawMorphFrame(
  g: Geo,
  L: Live,
  stats: ReadingStat[],
  n: number,
  anim: AnimState
): void {
  const { s } = anim;
  // The spring is shaped through a smoothstep, so both ends land without a long tail.
  // The frame leads a little, text more and the button most, so everything is
  // clear of the frame's edge before the synopsis and controls arrive.
  const m = seg(anim.m, 0, 1);
  const mf = lead(m, 1.5);
  const mt = lead(m, 2.4);
  const mb = lead(m, 3);
  const at = (p: [Box, Box], k: number): Box => ({
    x: lerp(p[0].x, p[1].x, k),
    y: lerp(p[0].y, p[1].y, k),
    w: lerp(p[0].w, p[1].w, k),
    h: lerp(p[0].h, p[1].h, k),
  });
  const place = (el: HTMLElement, b: Box) => {
    el.style.transform = 'translate3d(' + b.x + 'px,' + b.y + 'px,0)';
  };
  const ink = (el: HTMLElement, b: Box, fb: number) => {
    const c = inkCut(b.y, b.h, fb);
    const l = el.querySelector('.rmc-inkl') as HTMLElement;
    const d = el.querySelector('.rmc-inkd') as HTMLElement;
    l.style.clipPath = 'inset(0 -40px ' + c[0] + 'px -40px)';
    d.style.clipPath = 'inset(' + c[1] + 'px -40px 0 -40px)';
  };

  const f = at(g.frame, mf);
  const fb = f.y + f.h;
  place(L.frame, f);
  L.frame.style.width = f.w + 'px';
  L.frame.style.height = f.h + 'px';
  L.frame.style.borderRadius = lerp(R_OUT + 1, R_IN, mf) + 'px';
  L.scrim.style.opacity = String(1 - seg(m, 0, 0.5));
  if (L.ctl) {
    const ctl = seg(m, 0.9, 1);
    L.ctl.style.opacity = String(ctl);
    L.ctl.style.pointerEvents = ctl > 0.6 ? 'auto' : 'none';
  }
  for (let j = 0; j < n; j++) {
    const img = L.slides[j];
    const o = ringOffset(j, s, n);
    const near = Math.abs(o) < 0.999;
    img.style.transform = 'translate3d(' + (near ? o * f.w : 2 * f.w) + 'px,0,0)';
    img.style.visibility = near ? 'visible' : 'hidden';
  }

  const t = at(g.title, mt);
  place(L.title, t);
  L.title.style.width = t.w + 1 + 'px';
  L.title.style.fontSize = titleSize(lerp(TITLE_REST_PX, TITLE_OPEN_PX, mt));
  ink(L.title, t, fb);

  const a = at(g.author, mt);
  place(L.author, a);
  L.author.style.width = a.w + 1 + 'px';
  ink(L.author, a, fb);

  const b = at(g.btn, mb);
  const cut = inkCut(b.y, b.h, fb);
  place(L.btn, b);
  L.btn.style.width = b.w + 'px';
  L.btn.style.height = b.h + 'px';
  place(L.btnShadow, b);
  L.btnShadow.style.width = b.w + 'px';
  L.btnShadow.style.height = b.h + 'px';
  L.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1));
  const top = 'inset(0 0 ' + cut[0] + 'px 0)';
  const bottom = 'inset(' + cut[1] + 'px 0 0 0)';
  L.glass.style.clipPath = top;
  L.labelL.style.clipPath = top;
  L.solid.style.clipPath = bottom;
  L.labelD.style.clipPath = bottom;

  g.stats.forEach((p, i) => {
    const el = L.stats[i];
    const r = at(p, m);
    place(el, r);
    el.style.width = r.w + 'px';
    el.style.opacity = String(stats[i].restOnly ? 1 - seg(m, 0, 0.25) : 1);
    ink(el, r, fb);
  });
  g.dividers.forEach((d, i) => {
    const el = L.dividers[i];
    place(el, d);
    el.style.height = d.h + 'px';
    el.style.opacity = String(1 - seg(m, 0, 0.2));
  });
  const syn = seg(m, 0.84, 1);
  L.syn.style.transform = 'translate3d(' + g.synopsis.x + 'px,' + (g.synopsis.y + (1 - syn) * 8) + 'px,0)';
  L.syn.style.width = g.synopsis.w + 'px';
  L.syn.style.opacity = String(syn);
}
