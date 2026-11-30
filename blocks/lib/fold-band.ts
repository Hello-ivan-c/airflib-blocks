/**
 * foldBand: hysteresis for expanded ↔ folded around a scrub progress.
 * Enter and exit thresholds differ so jitter at the midpoint does not thrash state.
 * Docs: https://airflib.com/docs/lib#fold-band
 */

export type FoldBandState = "expanded" | "folded";

const DEFAULT_ENTER = 0.55;
const DEFAULT_EXIT = 0.45;

/** Next band given current state and progress in 0…1. */
export function foldBand(
  current: FoldBandState,
  progress: number,
  enter = DEFAULT_ENTER,
  exit = DEFAULT_EXIT,
): FoldBandState {
  if (current === "folded") return progress <= exit ? "expanded" : "folded";
  return progress >= enter ? "folded" : "expanded";
}
