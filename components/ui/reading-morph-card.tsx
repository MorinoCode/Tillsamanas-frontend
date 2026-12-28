'use client';

import * as React from 'react';
import {
  AnimState,
  DEFAULT_SCENES,
  DEFAULT_STATS,
  Geo,
  Live,
  OMEGA,
  ReadingMorphCardLabels,
  ReadingMorphCardProps,
  ReadingScene,
  ReadingStat,
  clamp01,
  drawMorphFrame,
  inkCut,
  lead,
  lerp,
  measureMorphGeometry,
  ringOffset,
  seg,
  springStep,
} from './reading-morph-card/motion';
import { READING_MORPH_CARD_CSS } from './reading-morph-card/styles';
import {
  CarouselControls,
  GhostFaces,
  StaticRestFace,
  renderStatBlock,
} from './reading-morph-card/CardFaces';

/**
 * Reading Morph Card — one card with two faces.
 *
 * At rest it is a dark, full-bleed painting: title and subtitle top left, a
 * frosted action pill top right, four stats along the bottom. Hover it (or tab
 * to it, or tap it) and the same card turns light: the painting insets into a
 * rounded frame that becomes a carousel of scenes, the title travels down under
 * it and grows, the pill drops to the bottom right as a raised light button,
 * the stats reflow beside it, and the synopsis and carousel controls settle in
 * last.
 */
export type {
  ReadingStat,
  ReadingScene,
  ReadingMorphCardLabels,
  ReadingMorphCardProps,
};
export {
  READING_MORPH_CARD_CSS,
  clamp01,
  lerp,
  seg,
  springStep,
  ringOffset,
  lead,
  inkCut,
};

/** Direction of a text by its first letter; undefined leaves it to the card. */
const textDirection = (text: string) => {
  const letter = text.match(/\p{L}/u)?.[0];
  return letter && (/[\u0590-\u08FF\uFB1D-\uFEFC]/.test(letter) ? 'rtl' : 'ltr');
};

