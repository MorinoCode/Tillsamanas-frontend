import type { Language } from '@/lib/i18n';

export const FILM_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_063446_68ccfd5d-9635-4181-b37a-ae3913d6ea50.mp4';

export const STILL_FRAMES: ReadonlyArray<{ frame: number; url: string }> = [
  {
    frame: 0,
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_063028_cde83321-6f22-4294-b90f-82648cc8ccf8_min.webp',
  },
  {
    frame: 121,
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_063121_9820d9ed-f58a-436f-a516-14f60dab80fe_min.webp',
  },
  {
    frame: 183,
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_063120_472f37d8-4676-4b47-92c5-c2ea2a90af2f_min.webp',
  },
  {
    frame: 264,
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_063120_3c689b1f-7eda-444d-980d-f3218b484a0c_min.webp',
  },
  {
    frame: 360,
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_063028_51cd073d-8a98-4824-86e3-5b2390afe7b8_min.webp',
  },
];

export const FILM_FPS = 24;
export const FILM_DURATION_SEC = 15;
export const TOTAL_FRAMES = 361;

export type CurvePoint = readonly [number, number];

export const TIME_POINTS: ReadonlyArray<CurvePoint> = [
  [0, 0],
  [0.5, 0.9],
  [1.4, 4.75],
  [2.1, 5.2],
  [2.9, 6.95],
  [3.6, 7.9],
  [4.2, 10.7],
  [4.6, 11.25],
  [5.25, 14.2],
  [6, 15],
];

export const ZOOM_POINTS: ReadonlyArray<CurvePoint> = [
  [0, 0.62],
  [8.6, 0.62],
  [10.2, 0.3],
  [11.4, 0.3],
  [13.6, 0.7],
  [15, 0.7],
];

export const PAN_POINTS: ReadonlyArray<CurvePoint> = [
  [0, 0.6],
  [2, 0.58],
  [4.2, 0.4],
  [5.6, 0.36],
  [7, 0.66],
  [8.6, 0.68],
  [10.2, 0.56],
  [11.4, 0.56],
  [13.6, 0.5],
  [15, 0.5],
];

/** Sampled top-edge sky hex colour for each of the 361 film frames (6 hex chars per frame). */
export const SKY_HEX =
  'e4d9d4e4d9d4e5d9d4e5d9d4e5dad4e5dad4e5dad5e6dad5e6dad5e6dad5e6dad5e6dad5e6dad5e6dbd5e6dbd5e6dbd5e6dbd5e6dbd5e6dbd5e6dad5e6dad5e6dad5e6dad5e6dad5e6dad5e6dad4e6dad4e6dad4e6dad4e6dad4e6dad4e6dad4e5d9d4e5d9d4e5d9d3e5d9d3e5d9d3e5d9d3e5d9d3e5d9d3e5d9d3e5d9d3e5d9d3e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d8d2e4d7d2e4d7d1e4d7d1e4d7d1e4d7d1e3d7d1e3d7d1e3d7d1e3d6d1e3d6d0e3d6d0e3d6d0e2d5d0e2d5cfe2d4cfe2d4cfe2d4cee1d3cee1d3cee1d2cee1d2cee1d2cde0d1cde0d1cde0d1cde0d1cde0d1cde0d1cde1d1cde1d1cde1d1cde1d1cde1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee1d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d1cee2d0cde2d0cde1d0cde1d0cde1cfcce0cfcce0cfcbdfcecbdfcecadfcdcadecdc9deccc8deccc8deccc7decbc7dfcbc7dfcbc6e0cbc6e1cbc5e2cbc5e3cbc5e4ccc4e5ccc4e6ccc4e7cdc4e8cdc4e9cdc4eacec4eacec4eacec4ebcec4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebcfc4ebd0c4ecd0c4ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ecd0c5ebd0c4ebcfc4ebcfc4ebcfc4eacec3eacec3eacec3e9cdc2e9cdc2e9cdc1e8ccc1e8ccc1e7cbc0e7cabfe6c9bee3c6bbdcc0b7d2b7b1c5adacb9a3a6ad9aa1a3919d9889998c819580799174718e69698b6064895d62895f658a666b8d7072907b7a938481968d8897968e99a1949aac9b9cb7a29ec2a8a0caaea2cfb1a3d2b3a4d3b4a4d4b5a4d4b4a4d3b4a4d3b4a4d2b3a3d1b3a3cfb2a2ceb0a1ccaf9fcbae9ecaad9dcaac9dc9ac9dc9ac9dc9ad9dcaad9ecaae9fcbafa0cbb0a1ccb1a2ccb2a3cdb2a4cdb3a4cdb3a5cdb4a6cdb4a6cdb4a6cdb4a6cdb4a7ccb4a7ccb3a6cbb3a6cbb3a6cab2a6cab2a6c9b2a6c9b1a5c8b1a5c7b0a5c6b0a5c5afa4c4afa4c3aea4c2aea4c2ada4c1ada5c1aea6c1aea6c1afa7c1afa9c2b0aac3b2abc4b3adc5b5afc7b7b1c9b9b3cbbbb5cdbdb7cfbfb9d1c1bad3c3bcd5c5bed7c6c0d8c8c1dacac3dbcbc4ddcdc5decec7dfcfc8e0d0c9e1d1cae2d2cbe3d2cbe3d3cce4d4cce4d4cde5d4cde5d5cee5d5cee6d5cee6d6cee6d6cfe6d6cfe6d6cfe6d6cfe7d6cfe7d7cfe7d7cfe7d7cfe7d7cfe7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7d0e7d7cfe7d7cfe7d7cfe7d7cfe7d7cfe7d7cfe7d7cfe7d7cfe7d7cfe7d7cf';

