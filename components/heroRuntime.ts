import {
  FILM_DURATION_SEC,
  FILM_FPS,
  FILM_URL,
  OVERLAY_TIMINGS,
  PAN_POINTS,
  STILL_FRAMES,
  TIME_POINTS,
  TOTAL_FRAMES,
  ZOOM_POINTS,
  clamp,
  createCurve,
  easeOutCubic,
  getSkyColor,
  hexToTransparentRgba,
  seg,
} from './heroData';

interface StoredFrame {
  img: HTMLImageElement;
  isVideo: boolean;
  objectUrl?: string;
}

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: DOMHighResTimeStamp, meta: { mediaTime: number }) => void
  ) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export interface HeroRuntimeElements {
  root: HTMLElement | null;
  stage: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
  rail: HTMLElement | null;
  railBall: SVGElement | null;
  overlays: ReadonlyArray<HTMLElement | null>;
  lines: ReadonlyArray<ReadonlyArray<HTMLElement | null>>;
  s4Button: HTMLElement | null;
}

export interface HeroRuntimeClasses {
  railHidden: string;
  decoderVideo: string;
}

const timeCurve = createCurve(TIME_POINTS);
const zoomCurve = createCurve(ZOOM_POINTS);
const panCurve = createCurve(PAN_POINTS);

function isPortraitViewport(): boolean {
  return window.innerWidth <= 760 || window.innerHeight > window.innerWidth;
}

function reducedMotionStillIndex(s: number): number {
  if (s < 0.9) return 0;
  if (s < 2.5) return 121;
  if (s < 4) return 183;
  if (s < 5) return 264;
  return 360;
}

/**
 * Starts the scroll-driven hero animation (canvas frames, text beats, yarn
 * rail, and deferred background film extractor) and returns its cleanup.
 */
