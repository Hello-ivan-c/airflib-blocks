/**
 * rippleChange: how a display carries one view into the next with a charge's wave (Ripple swap
 * decides when; this decides how). The charge gathered over the leaving view, its release as the
 * wave (lib/ripple-discharge), and the plainer changes where the wave cannot run (no WebGL, a
 * picture refused) or should not (reduced motion). Whichever way a change is made, it calls
 * `onImpact` once and `onEnd` once.
 * Docs: https://airflib.com/docs/lib#ripple-change
 */
import type { Direction } from "./ripple-beats";
import { type Charge, gather } from "./ripple-discharge";

/**
 * The display's root carries this while the wave is drawn: its stylesheet keeps the leaving view
 * in front until the canvas covers both. In the plainer changes the new view fades in over it.
 */
const WAVING = "data-waving";
/** A plain change gathers this fast: the pull is near full (94%) as the front leaves at `charge`. */
const GATHER_SHARE = 0.6;
/** Where the wave cannot run (no WebGL), the new view comes in through a blur, in this many ms. */
const PLAIN_MS = 320;
/** With reduced motion the views cross-fade where they stand, in this many ms. */
const FADE_MS = 220;

/** A point in the display's own px. */
export interface Point {
  x: number;
  y: number;
}

/** The display's settings as the wave reads them (Ripple swap's props, at the moment of change). */
export interface WaveSettings {
  /** How long a plain change gathers before the front goes, in ms. */
  charge: number;
  direction: Direction;
  /** How long the front and its shimmer take, in ms. */
  duration: number;
  /** How far it bends the views: 1 the fullest, 0 a plain wash. */
  strength: number;
  /** How soft the views are where the front passes, in px. */
  blur: number;
  /** Reduced motion: cross-fade, no wave. */
  still: boolean;
  /** Called once per change, the moment the wave meets its origin. */
  onImpact: (() => void) | undefined;
  /** The wave canvas's class, for the display's stylesheet. */
  waveClass: string;
}

interface WaveParts {
  root: HTMLElement;
  arriving: HTMLElement;
  leaving: HTMLElement;
  /** A charge already gathered from the leaving view (`pending`), to let go now. */
  charge: Charge | null;
}

/** Starts drawing `shown` in towards `point`, a canvas over `root`. */
export function gatherAt(
  root: HTMLElement,
  shown: HTMLElement,
  point: Point,
  gatherMs: number,
  { strength, blur, waveClass }: WaveSettings,
  onFail: () => void,
): Charge {
  return gather({
    host: root,
    old: shown,
    point,
    gatherMs,
    strength,
    blur,
    className: waveClass,
    onFail,
  });
}

/**
 * Carries the leaving view into the arriving one and calls `onEnd` once it is over; returns a
 * stop, which settles everything at once (a newer wave, or the display going away).
 */
export function runWave(
  { root, arriving, leaving, charge }: WaveParts,
  from: Point,
  settings: WaveSettings,
  onEnd: () => void,
): () => void {
  const { charge: chargeMs, direction, duration, blur, still } = settings;
  let struck = false;
  const strike = () => {
    if (struck) return;
    struck = true;
    settings.onImpact?.();
  };
  // A browser that cannot animate elements simply shows the new view.
  if (!("animate" in arriving)) {
    charge?.stop();
    strike();
    onEnd();
    return () => undefined;
  }
  if (still) {
    charge?.stop();
    strike();
    return fadeIn(arriving, [{ opacity: 0 }, { opacity: 1 }], FADE_MS, onEnd);
  }
  let stopPlain: () => void = () => undefined;
  const settle = () => {
    root.removeAttribute(WAVING);
  };
  const plain = () => {
    settle();
    strike();
    stopPlain = fadeIn(
      arriving,
      [
        { opacity: 0, filter: `blur(${String(blur)}px)` },
        { opacity: 1, filter: "blur(0px)" },
      ],
      PLAIN_MS,
      onEnd,
    );
  };
  // Until the canvas is up, the old view stays in front, as it was: the press shows nothing yet.
  root.setAttribute(WAVING, "");
  const running =
    charge ?? gatherAt(root, leaving, from, chargeMs * GATHER_SHARE, settings, plain);
  running.release({
    next: arriving,
    direction,
    // A charge gathered while pending goes at once; a plain change gathers for `charge` first.
    atMs: charge ? 0 : chargeMs,
    waveMs: duration,
    onImpact: strike,
    onEnd: () => {
      settle();
      onEnd();
    },
    onFail: plain,
  });
  return () => {
    running.stop();
    stopPlain();
    settle();
  };
}

/** Fades the arriving view in over the leaving one; returns a stop. */
function fadeIn(
  arriving: HTMLElement,
  keyframes: Keyframe[],
  durationMs: number,
  onEnd: () => void,
): () => void {
  const animation = arriving.animate(keyframes, durationMs);
  let stopped = false;
  animation.finished.then(
    () => {
      if (!stopped) onEnd();
    },
    // Cancelled by a stop: nothing more to do.
    () => undefined,
  );
  return () => {
    stopped = true;
    animation.cancel();
  };
}