export const OVERLAY_TIMINGS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-1, -0.5, 0.3, 0.55], // s0: already visible at top
  [1.4, 1.65, 2.05, 2.25], // s1: cobalt beat
  [2.85, 3.1, 3.55, 3.75], // s2: butter beat
  [4.2, 4.32, 4.55, 4.68], // s3: wait reveal
  [5.15, 5.5, 9, 10], // s4: final hold
];

export interface HeroCopy {
  canvasLabel: string;
  s0Lines: readonly [string, string];
  s0Sub: string;
  s1Big: string;
  s1Sub: string;
  s1Link: string;
  s2Big: string;
  s2Sub: string;
  s3Word: string;
  s4Words: readonly [string, string];
  s4Sub: string;
  s4Button: string;
}

export const HERO_COPY: Record<Language, HeroCopy> = {
  fa: {
    canvasLabel:
      'گلوله نخ قرمزی که از دنیای بافتنی می‌گذرد و در پایان به طرح لباس سه دوست خندان در کنار هم تبدیل می‌شود',
    s0Lines: ['با یک دعوت', 'شروع می‌شه.'],
    s0Sub: 'دورهمی واقعی ایرانی‌های سوئد.',
    s1Big: 'دورهمی.',
    s1Sub: 'فیکا، شب شعر و کنسرت.',
    s1Link: 'مشاهده ایونت‌ها',
    s2Big: 'همین حوالی.',
    s2Sub: 'آدم‌هایی که حالت رو می‌فهمن.',
    s3Word: 'صبر کن.',
    s4Words: ['با هم', 'اینجا.'],
    s4Sub: 'کل جامعه، توی یک دورهمی واقعی.',
    s4Button: 'مشاهده ایونت‌ها',
  },
  sv: {
    canvasLabel:
      'Ett rött garnnystan rullar över en stickad värld som visar sig vara mönstret på en tröja',
    s0Lines: ['Allt börjar med', 'en inbjudan.'],
    s0Sub: 'Riktiga träffar för iranier i Sverige.',
    s1Big: 'Träffas.',
    s1Sub: 'Fika, konserter och spelkvällar.',
    s1Link: 'Utforska evenemang',
    s2Big: 'Nära dig.',
    s2Sub: 'Människor som förstår din värld.',
    s3Word: 'Vänta.',
    s4Words: ['Tillsammans', 'här.'],
    s4Sub: 'Hela gemenskapen, i verkliga livet.',
    s4Button: 'Utforska evenemang',
  },
  en: {
    canvasLabel:
      'A ball of red yarn crosses a world made of wool, which turns out to be the pattern on a jumper',
    s0Lines: ['It starts with', 'one invite.'],
    s0Sub: 'Real gatherings for Iranians in Sweden.',
    s1Big: 'Gather.',
    s1Sub: 'Fika, concerts and game nights.',
    s1Link: 'Explore events',
    s2Big: 'Nearby.',
    s2Sub: 'People who get you, close by.',
    s3Word: 'Wait.',
    s4Words: ['Together', 'here.'],
    s4Sub: 'The whole community, in real life.',
    s4Button: 'Explore events',
  },
};

export function createCurve(points: ReadonlyArray<CurvePoint>): (x: number) => number {
  const n = points.length;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }
  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  }

  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function seg(s: number, a: number, b: number): number {
  return clamp((s - a) / (b - a), 0, 1);
}

export function easeOutCubic(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

export function getSkyColor(frameIndex: number): string {
  const clamped = clamp(Math.round(frameIndex), 0, TOTAL_FRAMES - 1);
  const start = clamped * 6;
  return `#${SKY_HEX.slice(start, start + 6)}`;
}

export function hexToTransparentRgba(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0)`;
}
