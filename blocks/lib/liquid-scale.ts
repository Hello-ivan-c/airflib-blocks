/**
 * liquidScale: the units of the glass's settings. People set frost and depth as shares, 0–100; the
 * glass is drawn with a blur in px and a share of its own size.
 * Docs: https://airflib.com/docs/lib#liquid-scale
 */

export const PERCENT = 100;
/** Frost: 0 % is a breath of it, 100 % is fully matte. */
const FROST_MIN_PX = 0.5;
const FROST_MAX_PX = 12;
/** Frost is written to a hundredth of a px: 2.8, never 2.8000000000000003. */
const FROST_STEPS_PER_PX = 100;
/** Depth: 50 % bends all the way to the middle, 100 % twice as deep, a lens with no flat spot. */
const DEPTH_AT_FULL = 2;

/** The frost share (0–100) as a blur in px. */
export function frostPx(frost: number): number {
  const share = Math.min(Math.max(frost, 0), PERCENT) / PERCENT;
  const px = FROST_MIN_PX + share * (FROST_MAX_PX - FROST_MIN_PX);
  return Math.round(px * FROST_STEPS_PER_PX) / FROST_STEPS_PER_PX;
}

/** The depth share (0–100) as a share of the glass's size. */
export function depthShare(depth: number): number {
  return (depth / PERCENT) * DEPTH_AT_FULL;
}
