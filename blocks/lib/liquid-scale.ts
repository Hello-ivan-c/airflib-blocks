/**
 * liquidScale: the units of the glass's settings. People set every one of them as a share, 0–100;
 * the glass is drawn with px, factors and a share of its own size.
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
/** Gravity: at 100 % panes start to flow together this far apart, in px. */
const GRAVITY_MAX_PX = 48;
/** Distortion: at 100 % the edge bends what is behind it this far, in px. */
const REFRACTION_MAX_PX = 120;
/** Colour: 0 % leaves the colours behind as they are, 100 % lifts them two and a half times. */
const SATURATION_MIN = 1;
const SATURATION_MAX = 2.5;

/** A share, 0–100, as 0–1; out of range is held at the nearest end. */
function share(percent: number): number {
  return Math.min(Math.max(percent, 0), PERCENT) / PERCENT;
}

/** The frost share (0–100) as a blur in px. */
export function frostPx(frost: number): number {
  const px = FROST_MIN_PX + share(frost) * (FROST_MAX_PX - FROST_MIN_PX);
  return Math.round(px * FROST_STEPS_PER_PX) / FROST_STEPS_PER_PX;
}

/** The depth share (0–100) as a share of the glass's size. */
export function depthShare(depth: number): number {
  return (depth / PERCENT) * DEPTH_AT_FULL;
}

/** The gravity share (0–100) as the gap, in px, at which panes start to flow together. */
export function gravityPx(gravity: number): number {
  return share(gravity) * GRAVITY_MAX_PX;
}

/** The distortion share (0–100) as the furthest bend, in px. */
export function refractionPx(refraction: number): number {
  return share(refraction) * REFRACTION_MAX_PX;
}

/** The colour share (0–100) as a saturation factor, 1 = untouched. */
export function saturationFactor(saturation: number): number {
  return SATURATION_MIN + share(saturation) * (SATURATION_MAX - SATURATION_MIN);
}

/** The elasticity share (0–100) as 0–1. */
export function elasticityShare(elasticity: number): number {
  return share(elasticity);
}
