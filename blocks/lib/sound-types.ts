/** Shared sound bus names and play-time shaping options. */

export type SoundName =
  | "tap"
  | "tap-cancel"
  | "scrub"
  | "switch"
  | "segment"
  | "success"
  | "swipe"
  | "shuffle"
  | "place"
  | "found"
  | "drop-press"
  | "drop-release"
  | "wave-out"
  | "wave-in";

/** Shape a clip at play time. */
export interface TapOptions {
  /** Tap weight: 0 = airy, 1 = heavy. @default 0.4 */
  muffle?: number;
  /** Tap-cancel only: 0 = soft undo, 1 = sharp dismiss. @default 0.45 */
  cancel?: number;
  /**
   * Scrub only: fill amount 0 (empty, lower) → 1 (full, higher).
   * Quiet clock/timer tick — exclusive voice, no overlap.
   */
  fill?: number;
  /** Switch only: true = on (slightly higher), false = off (slightly lower). */
  on?: boolean;
  /**
   * Segment only: option index 0…n-1 as 0…1 along the row.
   * Left/first slightly lower, right/last slightly higher.
   */
  index?: number;
  /** Heard length in ms. */
  durationMs?: number;
  /** Linear amplitude multiply. @default 1 */
  gain?: number;
  /** Pitch multiply (tap / swipe / shuffle / place). @default 1 */
  playbackRate?: number;
  /** Where it sounds, left −1 to right 1: a run of them can travel with what moves. @default 0 */
  pan?: number;
}
