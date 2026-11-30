/**
 * waistCut: the waist, a notch in a plate's trailing edge (shoulders + tip), as a clip path.
 * Docs: https://airflib.com/docs/lib#waist-cut
 *
 * The notch retracts like a drop pulling back: depth eases out (smoothstep), the shoulders keep
 * their radius, and the tip rounds out as it gets shallower, so the last of the notch is a soft
 * dimple rather than a sharp nub. Shoulder and tip stay true touching circles at every step, never
 * squashed, never thinned. Height follows from that geometry instead of being scaled.
 *
 * Its room is the plate's height as it is now. Each half holds a corner and half the notch; where
 * the two would meet in a point (a plate short for its radius, part folded or sized by you), both
 * give by the same share, corner and shoulder still of one radius, and the half stays a pill.
 *
 * It is a contour and never a picture. A new mask picture for each depth is decoded after its
 * frame: Safari then draws no plate for that frame and Firefox none of the strip with the waist. A
 * clip path is drawn in the frame it is set, with nothing to load.
 *
 * Its nought is the plate's trailing edge at half its height, where lib/waist-plate puts the
 * element that carries it, so it follows the plate's size with nothing measured. The hole reaches
 * past that edge, so a scaled plate leaves no fringe of itself beside the notch.
 */

const WAIST_TIP_RATIO = 0.2;
const WAIST_MIN_RADIUS_PX = 8;
/** How far past the plate's edge the hole reaches. */
const BLEED_PX = 4;
/** The clip's outside: farther out than any plate reaches. */
const REACH_PX = 10000;
const OUTSIDE = `M${String(-REACH_PX)} ${String(-REACH_PX)}H${String(REACH_PX)}V${String(REACH_PX)}H${String(-REACH_PX)}Z`;
/** How round the tip gets as the notch closes, as a share of the shoulder radius. */
const TIP_ROUND_OUT_SHARE = 0.6;
const SMOOTHSTEP_A = 3;
const SMOOTHSTEP_B = 2;
const PATH_PRECISION = 1000;

export interface WaistCut {
  /** The element's `clip-path`: all of the plate but the notch. */
  clipPath: string;
  /** Current notch depth (0 when closed). */
  depthPx: number;
  /** Current notch height, from the circle geometry. */
  heightPx: number;
  rightRadiusPx: number;
}

/**
 * Right waist notch at `open` (1 = full depth, 0 = closed) in a plate `heightPx` tall right now.
 */
export function waistCut(radiusPx: number, heightPx: number, open = 1): WaistCut {
  const corner = Math.max(radiusPx, 0);
  const half = Math.max(heightPx, 0) / 2;
  const shoulder = Math.max(corner, WAIST_MIN_RADIUS_PX);
  const openness = clamp(open, 0, 1);
  const depth = (shoulder + shoulder * WAIST_TIP_RATIO) * smoothstep(openness);
  // The tip rounds out over the closing half; depth eases so start and end stay soft.
  const rounded =
    WAIST_TIP_RATIO + (TIP_ROUND_OUT_SHARE - WAIST_TIP_RATIO) * smoothstep(1 - openness);
  // Shoulder circle touches the plate edge; tip circle reaches `depth` in. Centres stay `reach` apart.
  const reach = shoulder * (1 + rounded);
  const run = reach - depth;
  const rise = Math.sqrt(Math.max(reach * reach - run * run, 0));
  // A corner and half a notch, or they cross in a point.
  const needs = corner + rise;
  const fits = needs > half ? half / needs : 1;
  const rightRadiusPx = corner * fits;
  if (depth <= 0 || fits <= 0) {
    return { clipPath: clipOf(""), depthPx: 0, heightPx: 0, rightRadiusPx };
  }

  const notch = notchPath({
    shoulder: shoulder * fits,
    tip: shoulder * rounded * fits,
    run: run * fits,
    rise: rise * fits,
  });
  return {
    clipPath: clipOf(notch),
    depthPx: depth * fits,
    heightPx: 2 * rise * fits,
    rightRadiusPx,
  };
}

/** Cuts the notch into the plate: `element` is the plate's `__cut` (lib/waist-plate). */
export function paintWaist(element: HTMLElement, cut: WaistCut): void {
  element.style.setProperty("clip-path", cut.clipPath);
}

// ── Internals ─────────────────────────────

/** Plate edge → shoulder arc → tip arc (around the deepest point) → shoulder arc → back. */
function notchPath(geometry: {
  shoulder: number;
  tip: number;
  run: number;
  rise: number;
}): string {
  const { shoulder, tip, run, rise } = geometry;
  const reach = shoulder + tip;
  // Where the shoulder circle meets the tip circle (they touch along the line between centres).
  const touchX = fmt((shoulder * run) / reach - shoulder);
  const touchY = (tip * rise) / reach;
  const shoulderR = `${fmt(shoulder)} ${fmt(shoulder)}`;
  const tipR = `${fmt(tip)} ${fmt(tip)}`;
  const out = String(BLEED_PX);
  return `M${out} ${fmt(-rise)}H0A${shoulderR} 0 0 1 ${touchX} ${fmt(-touchY)}A${tipR} 0 0 0 ${touchX} ${fmt(touchY)}A${shoulderR} 0 0 1 0 ${fmt(rise)}H${out}Z`;
}

/** Everything, with the notch left out (an even-odd hole). */
function clipOf(notch: string): string {
  return `path(evenodd, "${OUTSIDE}${notch}")`;
}

function fmt(value: number): string {
  return String(Math.round(value * PATH_PRECISION) / PATH_PRECISION);
}

/** 0→1 with zero speed at both ends (the classic 3t² − 2t³ smoothstep). */
function smoothstep(value: number): number {
  return value * value * (SMOOTHSTEP_A - SMOOTHSTEP_B * value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