export default function ReadingMorphCard({
  title = 'Cinderwake',
  author = 'by Tamsin Ardell',
  synopsis = 'Sent to carry the last lantern across the ash coast, a ferrywoman follows a light that burns inside the fog itself, toward a shore that remembers everyone who failed to cross, and keeps their names in the tide for whoever comes next.',
  stats = DEFAULT_STATS,
  scenes,
  resumeLabel = 'Resume Reading',
  onResume,
  onOpen,
  openHref,
  open,
  priority = false,
  width = '460px',
  height = '544px',
  className,
  labels,
  actionDisabled = false,
  actionAriaLabel,
  dir,
}: ReadingMorphCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const ghostA = React.useRef<HTMLDivElement>(null);
  const ghostB = React.useRef<HTMLDivElement>(null);
  const live = React.useRef<Live>({ slides: [], stats: [], dividers: [] } as unknown as Live);
  const geo = React.useRef<Geo | null>(null);
  const anim = React.useRef<AnimState>({ m: 0, mv: 0, s: 0, sv: 0, raf: 0, last: 0, reduced: false });
  const target = React.useRef({ m: 0, s: 0 });
  // The click the browser fires after a touch tap that this card handles must
  // not activate anything else: the caller's click handler, the title button's
  // own open action on its first reveal tap, and the closing tap alike.
  const suppressClick = React.useRef(false);

  const [hovered, setHovered] = React.useState(false);
  const [focusOpen, setFocusOpen] = React.useState(false);
  const [tapped, setTapped] = React.useState(false);
  const [index, setIndex] = React.useState(0);
  const [active, setActive] = React.useState(false);
  const isOpen = open ?? (hovered || focusOpen || tapped);
  const gallery = scenes && scenes.length > 0 ? scenes : DEFAULT_SCENES;
  const n = gallery.length;
  const statsRef = React.useRef(stats);
  const nRef = React.useRef(n);
  const shownStats = stats.filter((s) => !s.restOnly);

  const roleDescription = labels?.roleDescription ?? 'book card';
  const previousSceneLabel = labels?.previousScene ?? 'Previous scene';
  const nextSceneLabel = labels?.nextScene ?? 'Next scene';
  const sceneLabel = labels?.sceneLabel ?? ((j: number, total: number) => 'Show scene ' + j + ' of ' + total);

  const draw = React.useCallback(() => {
    drawMorphFrame(geo.current as Geo, live.current, statsRef.current, nRef.current, anim.current);
  }, []);

  const measure = React.useCallback(() => {
    geo.current = measureMorphGeometry(
      cardRef.current as HTMLDivElement,
      ghostA.current as HTMLDivElement,
      ghostB.current as HTMLDivElement,
      statsRef.current
    );
    draw();
  }, [draw]);

  const kick = React.useCallback(() => {
    const st = anim.current;
    if (st.raf) return;
    st.last = 0;
    const step = (now: number) => {
      const dt = st.last ? Math.min((now - st.last) / 1000, 1 / 30) : 1 / 60;
      st.last = now;
      const tg = target.current;
      if (st.reduced) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      } else {
        const mm = springStep(st.m, st.mv, tg.m, OMEGA, dt);
        st.m = mm[0];
        st.mv = mm[1];
        const ss = springStep(st.s, st.sv, tg.s, 7.5, dt);
        st.s = ss[0];
        st.sv = ss[1];
      }
      const gap = Math.max(
        Math.abs(st.m - tg.m) / 5e-4,
        Math.abs(st.mv) / 5e-3,
        Math.abs(st.s - tg.s) / 5e-4,
        Math.abs(st.sv) / 5e-3
      );
      const settled = gap < 1;
      if (settled) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      }
      draw();
      st.raf = settled ? 0 : requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }, [draw]);

  React.useLayoutEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setActive(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setActive(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px 0px' }
    );
    io.observe(cardRef.current as HTMLDivElement);
    return () => io.disconnect();
  }, []);

  React.useEffect(() => {
    if (!active) return;
    target.current.m = isOpen ? 1 : 0;
    kick();
  }, [active, isOpen, kick]);

  React.useEffect(() => {
    if (!active) return;
    target.current.s = index;
    kick();
  }, [active, index, kick]);

  React.useLayoutEffect(() => {
    statsRef.current = stats;
    nRef.current = n;
    if (active) measure();
  }, [title, author, synopsis, resumeLabel, stats, n, dir, measure, active]);

  React.useLayoutEffect(() => {
    if (!active) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = () => {
      anim.current.reduced = mq.matches;
    };
    onMq();
    mq.addEventListener('change', onMq);
    if (open) {
      anim.current.m = 1;
      target.current.m = 1;
    }
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      ro.observe(cardRef.current as HTMLDivElement);
      for (const gh of [ghostA.current as HTMLDivElement, ghostB.current as HTMLDivElement]) {
        gh.querySelectorAll('.rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe').forEach((el) => {
          ro!.observe(el);
        });
      }
    }
    let alive = true;
    const onFonts = () => {
      if (alive) measure();
    };
    const fonts = document.fonts;
    if (fonts) {
      fonts.ready.then(onFonts);
      fonts.addEventListener('loadingdone', onFonts);
    }
    const st = anim.current;
    return () => {
      alive = false;
      if (ro) ro.disconnect();
      if (fonts) fonts.removeEventListener('loadingdone', onFonts);
      mq.removeEventListener('change', onMq);
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, measure]);

  React.useEffect(() => {
    if (!tapped) return;
    const onDown = (e: PointerEvent) => {
      if (!(cardRef.current as HTMLDivElement).contains(e.target as Node)) setTapped(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [tapped]);

  const go = (d: number) => setIndex((i) => i + d);
  const goTo = (j: number) =>
    setIndex((i) => {
      const cur = ((i % n) + n) % n;
      let d = j - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return i + d;
    });
  const current = ((index % n) + n) % n;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const titleInk = (
    <>
      <span className="rmc-inkl">
        <span className="rmc-t">{title}</span>
      </span>
      <span className="rmc-inkd" aria-hidden="true">
        <span className="rmc-t rmc-pseudo" data-text={title} />
      </span>
    </>
  );

  const titleControl = (content: React.ReactNode) =>
    onOpen ? (
      openHref ? (
        <a
          href={openHref}
          className="rmc-open"
          draggable={false}
          onClick={(e) => {
            e.stopPropagation();
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onOpen();
          }}
        >
          {content}
        </a>
      ) : (
        <button
          type="button"
          className="rmc-open"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          {content}
        </button>
      )
    ) : (
      content
    );

  const onResumeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onResume) onResume();
  };

  const L = live.current;

  return (
    <div
      ref={cardRef}
      className={'rmc-card' + (className ? ' ' + className : '')}
      style={{ width, height }}
      dir={dir}
      tabIndex={0}
      role="group"
      aria-roledescription={roleDescription}
      aria-label={author ? `${title}, ${author}` : title}
      data-title-dir={textDirection(title)}
      data-synopsis-dir={textDirection(synopsis)}
      data-open={isOpen ? 'true' : 'false'}
      onPointerEnter={(e) => {
        setActive(true);
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setHovered(false);
      }}
      onPointerDown={() => {
        suppressClick.current = false;
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse') return;
        const control = (e.target as Element).closest('button, a');
        if (control && !control.classList.contains('rmc-open')) return;
        setActive(true);
        suppressClick.current = true;
        if (!control) {
          setTapped((v) => !v);
        } else if (tapped) {
          suppressClick.current = false;
        } else {
          setTapped(true);
        }
      }}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onFocus={(e) => {
        if (e.target === e.currentTarget) setActive(true);
        let visible = false;
        try {
          visible = (e.target as Element).matches(':focus-visible');
        } catch {
          visible = true;
        }
        if (visible) setFocusOpen(true);
      }}
      onBlur={(e) => {
        if (!(cardRef.current as HTMLDivElement).contains(e.relatedTarget as Node)) setFocusOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setFocusOpen(false);
          setTapped(false);
          return;
        }
        if (e.key === 'Enter' && e.target === e.currentTarget && onOpen) {
          e.preventDefault();
          onOpen();
          return;
        }
        if (!isOpen) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          go(dir === 'rtl' ? -1 : 1);
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          go(dir === 'rtl' ? 1 : -1);
        }
      }}
    >
      {active ? (
        <GhostFaces
          ghostARef={ghostA}
          ghostBRef={ghostB}
          title={title}
          author={author}
          synopsis={synopsis}
          resumeLabel={resumeLabel}
          stats={stats}
          shownStats={shownStats}
        />
      ) : (
        <StaticRestFace
          titleNode={titleControl(title)}
          author={author}
          synopsis={synopsis}
          stats={stats}
          resumeLabel={resumeLabel}
          actionDisabled={actionDisabled}
          actionAriaLabel={actionAriaLabel}
          onResumeClick={onResumeClick}
          onStopPointer={stop}
        />
      )}

      {/* Live layers. */}
      <div
        className="rmc-frame"
        ref={(el) => {
          L.frame = el as HTMLDivElement;
        }}
      >
        {gallery.map((sc, j) => (
          <img
            key={sc.src + j}
            ref={(el) => {
              L.slides[j] = el as HTMLImageElement;
            }}
            className="rmc-slide"
            src={sc.src}
            alt={j === current ? sc.alt : ''}
            aria-hidden={j === current ? undefined : true}
            width={1536}
            height={1024}
            loading={priority && j === 0 ? 'eager' : 'lazy'}
            fetchPriority={priority && j === 0 ? 'high' : undefined}
            decoding="async"
            draggable={false}
            style={{ maxWidth: 'none', width: '100%', height: '100%' }}
          />
        ))}
        <div
          className="rmc-scrim"
          ref={(el) => {
            L.scrim = el as HTMLDivElement;
          }}
        />
        {active && n > 1 ? (
          <CarouselControls
            ctlRef={(el) => {
              L.ctl = el;
            }}
            gallery={gallery}
            current={current}
            previousSceneLabel={previousSceneLabel}
            nextSceneLabel={nextSceneLabel}
            sceneLabel={sceneLabel}
            onStep={go}
            onJump={goTo}
            onStopPointer={stop}
          />
        ) : null}
      </div>

      {active ? (
        <>
          <h3
            className="rmc-live rmc-ink rmc-live-title"
            ref={(el) => {
              L.title = el as HTMLElement;
            }}
            style={{ zIndex: 2 }}
          >
            {titleControl(titleInk)}
          </h3>
          <div
            className="rmc-live rmc-ink"
            ref={(el) => {
              L.author = el as HTMLDivElement;
            }}
            style={{ zIndex: 2 }}
          >
            <span className="rmc-inkl">
              <span className="rmc-a" style={{ marginTop: 0 }}>
                {author}
              </span>
            </span>
            <span className="rmc-inkd" aria-hidden="true">
              <span className="rmc-a rmc-pseudo" data-text={author} style={{ marginTop: 0 }} />
            </span>
          </div>
          <p
            className="rmc-live rmc-syn"
            ref={(el) => {
              L.syn = el as HTMLParagraphElement;
            }}
            style={{ margin: 0, opacity: 0, zIndex: 1 }}
          >
            {synopsis}
          </p>
          {stats.map((s, i) => (
            <div
              key={i}
              className="rmc-live rmc-ink"
              ref={(el) => {
                L.stats[i] = el as HTMLDivElement;
              }}
              style={{ zIndex: 2 }}
            >
              <span className="rmc-inkl">{renderStatBlock(s, false)}</span>
              <span className="rmc-inkd" aria-hidden="true">
                {renderStatBlock(s, true)}
              </span>
            </div>
          ))}
          {stats.slice(1).map((_, i) => (
            <div
              key={i}
              className="rmc-live rmc-div"
              ref={(el) => {
                L.dividers[i] = el as HTMLDivElement;
              }}
              style={{ width: 1, zIndex: 2 }}
              aria-hidden="true"
            />
          ))}
          <div
            className="rmc-btnshadow"
            ref={(el) => {
              L.btnShadow = el as HTMLDivElement;
            }}
            aria-hidden="true"
          />
          <button
            type="button"
            className="rmc-btn"
            ref={(el) => {
              L.btn = el as HTMLButtonElement;
            }}
            disabled={actionDisabled}
            aria-label={actionAriaLabel}
            onClick={onResumeClick}
            onPointerUp={stop}
          >
            <span
              className="rmc-glass"
              ref={(el) => {
                L.glass = el as HTMLSpanElement;
              }}
            />
            <span
              className="rmc-solid"
              ref={(el) => {
                L.solid = el as HTMLSpanElement;
              }}
            />
            <span
              className="rmc-bl rmc-bl-l"
              ref={(el) => {
                L.labelL = el as HTMLSpanElement;
              }}
            >
              {resumeLabel}
            </span>
            <span
              className="rmc-bl rmc-bl-d rmc-pseudo"
              ref={(el) => {
                L.labelD = el as HTMLSpanElement;
              }}
              data-text={resumeLabel}
              aria-hidden="true"
            />
          </button>
        </>
      ) : null}
    </div>
  );
}
