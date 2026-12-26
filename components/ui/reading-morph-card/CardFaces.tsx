'use client';

import * as React from 'react';
import { ReadingScene, ReadingStat } from './motion';

export function renderStatBlock(s: ReadingStat, pseudo: boolean) {
  return (
    <>
      <span className={pseudo ? 'rmc-sv rmc-pseudo' : 'rmc-sv'} data-text={s.value}>
        {pseudo ? null : s.value}
      </span>
      {s.label ? (
        <span className={pseudo ? 'rmc-sl rmc-pseudo' : 'rmc-sl'} data-text={s.label}>
          {pseudo ? null : s.label}
        </span>
      ) : null}
    </>
  );
}

interface GhostFacesProps {
  ghostARef: React.RefObject<HTMLDivElement>;
  ghostBRef: React.RefObject<HTMLDivElement>;
  title: string;
  author: string;
  synopsis: string;
  resumeLabel: string;
  stats: ReadingStat[];
  shownStats: ReadingStat[];
}

export const GhostFaces: React.FC<GhostFacesProps> = ({
  ghostARef,
  ghostBRef,
  title,
  author,
  synopsis,
  resumeLabel,
  stats,
  shownStats,
}) => (
  <>
    {/* Ghost faces: laid out for real, never shown, measured for the morph. */}
    <div ref={ghostARef} className="rmc-ghost rmc-ghost-a" aria-hidden="true">
      <div className="rmc-head">
        <div className="rmc-headtxt">
          <span className="rmc-t rmc-pseudo" data-text={title} style={{ fontSize: 25 }} />
          <span className="rmc-a rmc-pseudo" data-text={author} />
        </div>
        <span className="rmc-gbtn rmc-pseudo" data-text={resumeLabel} />
      </div>
      <div className="rmc-gstats">
        {stats.map((s, i) => (
          <div key={i} style={{ position: 'relative' }}>
            {i > 0 ? (
              <span
                className="rmc-gdiv"
                style={{ position: 'absolute', insetInlineStart: 0, top: 2, bottom: 2, width: 1 }}
              />
            ) : null}
            <div className="rmc-gstat">
              <span className="rmc-gs">{renderStatBlock(s, true)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
    <div ref={ghostBRef} className="rmc-ghost rmc-ghost-b" aria-hidden="true">
      <div className="rmc-gframe" />
      <div className="rmc-body">
        <span className="rmc-t rmc-pseudo" data-text={title} style={{ fontSize: 29 }} />
        <span className="rmc-a rmc-pseudo" data-text={author} />
        <p className="rmc-syn rmc-pseudo" data-text={synopsis} />
        <div className="rmc-foot">
          <div className="rmc-gstats">
            {shownStats.map((s, i) => (
              <div key={i} className="rmc-gstat">
                <span className="rmc-gs">{renderStatBlock(s, true)}</span>
              </div>
            ))}
          </div>
          <span className="rmc-gbtn rmc-pseudo" data-text={resumeLabel} />
        </div>
      </div>
    </div>
  </>
);

interface StaticRestFaceProps {
  titleNode: React.ReactNode;
  author: string;
  synopsis: string;
  stats: ReadingStat[];
  resumeLabel: string;
  actionDisabled: boolean;
  actionAriaLabel?: string;
  onResumeClick: (e: React.MouseEvent) => void;
  onStopPointer: (e: React.SyntheticEvent) => void;
}

export const StaticRestFace: React.FC<StaticRestFaceProps> = ({
  titleNode,
  author,
  synopsis,
  stats,
  resumeLabel,
  actionDisabled,
  actionAriaLabel,
  onResumeClick,
  onStopPointer,
}) => (
  <div className="rmc-ghost rmc-ghost-a rmc-static">
    <div className="rmc-head">
      <div className="rmc-headtxt">
        <h3 className="rmc-t" style={{ fontSize: 25 }}>
          {titleNode}
        </h3>
        <span className="rmc-a">{author}</span>
      </div>
      <button
        type="button"
        className="rmc-gbtn"
        disabled={actionDisabled}
        aria-label={actionAriaLabel}
        onClick={onResumeClick}
        onPointerUp={onStopPointer}
      >
        {resumeLabel}
      </button>
    </div>
    <div className="rmc-gstats">
      {stats.map((s, i) => (
        <div key={i} style={{ position: 'relative' }}>
          {i > 0 ? (
            <span
              className="rmc-gdiv"
              style={{ position: 'absolute', insetInlineStart: 0, top: 2, bottom: 2, width: 1 }}
            />
          ) : null}
          <div className="rmc-gstat">
            <span className="rmc-gs">
              <span className="rmc-sv">{s.value}</span>
              {s.label ? <span className="rmc-sl">{s.label}</span> : null}
            </span>
          </div>
        </div>
      ))}
    </div>
    <p className="rmc-sr">{synopsis}</p>
  </div>
);

interface CarouselControlsProps {
  ctlRef: (el: HTMLDivElement | null) => void;
  gallery: ReadingScene[];
  current: number;
  previousSceneLabel: string;
  nextSceneLabel: string;
  sceneLabel: (index: number, total: number) => string;
  onStep: (delta: number) => void;
  onJump: (index: number) => void;
  onStopPointer: (e: React.SyntheticEvent) => void;
}

export const CarouselControls: React.FC<CarouselControlsProps> = ({
  ctlRef,
  gallery,
  current,
  previousSceneLabel,
  nextSceneLabel,
  sceneLabel,
  onStep,
  onJump,
  onStopPointer,
}) => {
  const n = gallery.length;
  return (
    <div className="rmc-ctl" ref={ctlRef} style={{ opacity: 0 }}>
      <button
        type="button"
        className="rmc-arrow rmc-arrow-prev"
        aria-label={previousSceneLabel}
        onClick={(e) => {
          e.stopPropagation();
          onStep(-1);
        }}
        onPointerUp={onStopPointer}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10 3.5 5.5 8l4.5 4.5" />
        </svg>
      </button>
      <button
        type="button"
        className="rmc-arrow rmc-arrow-next"
        aria-label={nextSceneLabel}
        onClick={(e) => {
          e.stopPropagation();
          onStep(1);
        }}
        onPointerUp={onStopPointer}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      </button>
      <div className="rmc-dots">
        {gallery.map((_, j) => (
          <button
            key={j}
            type="button"
            className="rmc-dot"
            aria-label={sceneLabel(j + 1, n)}
            aria-current={j === current ? 'true' : 'false'}
            onClick={(e) => {
              e.stopPropagation();
              onJump(j);
            }}
            onPointerUp={onStopPointer}
          />
        ))}
      </div>
    </div>
  );
};
