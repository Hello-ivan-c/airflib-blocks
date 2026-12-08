/**
 * storyWind: how a card's story segments move when its stories turn. The segments are one bar
 * with one head: at 1.4 the first segment is full and the second two fifths full. A turn winds
 * that head from where it was to the start of the photo now shown, through every segment between,
 * as one motion with one curve; it never moves each segment on its own. When the round is over
 * the head runs out to the end and the whole bar fades, to start again from empty: it is never
 * wound all the way back.
 * Docs: https://airflib.com/docs/lib#story-wind
 */

export interface StoryWind {
  /** Where the head was, in segments: the photo that showed, plus how full its segment was. */
  from: number;
  /** Where it goes: the photo now shown, or the bar's end when the round is over. */
  to: number;
  /** The round is over: the bar fades once the head is at its end. */
  restart: boolean;
}

/** How many steps the curve is drawn in: enough that the eye sees a curve, not its corners. */
const STEPS = 16;
/** Starting over, the head has this share of the time to reach the end; the bar fades in the rest. */
const RUN_SHARE = 0.55;
/** An ease-out cubic: fast off the mark, soft at the end, as the photo's own change is. */
const EASE_POWER = 3;
/** Decimals a fill's scale is written with. */
const SCALE_DIGITS = 4;

/** The turn from `shown` (its segment `full`, 0–1) to `next`, in a round of `count` photos. */
export function storyWind(
  shown: number,
  full: number,
  next: number,
  count: number,
): StoryWind {
  const from = shown + Math.min(1, Math.max(0, full));
  // On past the last photo: the round is over.
  const restart = shown === count - 1 && next === 0 && count > 1;
  return { from, to: restart ? count : next, restart };
}

/**
 * The keyframes of one segment's fill for a wind, or null if that segment does not change. The
 * easing is already in them: play them linearly.
 */
export function windKeyframes(wind: StoryWind, segment: number): Keyframe[] | null {
  const frames: Keyframe[] = [];
  let moves = wind.restart;
  for (let step = 0; step <= STEPS; step += 1) {
    const time = step / STEPS;
    const run = wind.restart ? Math.min(1, time / RUN_SHARE) : time;
    const head = wind.from + (wind.to - wind.from) * (1 - (1 - run) ** EASE_POWER);
    const full = Math.min(1, Math.max(0, head - segment));
    const first = frames[0]?.transform;
    const transform = `scaleX(${full.toFixed(SCALE_DIGITS)})`;
    if (first !== undefined && first !== transform) moves = true;
    frames.push({
      offset: time,
      transform,
      ...(wind.restart
        ? { opacity: time <= RUN_SHARE ? 1 : 1 - (time - RUN_SHARE) / (1 - RUN_SHARE) }
        : {}),
    });
  }
  return moves ? frames : null;
}