export function mountHero(elements: HeroRuntimeElements, classes: HeroRuntimeClasses): () => void {
  const { root, stage, canvas, rail, railBall, overlays, lines, s4Button } = elements;
  const { railHidden: railHiddenClass, decoderVideo: decoderVideoClass } = classes;
  if (!root || !stage || !canvas) return () => {};

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsRVFC =
    typeof HTMLVideoElement !== 'undefined' &&
    'requestVideoFrameCallback' in HTMLVideoElement.prototype;

  const frames: Array<StoredFrame | undefined> = new Array(TOTAL_FRAMES);
  let videoFrameCount = 0;
  let dirty = true;
  let disposed = false;

  let heroTop = 0;
  let stageHeight = window.innerHeight;
  let canvasCssW = window.innerWidth;
  let canvasCssH = window.innerHeight;
  let portrait = isPortraitViewport();
  let railHeight = 0;

  let s = 0;
  let lastDrawnS = -999;
  let lastDrawnFrame = -1;
  let lastTs = 0;
  let rafId = 0;

  const scheduleTick = () => {
    if (disposed || rafId) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  const measure = () => {
    portrait = isPortraitViewport();
    const stageRect = stage.getBoundingClientRect();
    const rootRect = root.getBoundingClientRect();
    heroTop = rootRect.top + window.scrollY;
    stageHeight = Math.max(1, stageRect.height || window.innerHeight);
    canvasCssW = Math.max(1, Math.round(stageRect.width || window.innerWidth));
    canvasCssH = Math.max(1, Math.round(stageRect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, portrait ? 2 : 1.5);
    canvas.width = Math.round(canvasCssW * dpr);
    canvas.height = Math.round(canvasCssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (rail) {
      railHeight = rail.getBoundingClientRect().height;
    }
    dirty = true;
    scheduleTick();
  };

  const getNearestFrame = (targetIdx: number): StoredFrame | undefined => {
    const clamped = clamp(targetIdx, 0, TOTAL_FRAMES - 1);
    if (frames[clamped]) return frames[clamped];
    for (let d = 1; d < TOTAL_FRAMES; d++) {
      const prev = clamped - d;
      if (prev >= 0 && frames[prev]) return frames[prev];
      const next = clamped + d;
      if (next < TOTAL_FRAMES && frames[next]) return frames[next];
    }
    return undefined;
  };

  const drawFrame = (frameIdx: number, filmTime: number) => {
    const entry = getNearestFrame(frameIdx);
    const w = canvasCssW;
    const h = canvasCssH;

    if (!entry || !entry.img.complete || entry.img.naturalWidth === 0) {
      ctx.fillStyle = '#e0d4ce';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const img = entry.img;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    if (portrait) {
      const sky = getSkyColor(frameIdx);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const zoom = Math.max(0.05, zoomCurve(filmTime));
      const pan = panCurve(filmTime);
      const drawW = w / zoom;
      const drawH = (drawW * ih) / iw;
      const drawX = clamp(w / 2 - pan * drawW, w - drawW, 0);
      const drawY = h - drawH;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const fadeH = drawH * 0.13;
      const grad = ctx.createLinearGradient(0, drawY, 0, drawY + fadeH);
      grad.addColorStop(0, sky);
      grad.addColorStop(1, hexToTransparentRgba(sky));
      ctx.fillStyle = grad;
      ctx.fillRect(0, Math.max(0, drawY - 1), w, fadeH + 2);
    } else {
      ctx.fillStyle = '#e0d4ce';
      ctx.fillRect(0, 0, w, h);
      const scale = Math.max(w / iw, h / ih);
      const drawW = iw * scale;
      const drawH = ih * scale;
      const drawX = (w - drawW) / 2;
      const drawY = (h - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }
  };

  const updateOverlays = (currentS: number) => {
    for (let i = 0; i < OVERLAY_TIMINGS.length; i++) {
      const el = overlays[i];
      if (!el) continue;
      const [inFrom, inTo, outFrom, outTo] = OVERLAY_TIMINGS[i];
      const visible = currentS >= inFrom && currentS <= outTo;
      el.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) continue;

      const spans = lines[i];
      for (let n = 0; n < spans.length; n++) {
        const span = spans[n];
        if (!span) continue;
        const gap = (inTo - inFrom) * 0.18 * n;
        const a = easeOutCubic(seg(currentS, inFrom + gap, inTo + gap));
        const b = seg(currentS, outFrom, outTo);
        const pct = (1 - a - b * b) * 112;
        span.style.transform = `translateY(${pct}%)`;
      }

      if (i === 4 && s4Button) {
        const a = easeOutCubic(seg(currentS, inFrom, inTo));
        const b = seg(currentS, outFrom, outTo);
        const opacity = a * (1 - b);
        s4Button.style.opacity = String(opacity);
        s4Button.style.pointerEvents = opacity > 0.05 ? 'auto' : 'none';
      }
    }
  };

  const updateRail = (currentS: number) => {
    if (!rail || !railBall) return;

    const p = clamp(currentS / 6, 0, 1);
    const y = p * railHeight;
    railBall.style.transform = `translateY(${y}px) rotate(${p * 900}deg)`;

    if (currentS > 6.3 || currentS < -0.2) {
      rail.classList.add(railHiddenClass);
    } else {
      rail.classList.remove(railHiddenClass);
    }
  };

  // Load the five stills immediately so the experience renders on frame 0.
  for (const still of STILL_FRAMES) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (disposed) return;
      if (!frames[still.frame]?.isVideo) {
        frames[still.frame] = { img, isVideo: false };
        dirty = true;
        scheduleTick();
      }
    };
    img.src = still.url;
  }

  // Background film frame extractor (skipped under reduced motion or lack of
  // RVFC). The 56 MB film is deferred until the page has loaded and the
  // browser is idle: on a slow phone it would otherwise compete with the
  // hero headline, CSS and fonts for bandwidth during the LCP window. The
  // self-hosted stills carry the first frames in the meantime.
  let video: VideoWithRVFC | null = null;
  let rvfcHandle = 0;
  let passCount = 0;
  const captureCanvas = document.createElement('canvas');
  const captureCtx = captureCanvas.getContext('2d');

  const cleanupVideo = () => {
    if (!video) return;
    if (rvfcHandle && typeof video.cancelVideoFrameCallback === 'function') {
      video.cancelVideoFrameCallback(rvfcHandle);
      rvfcHandle = 0;
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    video = null;
  };

  const onVisibilityChange = () => {
    if (!video) return;
    if (document.hidden) {
      video.pause();
    } else {
      video.play().catch(() => {});
    }
  };

  let started = false;
  const startFilm = () => {
    if (started || disposed) return;
    started = true;
    const capW = portrait ? 1120 : 1600;
    const capH = portrait ? 630 : 900;
    captureCanvas.width = capW;
    captureCanvas.height = capH;

    video = document.createElement('video') as VideoWithRVFC;
    video.src = FILM_URL;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.className = decoderVideoClass;
    video.setAttribute('aria-hidden', 'true');
    document.body.appendChild(video);

    const captureContext = captureCtx as CanvasRenderingContext2D;
    passCount = 1;

    const captureFrame = (_now: DOMHighResTimeStamp, meta: { mediaTime: number }) => {
      if (disposed || !video) return;
      const activeVideo = video;
      const idx = clamp(Math.round(meta.mediaTime * FILM_FPS), 0, TOTAL_FRAMES - 1);

      if (!frames[idx]?.isVideo) {
        try {
          captureContext.drawImage(activeVideo, 0, 0, capW, capH);
          captureCanvas.toBlob(
            (blob) => {
              if (disposed || !blob) return;
              if (frames[idx]?.isVideo) return;
              const objectUrl = URL.createObjectURL(blob);
              const img = new Image();
              img.onload = () => {
                if (disposed) {
                  URL.revokeObjectURL(objectUrl);
                  return;
                }
                const prev = frames[idx];
                if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
                frames[idx] = { img, isVideo: true, objectUrl };
                videoFrameCount += 1;
                if (Math.abs(idx - lastDrawnFrame) <= 2) {
                  dirty = true;
                  scheduleTick();
                }
              };
              img.onerror = () => URL.revokeObjectURL(objectUrl);
              img.src = objectUrl;
            },
            'image/jpeg',
            0.86
          );
        } catch {
          // Canvas capture failed for this frame; stills remain as fallback.
        }
      }

      if (typeof activeVideo.requestVideoFrameCallback === 'function') {
        rvfcHandle = activeVideo.requestVideoFrameCallback(captureFrame);
      }
    };

    const onEnded = () => {
      if (disposed || !video) return;
      const ratio = videoFrameCount / TOTAL_FRAMES;
      if (ratio < 0.93 && passCount < 2) {
        passCount += 1;
        video.currentTime = 0;
        video.play().catch(() => cleanupVideo());
      } else {
        cleanupVideo();
      }
    };

    video.addEventListener('ended', onEnded);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (typeof video.requestVideoFrameCallback === 'function') {
      rvfcHandle = video.requestVideoFrameCallback(captureFrame);
    }
    video.play().catch(() => {
      // Autoplay blocked or network unavailable — stills carry the experience.
      cleanupVideo();
    });
  };

  const idleWindow = window as IdleWindow;
  let filmTimer: number | undefined;
  let idleHandle: number | undefined;
  const scheduleFilm = () => {
    if (typeof idleWindow.requestIdleCallback === 'function') {
      idleHandle = idleWindow.requestIdleCallback(startFilm, { timeout: 1500 });
    } else {
      filmTimer = window.setTimeout(startFilm, 200);
    }
  };
  // Save-Data and 2G connections keep the stills only.
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  const liteConnection =
    connection?.saveData === true ||
    (typeof connection?.effectiveType === 'string' && connection.effectiveType.endsWith('2g'));
  if (!reducedMotion && supportsRVFC && captureCtx && !liteConnection) {
    if (document.readyState === 'complete') {
      scheduleFilm();
    } else {
      window.addEventListener('load', scheduleFilm, { once: true });
    }
  }

  const tick = (ts: number) => {
    rafId = 0;
    if (disposed) return;
    const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    const rawGoal = (window.scrollY - heroTop) / stageHeight;
    const goal = Math.max(-0.5, rawGoal);

    let needsMoreFrames = false;
    if (reducedMotion) {
      s = goal;
    } else {
      const diff = goal - s;
      if (Math.abs(diff) < 0.0003) {
        s = goal;
      } else {
        s += diff * (1 - Math.exp(-dt / 0.1));
        needsMoreFrames = true;
      }
    }

    const changed = Math.abs(s - lastDrawnS) > 0.0001;
    if (changed || dirty) {
      const clampedS = clamp(s, 0, 6);
      const filmTime = reducedMotion
        ? reducedMotionStillIndex(clampedS) / FILM_FPS
        : clamp(timeCurve(clampedS), 0, FILM_DURATION_SEC);
      const frameIdx = reducedMotion
        ? reducedMotionStillIndex(clampedS)
        : clamp(Math.round(filmTime * FILM_FPS), 0, TOTAL_FRAMES - 1);

      if (s <= 7.1 || dirty) {
        drawFrame(frameIdx, filmTime);
        lastDrawnFrame = frameIdx;
      }
      updateOverlays(s);
      updateRail(s);
      lastDrawnS = s;
      dirty = false;
    }

    if (needsMoreFrames || dirty) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  measure();
  s = clamp((window.scrollY - heroTop) / stageHeight, -0.5, 10);
  updateOverlays(s);
  updateRail(s);

  window.addEventListener('scroll', scheduleTick, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('load', measure, { passive: true });
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!disposed) measure();
    });
  }

  scheduleTick();

  return () => {
    disposed = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    window.removeEventListener('scroll', scheduleTick);
    window.removeEventListener('resize', measure);
    window.removeEventListener('load', measure);
    window.removeEventListener('load', scheduleFilm);
    if (filmTimer !== undefined) window.clearTimeout(filmTimer);
    if (idleHandle !== undefined && typeof idleWindow.cancelIdleCallback === 'function') {
      idleWindow.cancelIdleCallback(idleHandle);
    }
    document.removeEventListener('visibilitychange', onVisibilityChange);
    cleanupVideo();
    for (const entry of frames) {
      if (entry?.objectUrl) URL.revokeObjectURL(entry.objectUrl);
    }
  };
}
