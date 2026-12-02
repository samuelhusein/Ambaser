// Where the mini player window goes and which size it takes. No Electron here, so that it can be tested.

export interface Point {
  x: number;
  y: number;
}
export interface Rect extends Point {
  width: number;
  height: number;
}
export interface Size {
  width: number;
  height: number;
}

const MARGIN = 24; // between a player in a corner and the edges
const FLICK = 40; // dragged this far one way, the player goes to the corner on that side
const SNAP = 16; // how far past halfway between two sizes a pulled edge must go to change size

// The controls' top left corner, kept inside an area.
export const fit = (spot: Point, area: Rect, size: Size): Point => ({
  x: Math.round(Math.min(Math.max(spot.x, area.x), area.x + area.width - size.width)),
  y: Math.round(Math.min(Math.max(spot.y, area.y), area.y + area.height - size.height)),
});

// The corner a dropped player goes to. Each direction it was dragged in picks that side; without a drag
// in a direction, or coming from another screen, the nearer side.
export function corner(from: Point, to: Point, area: Rect, size: Size): Point {
  const sameScreen = from.x >= area.x && from.x < area.x + area.width && from.y >= area.y && from.y < area.y + area.height;
  const side = (moved: number, at: number, low: number, high: number): number => {
    if (sameScreen && Math.abs(moved) >= FLICK) return moved < 0 ? low : high;
    return at - low < high - at ? low : high;
  };
  return {
    x: side(to.x - from.x, to.x, area.x + MARGIN, area.x + area.width - size.width - MARGIN),
    y: side(to.y - from.y, to.y, area.y + MARGIN, area.y + area.height - size.height - MARGIN),
  };
}

// Pulling a side edge asks for the width the edge would have if it followed the pointer: the size nearest to it
// (an index into `sizes`), straight there if the pull was quick. A little past halfway, so that a hand that
// wavers there does not flip between two sizes.
export function sizeFor(sizes: readonly Size[], now: number, wanted: number): number {
  const off = (i: number): number => Math.abs(sizes[i].width - wanted);
  const nearest = sizes.reduce((best, _each, i) => (off(i) < off(best) ? i : best), now);
  return off(nearest) + SNAP < off(now) ? nearest : now;
}
