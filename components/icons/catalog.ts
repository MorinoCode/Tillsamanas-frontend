import raw from './catalog.json';
import type { PaintColor } from './Icon3D';

/** Glyph group, matching the file name under `./glyphs/`. */
export type GlyphGroup =
  | 'navigation'
  | 'actions'
  | 'status'
  | 'communication'
  | 'time'
  | 'objects'
  | 'security'
  | 'people';

/** Every glyph name; the keys of `catalog.json`. */
export type GlyphName = keyof typeof raw;

export interface GlyphMeta {
  group: GlyphGroup;
  /** True for direction-bearing glyphs that mirror under `dir="rtl"`. */
  directional?: boolean;
  /** Every colour ramp the glyph paints with, excluding the shared gloss. */
  palette: readonly PaintColor[];
  /** Smallest size (px) where the glyph's inner detail stays legible. */
  minSize: 12 | 14;
  /** One-line "which glyph when" rule, shown in the README and gallery. */
  use: string;
}

/**
 * One metadata record per glyph, stored in `catalog.json` so plain Node
 * scripts can read it. It feeds RTL mirroring, the README catalogue, the
 * `/dev/icons` gallery and the icon integrity test.
 */
export const GLYPH_META = raw as unknown as Record<GlyphName, GlyphMeta>;

export const GLYPH_NAMES = Object.keys(GLYPH_META) as GlyphName[];
