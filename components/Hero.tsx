'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import {
  FILM_DURATION_SEC,
  FILM_FPS,
  FILM_URL,
  HERO_COPY,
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
import styles from './Hero.module.css';

interface HeroProps {
  lang: Language;
}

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

export const Hero: React.FC<HeroProps> = ({ lang }) => {
  const copy = HERO_COPY[lang];
  const isRtl = lang === 'fa';
  const eventsHref = localizedHref(lang, '/events');

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const railBallRef = useRef<SVGSVGElement>(null);
  const overlayRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null, null]);
  const lineRefs = useRef<Array<Array<HTMLSpanElement | null>>>([[], [], [], [], []]);
  const s4BtnRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!root || !stage || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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
      if (railRef.current) {
        railHeight = railRef.current.getBoundingClientRect().height;
      }
      dirty = true;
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
        const el = overlayRefs.current[i];
        if (!el) continue;
        const [inFrom, inTo, outFrom, outTo] = OVERLAY_TIMINGS[i];
        const visible = currentS >= inFrom && currentS <= outTo;
        el.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) continue;

        const lines = lineRefs.current[i];
        for (let n = 0; n < lines.length; n++) {
          const span = lines[n];
          if (!span) continue;
          const gap = (inTo - inFrom) * 0.18 * n;
          const a = easeOutCubic(seg(currentS, inFrom + gap, inTo + gap));
          const b = seg(currentS, outFrom, outTo);
          const pct = (1 - a - b * b) * 112;
          span.style.transform = `translateY(${pct}%)`;
        }

        if (i === 4 && s4BtnRef.current) {
          const a = easeOutCubic(seg(currentS, inFrom, inTo));
          const b = seg(currentS, outFrom, outTo);
          const opacity = a * (1 - b);
          s4BtnRef.current.style.opacity = String(opacity);
          s4BtnRef.current.style.pointerEvents = opacity > 0.05 ? 'auto' : 'none';
        }
      }
    };

    const updateRail = (currentS: number) => {
      const railEl = railRef.current;
      const ballEl = railBallRef.current;
      if (!railEl || !ballEl) return;

      const p = clamp(currentS / 6, 0, 1);
      const y = p * railHeight;
      ballEl.style.transform = `translateY(${y}px) rotate(${p * 900}deg)`;

      if (currentS > 6.3 || currentS < -0.2) {
        railEl.classList.add(styles.railHidden);
      } else {
        railEl.classList.remove(styles.railHidden);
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
        }
      };
      img.src = still.url;
    }

    // Background film frame extractor (skipped under reduced motion or lack of RVFC).
    let video: VideoWithRVFC | null = null;
    let rvfcHandle = 0;
    let passCount = 0;
    let extracting = false;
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
      extracting = false;
    };

    const onVisibilityChange = () => {
      if (!video) return;
      if (document.hidden) {
        video.pause();
      } else if (extracting) {
        video.play().catch(() => {});
      }
    };

    if (!reducedMotion && supportsRVFC && captureCtx) {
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
      video.className = styles.decoderVideo;
      video.setAttribute('aria-hidden', 'true');
      document.body.appendChild(video);

      extracting = true;
      passCount = 1;

      const captureFrame = (_now: DOMHighResTimeStamp, meta: { mediaTime: number }) => {
        if (disposed || !video || !captureCtx) return;
        const idx = clamp(Math.round(meta.mediaTime * FILM_FPS), 0, TOTAL_FRAMES - 1);

        if (!frames[idx]?.isVideo) {
          try {
            captureCtx.drawImage(video, 0, 0, capW, capH);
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

        if (video && typeof video.requestVideoFrameCallback === 'function') {
          rvfcHandle = video.requestVideoFrameCallback(captureFrame);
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
    }

    const tick = (ts: number) => {
      if (disposed) return;
      const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      const rawGoal = (window.scrollY - heroTop) / stageHeight;
      const goal = Math.max(-0.5, rawGoal);

      if (reducedMotion) {
        s = goal;
      } else {
        const diff = goal - s;
        if (Math.abs(diff) < 0.0003) {
          s = goal;
        } else {
          s += diff * (1 - Math.exp(-dt / 0.1));
        }
      }

      const changed = Math.abs(s - lastDrawnS) > 0.0001;
      if (changed || dirty) {
        const clampedS = clamp(s, 0, 6);
        const filmTime = reducedMotion
          ? (reducedMotionStillIndex(clampedS) / FILM_FPS)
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

      rafId = window.requestAnimationFrame(tick);
    };

    measure();
    s = clamp((window.scrollY - heroTop) / stageHeight, -0.5, 10);
    updateOverlays(s);
    updateRail(s);

    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('load', measure, { passive: true });
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!disposed) measure();
      });
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('load', measure);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      cleanupVideo();
      for (const entry of frames) {
        if (entry?.objectUrl) URL.revokeObjectURL(entry.objectUrl);
      }
    };
  }, []);

  const setLineRef = (overlayIdx: number, lineIdx: number) => (el: HTMLSpanElement | null) => {
    lineRefs.current[overlayIdx][lineIdx] = el;
  };

  return (
    <>
      <div
        ref={rootRef}
        id="top"
        className={`${styles.hero} ${isRtl ? styles.heroRtl : ''}`}
      >
        <div ref={stageRef} className={styles.stage}>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            role="img"
            aria-label={copy.canvasLabel}
          />

          {/* s0: Opening over cream cable-knit hills */}
          <div
            ref={(el) => {
              overlayRefs.current[0] = el;
            }}
            id="s0"
            className={styles.say}
          >
            <div className={styles.s0}>
              <h1 className={`${styles.heading} ${styles.s0Heading}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(0, 0)} className={styles.lnInner}>
                    {copy.s0Lines[0]}
                  </span>
                </span>
                <span className={styles.ln}>
                  <span ref={setLineRef(0, 1)} className={`${styles.lnInner} ${styles.accentRed}`}>
                    {copy.s0Lines[1]}
                  </span>
                </span>
              </h1>
              <p className={`${styles.sub} ${styles.s0Sub} ${styles.subOnLight}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(0, 2)} className={styles.lnInner}>
                    {copy.s0Sub}
                  </span>
                </span>
              </p>
            </div>
          </div>

          {/* s1: Cobalt wave beat */}
          <div
            ref={(el) => {
              overlayRefs.current[1] = el;
            }}
            id="s1"
            className={styles.say}
          >
            <div className={styles.s1}>
              <h2 className={`${styles.heading} ${styles.big} ${styles.cobalt}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(1, 0)} className={styles.lnInner}>
                    {copy.s1Big}
                  </span>
                </span>
              </h2>
              <p className={`${styles.sub} ${styles.subOnLight}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(1, 1)} className={styles.lnInner}>
                    {copy.s1Sub}
                  </span>
                </span>
              </p>
              <span className={styles.ln}>
                <span ref={setLineRef(1, 2)} className={styles.lnInner}>
                  <Link href={eventsHref} className={styles.more}>
                    {copy.s1Link}
                  </Link>
                </span>
              </span>
            </div>
          </div>

          {/* s2: Butter-yellow dunes beat */}
          <div
            ref={(el) => {
              overlayRefs.current[2] = el;
            }}
            id="s2"
            className={styles.say}
          >
            <div className={styles.s2}>
              <h2 className={`${styles.heading} ${styles.big} ${styles.ochre}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(2, 0)} className={styles.lnInner}>
                    {copy.s2Big}
                  </span>
                </span>
              </h2>
              <p className={`${styles.sub} ${styles.subOchre}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(2, 1)} className={styles.lnInner}>
                    {copy.s2Sub}
                  </span>
                </span>
              </p>
            </div>
          </div>

          {/* s3: Close-up knitted fabric reveal */}
          <div
            ref={(el) => {
              overlayRefs.current[3] = el;
            }}
            id="s3"
            className={styles.say}
          >
            <div className={styles.s3}>
              <span className={`${styles.ln} ${styles.wait}`}>
                <span ref={setLineRef(3, 0)} className={styles.lnInner}>
                  {copy.s3Word}
                </span>
              </span>
            </div>
          </div>

          {/* s4: Final hold — three laughing people */}
          <div
            ref={(el) => {
              overlayRefs.current[4] = el;
            }}
            id="s4"
            className={styles.say}
          >
            <div className={styles.s4Layout}>
              <h2 className={`${styles.heading} ${styles.s4Heading}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(4, 0)} className={styles.lnInner}>
                    {copy.s4Words[0]}
                  </span>
                </span>
                <span className={styles.ln}>
                  <span ref={setLineRef(4, 1)} className={`${styles.lnInner} ${styles.accentRed}`}>
                    {copy.s4Words[1]}
                  </span>
                </span>
              </h2>
              <p className={`${styles.sub} ${styles.s4Sub}`}>
                <span className={styles.ln}>
                  <span ref={setLineRef(4, 2)} className={styles.lnInner}>
                    {copy.s4Sub}
                  </span>
                </span>
              </p>
              <div className={styles.s4BtnWrap}>
                <Link ref={s4BtnRef} href={eventsHref} className={styles.btn}>
                  {copy.s4Button}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scroll-progress yarn rail */}
      <div
        ref={railRef}
        className={styles.rail}
        style={{ ['--h-pad' as string]: 'clamp(20px, 2.8vw, 48px)' }}
        aria-hidden="true"
      >
        <div className={styles.railLine} />
        <svg
          ref={railBallRef}
          className={styles.railBall}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
        >
          <circle cx="12" cy="12" r="10.5" fill="#c8101a" />
          <path d="M4.5 9.5c4.5-3 10.5-3 15 0" stroke="#7d070d" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M3 13.5c5.5-2.8 12.5-2.8 18 0" stroke="#7d070d" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M5.5 17.5c4-2 9-2 13 0" stroke="#7d070d" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M8.5 3.8c3.2 5.2 4.2 11.2 2.2 16.8" stroke="#7d070d" strokeWidth="1.15" strokeLinecap="round" />
          <path d="M15.8 4.2c-2.2 5.6-1.5 11.5 1.2 16" stroke="#7d070d" strokeWidth="1.15" strokeLinecap="round" />
        </svg>
      </div>
    </>
  );
};
