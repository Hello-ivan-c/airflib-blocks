/**
 * mosaicStages: the timing of one picture's life as a mosaic (lib/mosaic-run keeps it, frame by
 * frame). It remembers when the dots appeared, when the first colours came and the newest, how far
 * the detail has followed the progress and when the picture began to form; told the time and what
 * has arrived, it says how far each stage has come. No page and no drawing: only the clock.
 * Docs: https://airflib.com/docs/lib#mosaic-stages
 */
import type { MosaicScene } from "./mosaic-gl";
import { MELT_DONE_S } from "./mosaic-shader";

/** How long a picture's colours take to come in over the ink, and a new one to blend over the last, in s. */
const IMAGED_S = 1;
const SWAP_S = 0.5;
/**
 * The picture is never sharper than this long since its first colours came, in s, to its finest:
 * an image that arrives all at once, with nothing before it, still develops instead of popping in.
 */
const DEVELOP_S = 2.2;
/** How long the detail takes to catch up with the progress, in s: it follows it, never jumps. */
const FOLLOW_S = 0.45;
/** With no progress given, the detail goes this far on its own while the image loads, and this slowly, in s. */
const UNTOLD_MOST = 0.85;
const UNTOLD_S = 2.5;
/** The detail is all the way when this close to it. */
const NEAR_ENOUGH = 0.02;
/** Smoothstep's 3t² − 2t³: no speed at either end. */
const SMOOTH_RISE = 3;
/** "Long ago" on the clock, in s: with reduced motion what would play out has already. */
const LONG_AGO_S = 1e6;

/** One frame's moment: the clock, and what the block has been given by now. */
export interface MosaicMoment {
  /** Now, and how long since the frame before, in s. */
  time: number;
  passed: number;
  /** Reduced motion: nothing plays out, every stage is there at once. */
  calm: boolean;
  /** The progress the block was told, 0–1, if it was told any. */
  told: number | undefined;
  /** Whether the image itself is in. */
  whole: boolean;
  /** Whether a picture's colours were handed over in this frame. */
  fresh: boolean;
}

/** How far each stage has come, as lib/mosaic-gl's scene takes it, and the state that says so in CSS. */
export interface MosaicStage extends Pick<
  MosaicScene,
  "progress" | "appear" | "melt" | "swap" | "imaged"
> {
  /** `loading` until the picture begins to form, `showing` while it forms, `rest` once it has. */
  state: "loading" | "showing" | "rest";
}

export interface MosaicStages {
  /** Moves every stage on to this moment. */
  advance: (moment: MosaicMoment) => MosaicStage;
  /** Whether the picture has begun to form, and whether it has formed, so nothing is left to draw. */
  forming: () => boolean;
  formed: (time: number, calm: boolean) => boolean;
  /** The picture is shown without developing: from here it has formed. */
  skip: () => void;
  /** Forgets it all: the next moment is a picture's first. */
  startOver: () => void;
}

export function createMosaicStages(): MosaicStages {
  let appearFrom: number | undefined;
  let imagedFrom: number | undefined;
  let swapFrom: number | undefined;
  let meltFrom: number | undefined;
  let progress = 0;

  const formed = (time: number, calm: boolean) =>
    meltFrom !== undefined && (calm || time - meltFrom > MELT_DONE_S);

  return {
    forming: () => meltFrom !== undefined,
    formed,
    skip() {
      meltFrom = -LONG_AGO_S;
    },
    startOver() {
      appearFrom = undefined;
      imagedFrom = undefined;
      swapFrom = undefined;
      meltFrom = undefined;
      progress = 0;
    },
    advance({ time, passed, calm, told, whole, fresh }) {
      // A new picture's colours blend over the last; the first come in over the ink.
      if (fresh) {
        imagedFrom ??= time;
        swapFrom = time;
      }
      // The dots appear from the first frame they can be seen in; with reduced motion, at once.
      appearFrom ??= calm ? -LONG_AGO_S : time;
      progress = follow(progress, target(told, whole, time - appearFrom), passed, calm);
      // No detail before any colour is known, and none faster than a picture develops.
      const known =
        imagedFrom === undefined ? 0 : calm ? 1 : eased((time - imagedFrom) / DEVELOP_S);
      const detail = Math.min(progress, known);
      const swap = swapFrom === undefined || calm ? 1 : eased((time - swapFrom) / SWAP_S);
      // The picture forms once the last of it is here, at its finest detail.
      const last = whole && (told === undefined || told >= 1);
      if (last && swap >= 1 && detail >= 1 - NEAR_ENOUGH) meltFrom ??= time;

      return {
        state:
          meltFrom === undefined ? "loading" : formed(time, calm) ? "rest" : "showing",
        progress: detail,
        appear: time - appearFrom,
        melt: since(meltFrom, time, calm),
        swap,
        // Linear: the shader eases it for each dot as the colours travel across.
        imaged: Math.min(1, Math.max(0, since(imagedFrom, time, calm)) / IMAGED_S),
      };
    },
  };
}

/** Moves `from` toward `to` over the time passed, slowing as it nears: never a jump. At once with reduced motion. */
export function follow(from: number, to: number, passed: number, calm: boolean): number {
  if (calm) return to;
  return from + (to - from) * (1 - Math.exp(-passed / FOLLOW_S));
}

/** How far the picture has come, 0–1: the progress told, or, untold, a slow guess; all of it once the image is in. */
function target(told: number | undefined, whole: boolean, sinceAppeared: number): number {
  if (told !== undefined) return Math.min(1, Math.max(0, told));
  if (whole) return 1;
  return UNTOLD_MOST * (1 - Math.exp(-sinceAppeared / UNTOLD_S));
}

/** How long ago a stage began, in s; below 0 if it has not; with reduced motion, long ago. */
function since(from: number | undefined, time: number, calm: boolean): number {
  if (from === undefined) return -1;
  return calm ? LONG_AGO_S : time - from;
}

/** 0–1, clamped, on a smooth curve in and out. */
function eased(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (SMOOTH_RISE - 2 * t);
}
