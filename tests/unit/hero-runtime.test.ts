import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountHero, type HeroRuntimeElements } from '@/components/heroRuntime';
import { FILM_FPS, STILL_FRAMES } from '@/components/heroData';

const realCreateElement = document.createElement.bind(document);
const realCreateElementNS = document.createElementNS.bind(document);

type Restore = () => void;
const restorers: Restore[] = [];

function override(obj: object, key: string, descriptor: PropertyDescriptor): void {
  const previous = Object.getOwnPropertyDescriptor(obj, key);
  restorers.push(() => {
    if (previous) Object.defineProperty(obj, key, previous);
    else delete (obj as Record<string, unknown>)[key];
  });
  Object.defineProperty(obj, key, { configurable: true, ...descriptor });
}

function overrideValue(obj: object, key: string, value: unknown): void {
  override(obj, key, { writable: true, value });
}

const activeCleanups = new Set<() => void>();

function resetEnvironment(): void {
  for (const cleanup of [...activeCleanups]) cleanup();
  activeCleanups.clear();
  vi.unstubAllGlobals();
  while (restorers.length) restorers.pop()!();
}

afterEach(() => {
  resetEnvironment();
});

interface FakeImage {
  crossOrigin: string;
  decoding: string;
  complete: boolean;
  naturalWidth: number;
  naturalHeight: number;
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

interface RectSpec {
  width: number;
  height: number;
  top?: number;
}

function stubRect(el: Element, rect: RectSpec): void {
  el.getBoundingClientRect = () =>
    ({
      x: 0,
      y: rect.top ?? 0,
      top: rect.top ?? 0,
      left: 0,
      width: rect.width,
      height: rect.height,
      right: rect.width,
      bottom: (rect.top ?? 0) + rect.height,
      toJSON: () => ({}),
    }) as DOMRect;
}

function makeElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  rect: RectSpec
): HTMLElementTagNameMap[K] {
  const el = realCreateElement(tag);
  stubRect(el, rect);
  return el;
}

interface ConnectionLike {
  saveData?: boolean;
  effectiveType?: unknown;
}

interface EnvOptions {
  heroCtx?: boolean;
  captureCtx?: boolean;
  rvfc?: boolean;
  cancelRvfc?: boolean;
  reducedMotion?: boolean;
  matchMedia?: boolean;
  htmlVideoElement?: boolean;
  readyState?: DocumentReadyState;
  connection?: ConnectionLike | null;
  idleCallback?: boolean;
  cancelIdle?: boolean;
  fontsReady?: Promise<void> | null;
  innerWidth?: number;
  innerHeight?: number;
  dpr?: number;
  scrollY?: number;
  stageRect?: RectSpec | null;
  rootTop?: number;
  rail?: boolean;
  railBall?: boolean;
  railHeight?: number;
  s4Button?: boolean;
  missing?: 'root' | 'stage' | 'canvas' | null;
  nullOverlay?: boolean;
  nullSpan?: boolean;
  hidden?: boolean;
  playRejects?: boolean;
  instanceNoRvfc?: boolean;
}

