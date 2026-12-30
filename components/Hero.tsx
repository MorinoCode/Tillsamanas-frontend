'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { HERO_COPY, STILL_FRAMES } from './heroData';
import { mountHero } from './heroRuntime';
import styles from './Hero.module.css';

interface HeroProps {
  lang: Language;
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

  useEffect(
    () =>
      mountHero(
        {
          root: rootRef.current,
          stage: stageRef.current,
          canvas: canvasRef.current,
          rail: railRef.current,
          railBall: railBallRef.current,
          overlays: overlayRefs.current,
          lines: lineRefs.current,
          s4Button: s4BtnRef.current,
        },
        { railHidden: styles.railHidden, decoderVideo: styles.decoderVideo }
      ),
    []
  );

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
          {/* SSR poster behind the canvas so the opening still paints immediately
              as the LCP image without waiting for React hydration or canvas decode. */}
          <img
            src={STILL_FRAMES[0].url}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            className={styles.poster}
          />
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
            className={`${styles.say} ${styles.sayFirst}`}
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
                <span className="sr-only">{copy.s0SrContext}</span>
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
