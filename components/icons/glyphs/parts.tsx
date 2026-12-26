import type { PaintColor, PaintFn } from '../Icon3D';

export type BadgeColor = 'berry' | 'forest' | 'gold' | 'lapis' | 'red';

const BADGE_DEEP: Record<BadgeColor, PaintColor> = {
  berry: 'berryDeep',
  forest: 'forestDeep',
  gold: 'goldDeep',
  lapis: 'lapisDeep',
  red: 'redDeep',
};

/**
 * Shared 3D badge used by the round status glyphs: an extruded deep disc, the
 * lit front disc and the top-left gloss ellipse.
 */
export function Badge({
  p,
  color,
  gloss = 0.7,
}: {
  p: PaintFn;
  color: BadgeColor;
  gloss?: number;
}) {
  return (
    <>
      <circle cx="16" cy="17.5" r="11.8" fill={p(BADGE_DEEP[color])} />
      <circle cx="16" cy="15.6" r="11.8" fill={p(color)} />
      <ellipse
        cx="10.8"
        cy="9.6"
        rx="4"
        ry="2.2"
        transform="rotate(-35 10.8 9.6)"
        fill={p('gloss')}
        opacity={gloss}
      />
    </>
  );
}

/**
 * Depth offset for an extruded back layer or the soft shadow copy of a front
 * shape (about 0.5 × 1.4 units behind the face).
 */
export function extrude(x: number, y: number): string {
  return `translate(${x} ${y})`;
}
