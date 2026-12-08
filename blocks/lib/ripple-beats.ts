/**
 * rippleBeats: the timing of a charge and its discharge (lib/ripple-discharge draws it). Where each
 * beat stands at a moment: the pull that gathers, slowly and then harder, closing on a full pull
 * it never quite reaches; the front, let go hard and spreading ever slower going out, or falling
 * ever faster coming in; its swell, and the shimmer that outlasts it. Each starts and stops
 * easing and they overlap, so no beat has a hard edge. Only numbers: nothing here draws.
 * Docs: https://airflib.com/docs/lib#ripple-beats
 */

export type Direction = "out" | "in";

/**
 * The pull lets go over these shares of the wave: going out, as the front leaves; coming in, once
 * the front has nearly arrived, as if it took the gathered energy with it.
 */
const LETTING_GO = {
  out: { from: 0, to: 0.22 },
  in: { from: 0.1, to: 0.45 },
} as const;
/** Each beat rises over the wave's first `rise` and has died between `fadeFrom` and `fadeTo`. */
const SWELL = { rise: 0.12, fadeFrom: 0.25, fadeTo: 0.75 } as const;
/** The shimmer rises a little later and lingers longest, gone just as the wave ends. */
const HAZE = { rise: 0.15, fadeFrom: 0.35, fadeTo: 1 } as const;
/** Going out: let go hard, then spreading ever slower, with no stop (a CSS cubic-bezier). */
const OUT_CURVE = { x1: 0.3, y1: 0.75, x2: 0.4, y2: 1 } as const;
/** Coming in: slow from the edges, falling ever faster into the point (a CSS cubic-bezier). */
const IN_CURVE = { x1: 0.3, y1: 0.12, x2: 0.75, y2: 0.7 } as const;
/**
 * Coming in, the pull keeps tightening as the front closes in, by up to this much more, so the
 * view is squeezed towards the button while the front is still crossing empty edges.
 */
const IN_SQUEEZE = 0.6;
/**
 * Coming in, the front falls into the point fast, by this share of the wave (about 160 ms as
 * shipped), so the blow lands with the answer and the sound it calls; the shimmer settles after.
 */
const IN_ARRIVAL_SHARE = 0.12;

/** Where every beat stands; each a share, 0-1. */
export interface Beats {
  /** How hard the picture is drawn in. */
  pull: number;
  /** How far through its journey the front is. */
  front: number;
  /** Whether the front has left yet. */
  launched: boolean;
  /** How strong its swell, softening and colour split are. */
  swell: number;
  /** How strong the shimmer behind it is. */
  haze: number;
}

export interface Moment {
  /** How long since the gathering began, in ms. */
  sinceGather: number;
  /** How long the pull takes to build to most of its strength, in ms. */
  gatherMs: number;
  /** How long since the front left, in ms; undefined while it has not. */
  sinceLaunch: number | undefined;
  /** How long the front and its shimmer take, in ms. */
  waveMs: number;
  direction: Direction;
}

/** Every beat at a moment: each starts and stops easing, and they overlap. */
export function beatsAt({
  sinceGather,
  gatherMs,
  sinceLaunch,
  waveMs,
  direction,
}: Moment): Beats {
  // Slow to start, then harder, closing on full strength without a stop (1 - e^-(t/T)²).
  const building = gatherMs > 0 ? sinceGather / gatherMs : 0;
  const gathered = 1 - Math.exp(-building * building);
  if (sinceLaunch === undefined) {
    return { pull: gathered, front: 0, launched: false, swell: 0, haze: 0 };
  }
  const going = share(sinceLaunch, waveMs);
  const letting = LETTING_GO[direction];
  const front =
    direction === "out"
      ? curve(OUT_CURVE, going)
      : curve(IN_CURVE, share(going, IN_ARRIVAL_SHARE));
  const squeeze = direction === "in" ? 1 + IN_SQUEEZE * front : 1;
  return {
    pull: gathered * squeeze * (1 - smooth(letting.from, letting.to, going)),
    front,
    launched: true,
    swell: rising(SWELL, going),
    haze: rising(HAZE, going),
  };
}

/** How far `part` is through `whole`, held to 0-1; a whole of nothing is already over. */
function share(part: number, whole: number): number {
  return whole > 0 ? Math.min(Math.max(part / whole, 0), 1) : Number(part >= 0);
}

/** A beat that rises from nothing, holds, and dies away again, at `going` through the wave. */
function rising(
  beat: { rise: number; fadeFrom: number; fadeTo: number },
  going: number,
): number {
  return smooth(0, beat.rise, going) * (1 - smooth(beat.fadeFrom, beat.fadeTo, going));
}

/** Smoothstep: 0 at `from`, 1 at `to`, with no corner at either end. */
export function smooth(from: number, to: number, at: number): number {
  return bezier(Math.min(Math.max((at - from) / (to - from), 0), 1), 0, 1);
}

/** A cubic from 0 to 1 through two handles, at `t` (de Casteljau: blends of blends). */
function bezier(t: number, first: number, second: number): number {
  const blend = (from: number, to: number) => from + (to - from) * t;
  const start = blend(0, first);
  const middle = blend(first, second);
  const end = blend(second, 1);
  return blend(blend(start, middle), blend(middle, end));
}

const BISECTIONS = 24;

/** A CSS cubic-bezier at `x`: finds where the curve is that far across, by bisection. */
function curve(
  handles: { x1: number; y1: number; x2: number; y2: number },
  x: number,
): number {
  let low = 0;
  let high = 1;
  for (let step = 0; step < BISECTIONS; step++) {
    const middle = (low + high) / 2;
    if (bezier(middle, handles.x1, handles.x2) < x) low = middle;
    else high = middle;
  }
  return bezier((low + high) / 2, handles.y1, handles.y2);
}
