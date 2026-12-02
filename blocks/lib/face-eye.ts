/**
 * faceEye: one eye of a face, as an outline to fill. It is one soft shape: round when open;
 * pressed flat it is a shut eye, a line that keeps its thickness nearly to its ends and bends up
 * in a smile or down in sleep, as even as a pen stroke; an upper lid cuts it flat from above. It
 * is never swapped for another shape, and the number of its points never changes, so an eye shuts
 * and opens as one thing. It is not quite regular either: each eye is a little lopsided in its own
 * way, as a hand draws it.
 * Docs: https://airflib.com/docs/lib#face-eye
 */

import { FACE_LINE, FACE_MIDDLE, pathPoint, turned } from "./face-geometry";
import type { FacePose } from "./face-pose";

/** Which eye: the left is on the left of the picture. */
export type EyeSide = "left" | "right";

/** Points around an eye. */
const EYE_POINTS = 28;
/**
 * What keeps an eye from being a perfect circle: its outline swells and dips a little around it,
 * a few times a lap, by a share of its size for each, and each eye starts the swell at its own
 * place (in radians), so the two are not mirror images.
 */
const EYE_SWELLS = [
  { timesALap: 2, share: 0.05 },
  { timesALap: 3, share: 0.028 },
] as const;
const EYE_SWELL_START = { left: 0.9, right: 2.6 };
/** How a flat eye's outline rises from its ends: below 1 it stays thick for longer. */
const STROKE_FULLNESS = 0.12;
/** A shut eye's line is this much thicker than the mouth's: it is the eye, and must read as one. */
const SHUT_EYE_WEIGHT = 0.9;
/** A shut eye's line peaks a little off its middle, by this share of its half-width. */
const EYE_LEAN = 0.04;
/** A heart eye is this much bigger than the round one it grows from. */
const HEART_SIZE = 1.35;
/**
 * The classic heart curve, x = 16 sin³t and y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t: its width,
 * the power of its sine, each cosine (how many times a lap it turns, and its weight), and the span
 * it is scaled down by to a size of 1.
 */
const HEART = {
  wide: 16,
  power: 3,
  waves: [
    { timesALap: 1, weight: 13 },
    { timesALap: 2, weight: -5 },
    { timesALap: 3, weight: -2 },
    { timesALap: 4, weight: -1 },
  ],
  span: 16,
} as const;
/** A lid fully down. */
const LID_SHUT = 2;

/** One eye's outline for a pose. */
export function eyePath(pose: FacePose, side: EyeSide): string {
  const eye = measuresOf(pose, side);
  const at = { x: FACE_MIDDLE + eye.out * pose.eyeGap, y: FACE_MIDDLE + pose.eyeY };
  // Mirrored: a positive tilt drops the inner end of either eye.
  const turn = turned(-eye.out * eye.tilt);
  const halfWidth = Math.max(eye.width, FACE_LINE / 2);
  // An eye pressed flat is still as thick as a line at its middle.
  const halfHeight = Math.max(eye.height, (FACE_LINE * SHUT_EYE_WEIGHT) / 2);
  // The upper lid: whatever of the eye lies above its edge is pressed flat onto that edge.
  const lidEdge = -halfHeight * (1 - Math.min(Math.max(eye.lid, 0), LID_SHUT));
  const fullness =
    STROKE_FULLNESS + (1 - STROKE_FULLNESS) * Math.min(halfHeight / halfWidth, 1);
  const around: string[] = [];
  for (let index = 0; index < EYE_POINTS; index += 1) {
    const angle = (index / EYE_POINTS) * Math.PI * 2;
    let swell = 1;
    for (const { timesALap, share } of EYE_SWELLS) {
      swell += share * Math.sin(angle * timesALap + eye.start);
    }
    const x = Math.cos(angle) * halfWidth * swell;
    // A round eye is a circle; a flat one keeps its thickness nearly to its ends, like a stroke.
    const rise = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** fullness;
    const y = Math.max(rise * halfHeight * swell, lidEdge);
    // The eye lies along a line that the bend arches, peaking a little to one side. Its thickness
    // is measured square to that line, not straight up, so a shut eye is an even stroke from end
    // to end and never a crescent.
    const along = x / halfWidth - eye.out * EYE_LEAN;
    const slope = (2 * eye.bend * along) / halfWidth;
    const square = Math.hypot(1, slope);
    // A heart is the same ring of points on another outline: the eye melts into it.
    const heart = heartPoint(angle, halfWidth * HEART_SIZE);
    const melt = Math.min(Math.max(eye.heart, 0), 1);
    const round = { x: x - (y * slope) / square, y: y / square };
    around.push(
      pathPoint(
        at,
        turn(
          round.x + (heart.x - round.x) * melt,
          round.y + (heart.y - round.y) * melt - eye.bend * (1 - along * along),
        ),
      ),
    );
  }
  return `M${around.join("L")}Z`;
}

/** Where an eye is, and how big across, for what sits on it or falls from it (light, tears). */
export function eyePlace(
  pose: FacePose,
  side: EyeSide,
): { x: number; y: number; size: number } {
  const eye = measuresOf(pose, side);
  return {
    x: FACE_MIDDLE + eye.out * pose.eyeGap,
    y: FACE_MIDDLE + pose.eyeY - eye.bend,
    size: Math.max(Math.min(eye.width, eye.height), 0),
  };
}

/**
 * A point of a heart, for the same angle as a point of the round eye (so the two outlines match
 * point for point): the classic curve, with its dip at the top and its tip at the bottom.
 */
function heartPoint(angle: number, size: number): { x: number; y: number } {
  const t = angle + Math.PI / 2;
  const height = HEART.waves.reduce(
    (sum, { timesALap, weight }) => sum + weight * Math.cos(timesALap * t),
    0,
  );
  return {
    x: (HEART.wide * Math.sin(t) ** HEART.power * size) / HEART.span,
    y: (-height * size) / HEART.span,
  };
}

/** One eye's measures out of a pose, and which way is outwards for it. */
function measuresOf(pose: FacePose, side: EyeSide) {
  return side === "left"
    ? {
        out: -1,
        width: pose.leftWidth,
        height: pose.leftHeight,
        bend: pose.leftBend,
        tilt: pose.leftTilt,
        lid: pose.leftLid,
        heart: pose.leftHeart,
        start: EYE_SWELL_START.left,
      }
    : {
        out: 1,
        width: pose.rightWidth,
        height: pose.rightHeight,
        bend: pose.rightBend,
        tilt: pose.rightTilt,
        lid: pose.rightLid,
        heart: pose.rightHeart,
        start: EYE_SWELL_START.right,
      };
}
