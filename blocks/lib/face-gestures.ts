/**
 * faceGestures: the small things a face does while it holds an expression. A face does not swell
 * and shrink: it rests, then does something brief and meant (smiles wider and narrows its eyes,
 * glances aside, purses its mouth, yawns), holds it a moment, and rests again. Each emotion has
 * its own few gestures, written as what they add to its pose. A gesture only changes where the
 * face is heading, so it moves there on the face's own springs (lib/face-pose): the eyes first,
 * the mouth after.
 * Docs: https://airflib.com/docs/lib#face-gestures
 */

import type { Emotion } from "./face-emotions";
import { scatteredShare } from "./face-life";
import { bothBrows, bothEyes, FACE_CHANNELS, type FacePose } from "./face-pose";

/** What a gesture adds to a pose, measure by measure. */
export type FaceGesture = Partial<FacePose>;

/** One gesture may start in every stretch of this long, in s, after a wait of up to `WAIT_S`. */
const BEAT_S = 3.1;
const WAIT_S = 1.2;
/** It is held this long at least, and up to this much longer. */
const HOLD_S = 0.6;
const HOLD_MORE_S = 0.9;
/** How often a stretch has a gesture at all: now and then the face simply rests. */
const GESTURE_CHANCE = 0.8;
/** How far apart the counts are that pick which gesture comes, when, and for how long. */
const GESTURE_SEEDS = { which: 3.7, when: 7.1, long: 5.3 };

/** A smile reaching the eyes: they narrow into arches as the mouth widens. */
const SMILING_HARDER: FaceGesture = {
  ...bothEyes({ height: -1.9, bend: 1.4, width: 0.5 }),
  ...bothBrows({ lift: 0.8 }),
  mouthCurve: 2,
  mouthWidth: 0.8,
};
const HEAD_ASIDE: FaceGesture = { tilt: 6 };
const HEAD_OTHER_WAY: FaceGesture = { tilt: -6 };
const GLANCE_LEFT: FaceGesture = { shiftX: -5, mouthX: 2 };
const GLANCE_RIGHT: FaceGesture = { shiftX: 5, mouthX: -2 };
const EYES_NARROW: FaceGesture = {
  ...bothEyes({ lid: 0.4 }),
  ...bothBrows({ lift: -0.9 }),
};
const EYES_WIDEN: FaceGesture = {
  ...bothEyes({ height: 0.7, width: 0.2 }),
  ...bothBrows({ lift: 1.6 }),
};
const LOOK_DOWN: FaceGesture = {
  shiftY: 2.4,
  ...bothEyes({ lid: 0.35 }),
  ...bothBrows({ tilt: -5 }),
};

