/**
 * faceSparkle: the light in a face's eyes when it adores something: two bright spots in each eye,
 * a large one up and to one side and a small one down and to the other. They are always there and
 * have no size until the pose asks for them, so they swell out of the eye and sink back into it.
 * Docs: https://airflib.com/docs/lib#face-sparkle
 */

import { type EyeSide, eyePlace } from "./face-eye";
import type { FacePose } from "./face-pose";

/** A spot of light: where it is and how big. */
export interface FaceSpot {
  x: number;
  y: number;
  radius: number;
}

/** Where each spot sits from the middle of its eye, and how big it is, as shares of the eye. */
const LARGE = { x: -0.28, y: -0.32, radius: 0.36 };
const SMALL = { x: 0.34, y: 0.3, radius: 0.17 };

/** The two spots of light in one eye, the large one first. */
export function sparkleSpots(pose: FacePose, side: EyeSide): [FaceSpot, FaceSpot] {
  const eye = eyePlace(pose, side);
  const lit = Math.min(Math.max(pose.sparkle, 0), 1);
  const spot = (at: typeof LARGE): FaceSpot => ({
    x: eye.x + at.x * eye.size,
    y: eye.y + at.y * eye.size,
    radius: at.radius * eye.size * lit,
  });
  return [spot(LARGE), spot(SMALL)];
}