function createEnv(options: EnvOptions = {}) {
  resetEnvironment();
  const innerWidth = options.innerWidth ?? 1280;
  const innerHeight = options.innerHeight ?? 720;
  const stageSize = options.stageRect ?? { width: innerWidth, height: innerHeight };

  const root = makeElement('div', {
    width: innerWidth,
    height: stageSize.height,
    top: options.rootTop ?? 0,
  });
  const stage = makeElement('div', stageSize);
  const canvas = makeElement('canvas', stageSize);
  const rail = makeElement('div', { width: 4, height: options.railHeight ?? 300 });
  const railBall = realCreateElementNS('http://www.w3.org/2000/svg', 'svg') as SVGElement;
  const overlays: Array<HTMLElement | null> = [0, 1, 2, 3, 4].map(() =>
    makeElement('div', { width: 0, height: 0 })
  );
  const lines: Array<Array<HTMLElement | null>> = [3, 3, 2, 1, 3].map((count) =>
    Array.from({ length: count }, () => makeElement('span', { width: 0, height: 0 }))
  );
  const s4Button = makeElement('a', { width: 0, height: 0 });
  if (options.nullOverlay) overlays[1] = null;
  if (options.nullSpan) lines[2][0] = null;

  const elements: HeroRuntimeElements = {
    root: options.missing === 'root' ? null : root,
    stage: options.missing === 'stage' ? null : stage,
    canvas: options.missing === 'canvas' ? null : canvas,
    rail: options.rail === false ? null : rail,
    railBall: options.railBall === false ? null : railBall,
    overlays,
    lines,
    s4Button: options.s4Button === false ? null : s4Button,
  };

  let scrollY = options.scrollY ?? 0;
  let hidden = options.hidden ?? false;
  override(window, 'scrollY', {
    get: () => scrollY,
    set: (value: number) => {
      scrollY = value;
    },
  });
  overrideValue(window, 'innerWidth', innerWidth);
  overrideValue(window, 'innerHeight', innerHeight);
  overrideValue(window, 'devicePixelRatio', options.dpr ?? 1);
  overrideValue(
    window,
    'matchMedia',
    options.matchMedia === false
      ? undefined
      : (query: string) => ({
          matches: options.reducedMotion ?? false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })
  );
  overrideValue(document, 'readyState', options.readyState ?? 'complete');
  override(document, 'hidden', { get: () => hidden });
  overrideValue(document, 'fonts', options.fontsReady ? { ready: options.fontsReady } : undefined);
  if (options.connection !== undefined) {
    overrideValue(navigator, 'connection', options.connection === null ? undefined : options.connection);
  }

  const idleCallbacks: Array<() => void> = [];
  const cancelIdleCallback = vi.fn();
  overrideValue(
    window,
    'requestIdleCallback',
    options.idleCallback === false
      ? undefined
      : vi.fn((cb: () => void) => {
          idleCallbacks.push(cb);
          return idleCallbacks.length;
        })
  );
  overrideValue(
    window,
    'cancelIdleCallback',
    options.cancelIdle === false ? undefined : cancelIdleCallback
  );

  const timers: Array<() => void> = [];
  const clearTimeout = vi.fn();
  if (options.idleCallback === false) {
    overrideValue(
      window,
      'setTimeout',
      vi.fn((cb: TimerHandler) => {
        timers.push(cb as () => void);
        return 4242;
      })
    );
    overrideValue(window, 'clearTimeout', clearTimeout);
  }

  const rafQueue: Array<FrameRequestCallback> = [];
  const cancelAnimationFrame = vi.fn();
  overrideValue(
    window,
    'requestAnimationFrame',
    vi.fn((cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return rafQueue.length;
    })
  );
  overrideValue(window, 'cancelAnimationFrame', cancelAnimationFrame);

  const images: FakeImage[] = [];
  class MockImage {
    crossOrigin = '';
    decoding = '';
    complete = true;
    naturalWidth = 1280;
    naturalHeight = 720;
    src = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      images.push(this);
    }
  }
  vi.stubGlobal('Image', MockImage);

  let urlCounter = 0;
  const createObjectURL = vi.fn(() => `blob:mock-${++urlCounter}`);
  const revokeObjectURL = vi.fn();
  overrideValue(URL, 'createObjectURL', createObjectURL);
  overrideValue(URL, 'revokeObjectURL', revokeObjectURL);

  const gradient = { addColorStop: vi.fn() };
  const ctx = {
    fillStyle: '' as string | object,
    setTransform: vi.fn(),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
  };
  const captureCtx = { drawImage: vi.fn() };

  let contextCalls = 0;
  const getContext = vi.fn(function () {
    contextCalls += 1;
    if (contextCalls === 1) return options.heroCtx === false ? null : ctx;
    return options.captureCtx === false ? null : captureCtx;
  });
  overrideValue(HTMLCanvasElement.prototype, 'getContext', getContext);
  const toBlobCallbacks: BlobCallback[] = [];
  overrideValue(
    HTMLCanvasElement.prototype,
    'toBlob',
    vi.fn((cb: BlobCallback) => {
      toBlobCallbacks.push(cb);
    })
  );

  const rvfcCallbacks: Array<(now: number, meta: { mediaTime: number }) => void> = [];
  const cancelVideoFrameCallback = vi.fn();
  if (options.rvfc) {
    overrideValue(
      HTMLVideoElement.prototype,
      'requestVideoFrameCallback',
      vi.fn((cb: (now: number, meta: { mediaTime: number }) => void) => {
        rvfcCallbacks.push(cb);
        return rvfcCallbacks.length;
      })
    );
    if (options.cancelRvfc !== false) {
      overrideValue(
        HTMLVideoElement.prototype,
        'cancelVideoFrameCallback',
        cancelVideoFrameCallback
      );
    }
  }
  if (options.htmlVideoElement === false) {
    vi.stubGlobal('HTMLVideoElement', undefined);
  }

  const play = vi.fn(() =>
    options.playRejects ? Promise.reject(new Error('autoplay blocked')) : Promise.resolve()
  );
  const pause = vi.fn();
  const load = vi.fn();
  overrideValue(HTMLMediaElement.prototype, 'play', play);
  overrideValue(HTMLMediaElement.prototype, 'pause', pause);
  overrideValue(HTMLMediaElement.prototype, 'load', load);

  const createdCanvases: HTMLCanvasElement[] = [];
  const videos: HTMLVideoElement[] = [];
  overrideValue(
    document,
    'createElement',
    vi.fn((tagName: string, createOptions?: ElementCreationOptions) => {
      const el = realCreateElement(tagName, createOptions);
      if (tagName === 'canvas') createdCanvases.push(el as HTMLCanvasElement);
      if (tagName === 'video') {
        if (options.instanceNoRvfc) {
          (el as unknown as Record<string, unknown>).requestVideoFrameCallback = undefined;
        }
        videos.push(el as HTMLVideoElement);
      }
      return el;
    })
  );

  const mount = () => {
    const cleanup = mountHero(elements, {
      railHidden: 'rail-hidden',
      decoderVideo: 'decoder-video',
    });
    let called = false;
    const wrapped = () => {
      if (called) return;
      called = true;
      activeCleanups.delete(wrapped);
      cleanup();
    };
    activeCleanups.add(wrapped);
    return wrapped;
  };

  const tick = (ts: number) => {
    const cb = rafQueue.shift();
    if (!cb) throw new Error('No animation frame queued');
    cb(ts);
  };

  const still = (index: number): FakeImage => {
    const found = images.find((img) => img.src === STILL_FRAMES[index].url);
    if (!found) throw new Error(`Still ${index} was not requested`);
    return found;
  };

  const loadStill = (index: number) => {
    const img = still(index);
    img.onload?.();
    return img;
  };

  const capture = (frameIndex: number, mediaTime = frameIndex / FILM_FPS) => {
    const cb = rvfcCallbacks[rvfcCallbacks.length - 1];
    if (!cb) throw new Error('No video frame callback registered');
    cb(0, { mediaTime });
  };

  const processToBlob = (blob: Blob | null = new Blob(['frame'])) => {
    const cb = toBlobCallbacks.shift();
    if (!cb) throw new Error('No toBlob callback queued');
    cb(blob);
    return images[images.length - 1];
  };

  return {
    elements,
    root,
    stage,
    canvas,
    rail,
    railBall,
    overlays,
    lines,
    s4Button,
    ctx,
    gradient,
    captureCtx,
    getContext,
    createdCanvases,
    videos,
    images,
    still,
    loadStill,
    capture,
    processToBlob,
    toBlobCallbacks,
    rvfcCallbacks,
    cancelVideoFrameCallback,
    idleCallbacks,
    cancelIdleCallback,
    timers,
    clearTimeout,
    rafQueue,
    cancelAnimationFrame,
    play,
    pause,
    load,
    createObjectURL,
    revokeObjectURL,
    mount,
    tick,
    setScrollY: (value: number) => {
      scrollY = value;
      window.dispatchEvent(new Event('scroll'));
    },
    setHidden: (value: boolean) => {
      hidden = value;
    },
  };
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('mountHero', () => {
  it('returns a no-op cleanup when required elements or the 2D context are missing', () => {
    for (const missing of ['root', 'stage', 'canvas'] as const) {
      const env = createEnv({ missing });
      const cleanup = env.mount();
      expect(() => cleanup()).not.toThrow();
      expect(env.getContext).not.toHaveBeenCalled();
    }
    const env = createEnv({ heroCtx: false });
    const cleanup = env.mount();
    expect(() => cleanup()).not.toThrow();
    expect(env.getContext).toHaveBeenCalledTimes(1);
  });

  it('measures landscape, portrait, DPR caps, rail heights and zero-size fallbacks', () => {
    const landscape = createEnv({ innerWidth: 1280, innerHeight: 720, dpr: 3, railHeight: 250 });
    const stopLandscape = landscape.mount();
    expect(landscape.canvas.width).toBe(1920);
    expect(landscape.canvas.height).toBe(1080);
    expect(landscape.ctx.setTransform).toHaveBeenCalledWith(1.5, 0, 0, 1.5, 0, 0);
    stopLandscape();

    const portraitNarrow = createEnv({ innerWidth: 390, innerHeight: 844, dpr: 3 });
    const stopNarrow = portraitNarrow.mount();
    expect(portraitNarrow.canvas.width).toBe(780);
    expect(portraitNarrow.canvas.height).toBe(1688);
    expect(portraitNarrow.ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    stopNarrow();

    const portraitTall = createEnv({ innerWidth: 800, innerHeight: 1000, dpr: 0 });
    const stopTall = portraitTall.mount();
    expect(portraitTall.canvas.width).toBe(800);
    expect(portraitTall.canvas.height).toBe(1000);
    expect(portraitTall.ctx.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);
    stopTall();

    const zero = createEnv({
      innerWidth: 0,
      innerHeight: 0,
      dpr: 0,
      stageRect: { width: 0, height: 0 },
    });
    const stopZero = zero.mount();
    expect(zero.canvas.width).toBe(1);
    expect(zero.canvas.height).toBe(1);
    expect(zero.ctx.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);
    stopZero();

    const noRail = createEnv({ rail: false });
    const stopNoRail = noRail.mount();
    stopNoRail();
  });

  it('draws stills, scans neighbouring frames, and falls back for missing or bad images', () => {
    const landscape = createEnv({ reducedMotion: true, stageRect: { width: 1280, height: 10 } });
    const stop = landscape.mount();

    // No frames yet -> flat fill fallback.
    landscape.tick(16);
    expect(landscape.ctx.drawImage).not.toHaveBeenCalled();
    expect(landscape.ctx.fillRect).toHaveBeenLastCalledWith(0, 0, 1280, 10);

    // Only frame 121 loaded, target frame 0 -> nearest scan finds the next frame.
    const firstStill = landscape.still(1);
    landscape.loadStill(1);
    landscape.tick(32);
    expect(landscape.ctx.drawImage).toHaveBeenCalledTimes(1);
    expect(landscape.ctx.drawImage.mock.lastCall?.[0]).toBe(firstStill);

    // Incomplete image -> fallback.
    landscape.loadStill(0);
    landscape.still(0).complete = false;
    landscape.tick(48);
    expect(landscape.ctx.drawImage).toHaveBeenCalledTimes(1);

    // Zero-width image -> fallback.
    landscape.loadStill(0);
    landscape.still(0).complete = true;
    landscape.still(0).naturalWidth = 0;
    landscape.tick(64);
    expect(landscape.ctx.drawImage).toHaveBeenCalledTimes(1);

    // Healthy image -> drawn.
    const zeroStill = landscape.still(0);
    landscape.loadStill(0);
    zeroStill.naturalWidth = 1280;
    landscape.tick(80);
    expect(landscape.ctx.drawImage).toHaveBeenCalledTimes(2);
    expect(landscape.ctx.drawImage.mock.lastCall?.[0]).toBe(zeroStill);
    stop();

    // Target frame 360 with only frame 0 loaded -> nearest scan walks backwards.
    const back = createEnv({
      reducedMotion: true,
      stageRect: { width: 1280, height: 10 },
    });
    const stopBack = back.mount();
    const backStill = back.still(0);
    back.loadStill(0);
    back.setScrollY(55);
    back.tick(16);
    expect(back.ctx.drawImage.mock.lastCall?.[0]).toBe(backStill);
    stopBack();

    // Portrait draws the sky gradient over the still.
    const portrait = createEnv({
      reducedMotion: true,
      innerWidth: 390,
      innerHeight: 844,
      stageRect: { width: 390, height: 844 },
    });
    const stopPortrait = portrait.mount();
    portrait.loadStill(0);
    portrait.tick(16);
    expect(portrait.ctx.fillRect).toHaveBeenCalledWith(0, 0, 390, 844);
    expect(portrait.ctx.createLinearGradient).toHaveBeenCalled();
    expect(portrait.gradient.addColorStop).toHaveBeenCalledWith(0, '#e4d9d4');
    expect(portrait.gradient.addColorStop).toHaveBeenCalledWith(1, 'rgba(228, 217, 212, 0)');
    expect(portrait.ctx.drawImage).toHaveBeenCalledWith(
      portrait.still(0),
      expect.any(Number),
      expect.any(Number),
      expect.any(Number),
      expect.any(Number)
    );
    stopPortrait();

    // A still that loads after unmount is ignored.
    const late = createEnv({ reducedMotion: true });
    const stopLate = late.mount();
    const lateStill = late.still(0);
    stopLate();
    expect(() => lateStill.onload?.()).not.toThrow();
  });

  it('advances reduced-motion beats, overlays, the s4 button, the rail, and past-hero skipping', () => {
    const env = createEnv({ reducedMotion: true, stageRect: { width: 1280, height: 10 } });
    const stop = env.mount();
    for (let i = 0; i < 5; i++) env.loadStill(i);
    const [s0, s1, s2, s3, s4] = env.overlays as HTMLElement[];
    const button = env.s4Button;
    expect(env.rail.classList.contains('rail-hidden')).toBe(false);
    expect(s0.style.visibility).toBe('visible');
    expect(s1.style.visibility).toBe('hidden');
    expect(env.lines[0][0]!.style.transform).toMatch(/translateY/);

    env.tick(16);
    expect(env.ctx.drawImage).toHaveBeenLastCalledWith(env.still(0), expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number));

    const steps: Array<[number, number, number]> = [
      [10, 1, 32],
      [30, 2, 48],
      [45, 3, 64],
      [55, 4, 80],
    ];
    for (const [scroll, stillIndex, ts] of steps) {
      env.setScrollY(scroll);
      env.tick(ts);
      expect(env.ctx.drawImage.mock.lastCall?.[0]).toBe(env.still(stillIndex));
      if (scroll === 30) expect(s2.style.visibility).toBe('visible');
      if (scroll === 45) expect(s3.style.visibility).toBe('visible');
      if (scroll === 55) {
        expect(s4.style.visibility).toBe('visible');
        expect(button.style.opacity).toBe('1');
        expect(button.style.pointerEvents).toBe('auto');
      }
    }
    expect(env.rail.classList.contains('rail-hidden')).toBe(false);

    env.setScrollY(70);
    env.tick(96);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(6);
    expect(env.rail.classList.contains('rail-hidden')).toBe(true);
    expect(button.style.pointerEvents).toBe('auto');

    // At the end of the final hold the button fades out and stops taking clicks.
    env.setScrollY(100);
    env.tick(104);
    expect(s4.style.visibility).toBe('visible');
    expect(button.style.opacity).toBe('0');
    expect(button.style.pointerEvents).toBe('none');
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(6);

    env.setScrollY(110);
    env.tick(112);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(6);
    expect(s4.style.visibility).toBe('hidden');

    // Dirty-only redraw at the same scroll position.
    env.loadStill(0);
    env.tick(128);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(7);

    // Unchanged and clean -> demand-driven loop stays idle without queuing a frame.
    expect(env.rafQueue).toHaveLength(0);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(7);

    // A scroll event without movement runs the clean no-op tick.
    window.dispatchEvent(new Event('scroll'));
    env.tick(144);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(7);
    expect(env.rafQueue).toHaveLength(0);
    stop();

    // Negative overscroll hides the rail through the lower bound.
    const negative = createEnv({
      reducedMotion: true,
      rootTop: 100,
      stageRect: { width: 1280, height: 100 },
    });
    const stopNegative = negative.mount();
    expect(negative.rail.classList.contains('rail-hidden')).toBe(true);
    negative.tick(16);
    stopNegative();
  });

  it('damps scroll progress in normal motion and covers the film timeline', () => {
    const env = createEnv({ reducedMotion: false, stageRect: { width: 1280, height: 100 } });
    const stop = env.mount();
    env.tick(16);
    expect(env.ctx.drawImage).not.toHaveBeenCalled();

    env.setScrollY(50);
    env.tick(32);
    env.tick(48);
    env.tick(1000);
    expect(env.overlays[0]!.style.visibility).toBe('visible');

    env.setScrollY(250);
    env.tick(1100);
    env.tick(1200);
    expect(env.overlays[1]!.style.visibility).toBe('visible');
    env.tick(1300);
    env.tick(1400);
    env.tick(1500);
    expect(env.ctx.fillRect).toHaveBeenLastCalledWith(0, 0, 1280, 100);
    expect(env.overlays[1]!.style.visibility).toBe('hidden');
    stop();
  });

  it('skips missing overlay, line, button, and rail-ball refs safely', () => {
    const env = createEnv({
      reducedMotion: true,
      nullOverlay: true,
      nullSpan: true,
      s4Button: false,
      railBall: false,
      stageRect: { width: 1280, height: 10 },
    });
    const stop = env.mount();
    expect(env.overlays[1]).toBeNull();
    expect(env.lines[2][0]).toBeNull();
    expect(env.elements.railBall).toBeNull();

    env.setScrollY(31);
    env.tick(16);
    expect(env.overlays[2]!.style.visibility).toBe('visible');
    expect(env.lines[2][1]!.style.transform).toMatch(/translateY/);

    env.setScrollY(70);
    env.tick(32);
    stop();
  });

  it('gates film extraction on motion preference, RVFC, capture context and connection quality', () => {
    const reduced = createEnv({ reducedMotion: true, rvfc: true });
    reduced.mount()();
    expect(reduced.idleCallbacks).toHaveLength(0);

    const noRvfc = createEnv({ rvfc: false });
    noRvfc.mount()();
    expect(noRvfc.idleCallbacks).toHaveLength(0);

    const noVideoElement = createEnv({ htmlVideoElement: false, rvfc: false });
    noVideoElement.mount()();
    expect(noVideoElement.idleCallbacks).toHaveLength(0);

    const noCapture = createEnv({ rvfc: true, captureCtx: false });
    noCapture.mount()();
    expect(noCapture.getContext).toHaveBeenCalledTimes(2);
    expect(noCapture.idleCallbacks).toHaveLength(0);

    const noMatchMedia = createEnv({ matchMedia: false, rvfc: true });
    const stopNoMatchMedia = noMatchMedia.mount();
    expect(noMatchMedia.idleCallbacks).toHaveLength(1);
    stopNoMatchMedia();

    for (const connection of [
      { saveData: true },
      { saveData: false, effectiveType: 'slow-2g' },
    ]) {
      const lite = createEnv({ rvfc: true, connection });
      lite.mount()();
      expect(lite.idleCallbacks).toHaveLength(0);
    }
    for (const connection of [
      { saveData: false, effectiveType: '4g' },
      { saveData: false, effectiveType: 2 },
      {},
      null,
    ]) {
      const full = createEnv({ rvfc: true, connection });
      full.mount()();
      expect(full.idleCallbacks).toHaveLength(1);
    }

    const legacy = createEnv({ rvfc: true, idleCallback: false });
    const stopLegacy = legacy.mount();
    expect(legacy.timers).toHaveLength(1);
    expect(legacy.idleCallbacks).toHaveLength(0);
    stopLegacy();
    expect(legacy.clearTimeout).toHaveBeenCalledWith(4242);

    const noCancel = createEnv({ rvfc: true, cancelIdle: false, readyState: 'loading' });
    const stopNoCancel = noCancel.mount();
    const noCancelIdle = noCancel.idleCallbacks;
    window.dispatchEvent(new Event('load'));
    expect(noCancelIdle).toHaveLength(1);
    const fireAfterDispose = noCancelIdle[0];
    stopNoCancel();
    expect(noCancel.cancelIdleCallback).not.toHaveBeenCalled();
    // A late idle callback after unmount is ignored.
    fireAfterDispose();
    expect(noCancel.videos).toHaveLength(0);

    const cancelable = createEnv({ rvfc: true });
    const stopCancelable = cancelable.mount();
    stopCancelable();
    expect(cancelable.cancelIdleCallback).toHaveBeenCalledWith(1);
  });

  it('extracts film frames in the background and handles capture edge cases', async () => {
    const env = createEnv({ rvfc: true });
    const stop = env.mount();
    env.loadStill(0);
    env.tick(16);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(1);

    expect(env.idleCallbacks).toHaveLength(1);
    env.idleCallbacks[0]();
    expect(env.videos).toHaveLength(1);
    const video = env.videos[0];
    expect(video.className).toBe('decoder-video');
    expect(video.muted).toBe(true);
    expect(document.body.contains(video)).toBe(true);
    expect(env.createdCanvases[0].width).toBe(1600);
    expect(env.createdCanvases[0].height).toBe(900);
    expect(env.play).toHaveBeenCalledTimes(1);
    expect(env.rvfcCallbacks).toHaveLength(1);

    // Starting twice is ignored.
    env.idleCallbacks[0]();
    expect(env.videos).toHaveLength(1);

    // Frame 0 near the last drawn frame marks the canvas dirty.
    env.capture(0);
    expect(env.captureCtx.drawImage).toHaveBeenLastCalledWith(video, 0, 0, 1600, 900);
    expect(env.toBlobCallbacks).toHaveLength(1);
    expect(env.rvfcCallbacks).toHaveLength(2);
    const img0 = env.processToBlob();
    expect(img0.src).toMatch(/^blob:/);
    img0.onload?.();
    // A still onload that resolves after the video frame exists leaves it alone.
    env.loadStill(0);
    env.tick(32);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(2);
    expect(env.ctx.drawImage).toHaveBeenLastCalledWith(img0, 0, 0, 1280, 720);

    // An already-captured frame skips drawing and blob conversion.
    env.capture(0);
    expect(env.toBlobCallbacks).toHaveLength(0);

    // A far frame does not dirty the canvas or wake the idle loop, and its onload still stores it.
    env.capture(200);
    const img200 = env.processToBlob();
    img200.onload?.();
    expect(env.rafQueue).toHaveLength(0);
    expect(env.ctx.drawImage).toHaveBeenCalledTimes(2);

    // Two pending captures for the same frame: the second replaces the first.
    env.capture(5);
    env.capture(5);
    const [cbA, cbB] = env.toBlobCallbacks.splice(0, 2);
    cbA(new Blob(['a']));
    const imgA = env.images[env.images.length - 1];
    cbB(new Blob(['b']));
    const imgB = env.images[env.images.length - 1];
    expect(imgA).not.toBe(imgB);
    imgA.onload?.();
    const revokesBefore = env.revokeObjectURL.mock.calls.length;
    imgB.onload?.();
    expect(env.revokeObjectURL).toHaveBeenCalledTimes(revokesBefore + 1);
    expect(env.revokeObjectURL).toHaveBeenLastCalledWith(imgA.src);

    // A frame that already became a video frame ignores a stale toBlob callback.
    env.capture(10);
    env.capture(10);
    const [staleA, staleB] = env.toBlobCallbacks.splice(0, 2);
    const imagesBefore = env.images.length;
    staleA(new Blob(['10']));
    const img10 = env.images[env.images.length - 1];
    expect(env.images).toHaveLength(imagesBefore + 1);
    img10.onload?.();
    staleB(new Blob(['stale']));
    expect(env.images).toHaveLength(imagesBefore + 1);

    // Null blobs are ignored; image errors revoke their object URL.
    env.capture(12);
    env.processToBlob(null);
    env.capture(13);
    const img13 = env.processToBlob();
    img13.onerror?.();
    expect(env.revokeObjectURL).toHaveBeenLastCalledWith(img13.src);

    // A throwing canvas draw leaves stills in place and keeps the loop alive.
    env.captureCtx.drawImage.mockImplementationOnce(() => {
      throw new Error('tainted canvas');
    });
    const blobsBefore = env.toBlobCallbacks.length;
    env.capture(14);
    expect(env.toBlobCallbacks).toHaveLength(blobsBefore);

    // Queue a frame image and a late blob callback, then drop RVFC on the instance.
    env.capture(20);
    const earlyBlob = env.toBlobCallbacks.shift()!;
    earlyBlob(new Blob(['20']));
    const disposedImage = env.images[env.images.length - 1];
    env.capture(21);
    const lateBlob = env.toBlobCallbacks.shift()!;
    (video as unknown as Record<string, unknown>).requestVideoFrameCallback = undefined;
    const lastCallback = env.rvfcCallbacks[env.rvfcCallbacks.length - 1];
    const rvfcCount = env.rvfcCallbacks.length;
    lastCallback(0, { mediaTime: 22 / FILM_FPS });
    expect(env.rvfcCallbacks).toHaveLength(rvfcCount);
    expect(env.toBlobCallbacks).toHaveLength(1);

    const createUrlCalls = env.createObjectURL.mock.calls.length;
    // Queue a pending frame before stop() so invoking it after disposal tests the early-return guard.
    env.setScrollY(10);
    stop();
    expect(document.body.contains(video)).toBe(false);
    expect(env.cancelVideoFrameCallback).toHaveBeenCalled();

    // Disposed image onload revokes its URL.
    disposedImage.onload?.();
    expect(env.revokeObjectURL).toHaveBeenLastCalledWith(disposedImage.src);

    // Disposed toBlob callbacks, capture callbacks, ticks and ended events return early.
    lateBlob(new Blob(['late']));
    expect(env.createObjectURL).toHaveBeenCalledTimes(createUrlCalls);
    lastCallback(0, { mediaTime: 0 });
    env.tick(64);
    video.dispatchEvent(new Event('ended'));

    // Portrait viewports capture at the smaller film resolution.
    const portrait = createEnv({ rvfc: true, innerWidth: 390, innerHeight: 844 });
    const stopPortrait = portrait.mount();
    portrait.idleCallbacks[0]();
    expect(portrait.createdCanvases[0].width).toBe(1120);
    expect(portrait.createdCanvases[0].height).toBe(630);
    stopPortrait();
  });

  it('handles video visibility, play rejection, ended retries and a full frame count', async () => {
    // Visibility pause/resume and rejected resume.
    const visibleEnv = createEnv({ rvfc: true });
    const stopVisible = visibleEnv.mount();
    visibleEnv.idleCallbacks[0]();
    visibleEnv.setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(visibleEnv.pause).toHaveBeenCalled();
    visibleEnv.setHidden(false);
    visibleEnv.play.mockReturnValueOnce(Promise.reject(new Error('resume blocked')));
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(visibleEnv.play).toHaveBeenCalledTimes(2);
    stopVisible();

    // No cancelVideoFrameCallback on the prototype.
    const noCancel = createEnv({ rvfc: true, cancelRvfc: false });
    const stopNoCancel = noCancel.mount();
    noCancel.idleCallbacks[0]();
    stopNoCancel();
    expect(noCancel.cancelVideoFrameCallback).not.toHaveBeenCalled();

    // A video element without instance RVFC does not register capture callbacks.
    const noInstance = createEnv({ rvfc: true, instanceNoRvfc: true });
    const stopNoInstance = noInstance.mount();
    noInstance.idleCallbacks[0]();
    expect(noInstance.rvfcCallbacks).toHaveLength(0);
    stopNoInstance();

    // Initial play rejection cleans up; later callbacks return early.
    const blocked = createEnv({ rvfc: true, playRejects: true });
    const stopBlocked = blocked.mount();
    blocked.idleCallbacks[0]();
    const blockedVideo = blocked.videos[0];
    const blockedCapture = blocked.rvfcCallbacks[0];
    await flush();
    expect(document.body.contains(blockedVideo)).toBe(false);
    blockedVideo.dispatchEvent(new Event('ended'));
    document.dispatchEvent(new Event('visibilitychange'));
    blockedCapture(0, { mediaTime: 0 });
    expect(blocked.toBlobCallbacks).toHaveLength(0);
    expect(blocked.cancelVideoFrameCallback).toHaveBeenCalled();
    stopBlocked();

    // A rejected retry cleans up.
    const retryReject = createEnv({ rvfc: true });
    const stopRetryReject = retryReject.mount();
    retryReject.idleCallbacks[0]();
    const retryRejectVideo = retryReject.videos[0];
    retryReject.play.mockReturnValueOnce(Promise.reject(new Error('retry blocked')));
    retryRejectVideo.dispatchEvent(new Event('ended'));
    await flush();
    expect(document.body.contains(retryRejectVideo)).toBe(false);
    retryRejectVideo.dispatchEvent(new Event('ended'));
    stopRetryReject();

    // Ended retries once, then cleans up on the second pass.
    const retryDone = createEnv({ rvfc: true });
    const stopRetryDone = retryDone.mount();
    retryDone.idleCallbacks[0]();
    const retryDoneVideo = retryDone.videos[0];
    retryDoneVideo.dispatchEvent(new Event('ended'));
    expect(retryDone.play).toHaveBeenCalledTimes(2);
    expect(document.body.contains(retryDoneVideo)).toBe(true);
    retryDoneVideo.dispatchEvent(new Event('ended'));
    expect(document.body.contains(retryDoneVideo)).toBe(false);
    stopRetryDone();

    // Enough captured frames (>= 93%) lets ended finish without a retry.
    const full = createEnv({ rvfc: true });
    const stopFull = full.mount();
    full.idleCallbacks[0]();
    for (let i = 0; i < 336; i++) {
      full.capture(i);
      const img = full.processToBlob();
      img.onload?.();
    }
    const fullVideo = full.videos[0];
    fullVideo.dispatchEvent(new Event('ended'));
    expect(document.body.contains(fullVideo)).toBe(false);
    stopFull();
  });

  it('re-measures when fonts finish loading unless the hero was disposed', async () => {
    let resolveFonts!: () => void;
    const ready = new Promise<void>((resolve) => {
      resolveFonts = resolve;
    });
    const env = createEnv({ reducedMotion: true, fontsReady: ready });
    const stop = env.mount();
    expect(env.ctx.setTransform).toHaveBeenCalledTimes(1);
    resolveFonts();
    await flush();
    expect(env.ctx.setTransform).toHaveBeenCalledTimes(2);
    stop();

    let resolveLate!: () => void;
    const lateReady = new Promise<void>((resolve) => {
      resolveLate = resolve;
    });
    const late = createEnv({ reducedMotion: true, fontsReady: lateReady });
    const stopLate = late.mount();
    stopLate();
    resolveLate();
    await flush();
    expect(late.ctx.setTransform).toHaveBeenCalledTimes(1);

    const noFonts = createEnv({ reducedMotion: true });
    const stopNoFonts = noFonts.mount();
    expect(noFonts.ctx.setTransform).toHaveBeenCalledTimes(1);
    stopNoFonts();
  });
});
