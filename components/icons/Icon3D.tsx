import type { ReactNode, SVGProps } from 'react';
import { GLYPH_META } from './catalog';
import type { GlyphName } from './catalog';

/**
 * Paint ramps of the Tillsamanas 3D icon set.
 * Light comes from the top-left of the 32x32 canvas, so every ramp runs from
 * a lit top-left stop through the body colour to a shaded bottom-right stop.
 */
export type PaintColor =
  | 'teal'
  | 'tealDeep'
  | 'mint'
  | 'gold'
  | 'goldDeep'
  | 'berry'
  | 'berryDeep'
  | 'red'
  | 'redDeep'
  | 'lapis'
  | 'lapisDeep'
  | 'forest'
  | 'forestDeep'
  | 'ink'
  | 'inkDeep'
  | 'porcelain'
  | 'porcelainDeep'
  | 'peach'
  | 'peachDeep'
  | 'coffee'
  | 'coffeeDeep';

export type PaintToken = PaintColor | 'gloss';

const RAMPS: Record<PaintColor, readonly [string, string, string]> = {
  teal: ['#8AEADB', '#1FA391', '#0A574D'],
  tealDeep: ['#1F8C7C', '#0B5B51', '#04332D'],
  mint: ['#E2FBF5', '#95E6D7', '#3FB7A4'],
  gold: ['#FFEDB8', '#EEB64E', '#9A6112'],
  goldDeep: ['#D99B36', '#A26816', '#693E07'],
  berry: ['#FFB8B2', '#DD5F66', '#852632'],
  berryDeep: ['#B9434E', '#832632', '#52141C'],
  red: ['#FFA09B', '#E3353F', '#8D0E19'],
  redDeep: ['#B8202B', '#8A111B', '#57090F'],
  lapis: ['#BEDDFF', '#4F88C6', '#224673'],
  lapisDeep: ['#35679E', '#214572', '#122945'],
  forest: ['#B9EFC9', '#3BA96D', '#155431'],
  forestDeep: ['#2C8C5B', '#165633', '#0B3320'],
  ink: ['#7B9089', '#3A4F48', '#152420'],
  inkDeep: ['#2D403A', '#192A25', '#0B1512'],
  porcelain: ['#FFFFFF', '#F4F0E1', '#C7C1AC'],
  porcelainDeep: ['#DAD5C4', '#B4AE99', '#888370'],
  peach: ['#FFE6CD', '#F0B58A', '#BD7447'],
  peachDeep: ['#D9966A', '#B06E44', '#7C4A2A'],
  coffee: ['#F0C08E', '#A8682F', '#5F3512'],
  coffeeDeep: ['#8A5527', '#5F3512', '#3A1F09'],
};

/** Prefix shared by every gradient id in the icon set's single gradient sheet. */
const SHEET_ID_PREFIX = 't3d';

/** Gradient id of a paint token inside the shared sheet (`t3d-teal`, `t3d-gloss`, ...). */
function paintId(token: PaintToken): string {
  return `${SHEET_ID_PREFIX}-${token}`;
}

/** Resolve a palette token to a CSS `url(#...)` paint in the shared sheet. */
export type PaintFn = (token: PaintToken) => string;

export interface Icon3DProps
  extends Omit<SVGProps<SVGSVGElement>, 'children' | 'viewBox' | 'width' | 'height'> {
  /** Rendered width and height. Defaults to 24; `h-* w-*` classes override it. */
  size?: number | string;
  /** Accessible name. Without it the icon is decorative (`aria-hidden`). */
  title?: string;
  /**
   * Catalogue name of the glyph. Directional glyphs pass it so the frame can
   * mark them `data-directional="true"` and the shared RTL rule can mirror
   * them.
   */
  glyph?: GlyphName;
  children: (paint: PaintFn) => ReactNode;
}

/** Public props of every icon in the set (glyphs fill in `glyph` themselves). */
export type IconProps = Omit<Icon3DProps, 'children' | 'glyph'>;

/** Shared type for icon lookup tables and wrapper components. */
export type IconComponent = (props: IconProps) => ReactNode;

const DEFAULT_FILTER = 'drop-shadow(0 1px 1px rgba(21, 36, 32, 0.22))';

/**
 * The one gradient sheet every 3D icon paints from: all 21 colour ramps plus
 * the gloss highlight, each defined once with a stable `t3d-<token>` id.
 *
 * Render it once per HTML document. The web app mounts it in `AppShell` (shared
 * by both root layouts) and the admin panel mounts it in its root layout. It is
 * a zero-size, aria-hidden SVG that must stay in the DOM (not `display: none`)
 * so `url(#t3d-...)` paints in other SVGs resolve.
 */
export function IconDefs() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      data-icon-defs=""
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        {(Object.keys(RAMPS) as PaintColor[]).map((token) => {
          const [from, mid, to] = RAMPS[token];
          return (
            <linearGradient
              key={token}
              id={paintId(token)}
              x1="4"
              y1="3"
              x2="27"
              y2="29"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor={from} />
              <stop offset="0.5" stopColor={mid} />
              <stop offset="1" stopColor={to} />
            </linearGradient>
          );
        })}
        <radialGradient id={paintId('gloss')} cx="0.32" cy="0.26" r="0.82">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.25" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/**
 * Shared 3D icon frame: a 32x32 canvas, a gloss light source, accessible
 * defaults and paint that points at the shared `<IconDefs />` sheet. Glyphs
 * only draw shapes; the frame owns the paint.
 */
export function Icon3D(props: Icon3DProps) {
  const {
    size = 24,
    title,
    glyph,
    children,
    className,
    style,
    role,
    'aria-label': ariaLabel,
    'aria-hidden': ariaHidden,
    ...rest
  } = props;
  const label = title ?? ariaLabel;
  const paint: PaintFn = (token) => `url(#${paintId(token)})`;
  const directional = glyph ? GLYPH_META[glyph].directional === true : false;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      focusable="false"
      {...(directional ? { 'data-directional': 'true' } : {})}
      {...rest}
      role={role ?? (label ? 'img' : undefined)}
      aria-label={label}
      aria-hidden={ariaHidden ?? (label ? undefined : true)}
      className={className}
      style={{ filter: DEFAULT_FILTER, ...style }}
    >
      {title ? <title>{title}</title> : null}
      {children(paint)}
    </svg>
  );
}