export const FACE_GESTURES: Record<Emotion, readonly FaceGesture[]> = {
  neutral: [
    { mouthCurve: 1.6, mouthWidth: 0.6 },
    EYES_NARROW,
    HEAD_ASIDE,
    GLANCE_RIGHT,
    // One brow goes up.
    { rightBrowLift: 1.8 },
  ],
  happy: [SMILING_HARDER, { ...HEAD_ASIDE, mouthOpen: 2.5 }, HEAD_OTHER_WAY],
  // A burst of laughter: the mouth drops open further and the head goes back.
  laughing: [{ mouthOpen: 3, shiftY: -1.6 }, HEAD_ASIDE, HEAD_OTHER_WAY],
  joyful: [{ mouthOpen: 3, mouthWidth: 1 }, HEAD_ASIDE, { shiftY: -1.6 }],
  excited: [{ ...EYES_WIDEN, mouthOpen: 3 }, { shiftY: -2 }, HEAD_ASIDE],
  calm: [{ mouthCurve: 1.5 }, { tilt: 3 }, { shiftY: 1 }],
  // The head cocked right over, or one eye shut in a wink.
  playful: [
    { tilt: 10, mouthWave: 0.5 },
    { rightHeight: -2.6, rightBend: 1.6, rightWidth: 0.8 },
    GLANCE_LEFT,
  ],
  // The tongue's tip gives a little to one side, then the other.
  silly: [
    { tongueBend: 0.4, tilt: 12 },
    { leftHeight: -1.2, rightHeight: 1.2, tongueBend: -0.3 },
    HEAD_ASIDE,
  ],
  wink: [
    { mouthOpen: 2, tilt: 3 },
    { leftHeight: -0.7, mouthCurve: 1 },
  ],
  // The hearts swell, as a heart beats.
  love: [bothEyes({ width: 0.8, height: 0.8 }), HEAD_ASIDE, { mouthCurve: 1.5 }],
  adoring: [EYES_WIDEN, HEAD_ASIDE, { mouthWave: 0.5 }],
  // A slow nod, or the smile pulled further over.
  cool: [{ tilt: 5, shiftY: 1.5 }, { mouthCurve: 1.5, mouthX: 1 }, HEAD_OTHER_WAY],
  // The raised brow goes up again.
  smug: [{ mouthCurve: 1.5, mouthX: 1 }, { leftBrowLift: 1.6 }, HEAD_OTHER_WAY],
  // The look swings to the other side and the mouth goes with it; the eyes narrow on a thought.
  thinking: [{ shiftX: -8, mouthX: -9, tilt: -9 }, EYES_NARROW, { mouthWidth: 1.4 }],
  // The head tips the other way, and the wide and narrow eyes change places.
  confused: [
    { tilt: -17 },
    { leftHeight: -1.3, leftLid: 0.45, rightHeight: 1.3, rightLid: -0.45 },
    { mouthSquiggle: -4.4 },
  ],
  worried: [GLANCE_LEFT, GLANCE_RIGHT, { mouthWidth: -2, mouthY: 1 }],
  surprised: [{ ...EYES_WIDEN, mouthOpen: 1.5 }, HEAD_ASIDE],
  shocked: [{ ...EYES_WIDEN, mouthOpen: 2 }, { shiftY: -1.5 }],
  scared: [GLANCE_LEFT, GLANCE_RIGHT, bothEyes({ height: -0.6, width: -0.4 })],
  // The look drops, or the mouth pulls tighter, as before tears.
  sad: [LOOK_DOWN, { mouthCurve: -1.5, mouthWidth: -0.6 }, HEAD_OTHER_WAY],
  // A louder wail: the mouth opens wider and the body sinks; or the head rocks to one side.
  crying: [
    { mouthOpen: 3, mouthWidth: 1, shiftY: 1.5 },
    { tilt: 7, mouthCurve: -1.5 },
    { tilt: -7 },
  ],
  upset: [{ mouthCurve: -1.5 }, { shiftY: 1.6, tilt: 4 }, { mouthWidth: -1 }],
  // The mouth purses, or opens in a huff.
  angry: [
    {
      ...bothEyes({ lid: 0.15 }),
      ...bothBrows({ lift: -0.8, tilt: 5 }),
      mouthWidth: -0.9,
    },
    { mouthOpen: 1.6, mouthWidth: 0.8 },
    { tilt: -4, shiftY: 1 },
  ],
  // The eyes roll up and aside; the mouth shifts over.
  annoyed: [{ shiftX: 6, shiftY: -3 }, { mouthX: 2.5 }, { ...bothEyes({ lid: 0.3 }) }],
  bored: [GLANCE_RIGHT, { mouthSquiggle: 1 }, { shiftY: 1.5 }],
  // A yawn, and the head dropping.
  sleepy: [{ mouthOpen: 6, mouthTop: 5, mouthWidth: 1.6, tilt: 4 }, { shiftY: 2.6 }],
  greeting: [
    { tilt: 14 },
    SMILING_HARDER,
    { rightHeight: -2.6, rightBend: 1.6, rightWidth: 0.8 },
  ],
  // A nod, to say go on.
  listening: [{ shiftY: 2.2 }, { ...bothBrows({ lift: 1 }) }, HEAD_OTHER_WAY],
  // Reading along a line, then the next.
  working: [GLANCE_LEFT, GLANCE_RIGHT, EYES_NARROW],
  success: [{ mouthOpen: 3, shiftY: -1.6 }, HEAD_ASIDE, HEAD_OTHER_WAY],
  error: [GLANCE_LEFT, LOOK_DOWN, { mouthSquiggle: -3.6 }],
};

/** No gestures: a pose of the customer's own only rests, looks about and blinks. */
export const NO_GESTURES: readonly FaceGesture[] = [];

/** The pose a face is heading for at a time: its expression, with the gesture it is making, if any. */
export function actedPose(
  pose: FacePose,
  gestures: readonly FaceGesture[],
  time: number,
): FacePose {
  const gesture = gestureAt(gestures, time);
  if (gesture === undefined) return pose;
  const acted = { ...pose };
  for (const channel of FACE_CHANNELS) acted[channel] += gesture[channel] ?? 0;
  return acted;
}

/** The gesture being made at a time: none while the face rests between them. */
export function gestureAt(
  gestures: readonly FaceGesture[],
  time: number,
): FaceGesture | undefined {
  const count = Math.floor(time / BEAT_S);
  if (scattered(count) > GESTURE_CHANCE) return undefined;
  const since = time - count * BEAT_S - scattered(count * GESTURE_SEEDS.when) * WAIT_S;
  const held = HOLD_S + scattered(count * GESTURE_SEEDS.long) * HOLD_MORE_S;
  if (since < 0 || since > held) return undefined;
  return gestures[Math.floor(scattered(count * GESTURE_SEEDS.which) * gestures.length)];
}

/**
 * Counted from 1: a count of 0 always scatters to 0, so the first stretch would always open at
 * once on the first gesture.
 */
function scattered(count: number): number {
  return scatteredShare(count + 1);
}
