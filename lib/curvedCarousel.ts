/** Geometry of the landing carousel: flat in the middle, swelling towards both screen edges. */
export const CARD_GAP = 20;
/** Matches `--card-height` in CurvedCarousel.module.css. */
export const cardHeight = (viewport: number) => (viewport < 640 ? 440 : 544);
/** Extra height a card has gained one card-width into the curve. */
const LIFT = 0.3;
/** CSS perspective distance, in card widths. */
const PERSPECTIVE = 2.4;

export interface SlotStyle {
  transform: string;
  transformOrigin: string;
  clipPath: string;
}

export const cardWidth = (viewport: number) => Math.min(340, Math.max(280, viewport * 0.21));

/** Whole sets of cards needed so a slot only ever wraps around off screen. */
export const copiesNeeded = (count: number, viewport: number) =>
  Math.ceil((viewport / (cardWidth(viewport) + CARD_GAP) + 3) / count);

/** Signed distance of a slot from the centre, the short way round the ring. */
export function ringDistance(index: number, position: number, count: number): number {
  const d = (((index - position) % count) + count) % count;
  return d >= count / 2 ? d - count : d;
}

export function layoutSlots(position: number, count: number, viewport: number): SlotStyle[] {
  const card = cardWidth(viewport);
  const height = cardHeight(viewport);
  const flat = Math.max(viewport / 2 - card * 0.8, card / 2);
  const scaleAt = (x: number) => {
    const t = Math.max(0, (x - flat) / card);
    return 1 + LIFT * (t < 1 ? t * t : 2 * t - 1);
  };
  const styles: SlotStyle[] = [];
  const distances = Array.from({ length: count }, (_, i) => ringDistance(i, position, count));

  for (const side of [1, -1]) {
    // Magnified cards are wider, so each one pushes the next further out.
    let pushed = 0;
    const outwards = distances
      .map((d, index) => ({ index, d: Math.abs(d), side: d < 0 ? -1 : 1 }))
      .filter((slot) => slot.side === side)
      .sort((a, b) => a.d - b.d);
    for (const { index, d } of outwards) {
      const inner = d * (card + CARD_GAP) - card / 2;
      const from = scaleAt(inner);
      const to = scaleAt(inner + card);
      // The card swings towards the viewer around its inner edge until its outer edge is `to` tall.
      const sin = (1 - from / to) * PERSPECTIVE;
      const x = side * (inner + pushed);
      // Perspective grows in a straight line; the clip bends that line into the curve.
      const middle = from / (1 - sin / (2 * PERSPECTIVE));
      const dip = Math.max(0, height * (1 - scaleAt(inner + card / 2) / middle));
      styles[index] = {
        transform: `translateX(${side === 1 ? x : x - card}px) scale(${from}) perspective(${card * PERSPECTIVE}px) rotateY(${-side * Math.asin(sin)}rad)`,
        transformOrigin: side === 1 ? '0 50%' : '100% 50%',
        clipPath:
          dip < 0.5
            ? 'none'
            : `path("M0 0Q${card / 2} ${2 * dip} ${card} 0V${height}Q${card / 2} ${height - 2 * dip} 0 ${height}Z")`,
      };
      pushed += card * (to * Math.sqrt(1 - sin * sin) - 1) + CARD_GAP * (to - 1);
    }
  }
  return styles;
}
