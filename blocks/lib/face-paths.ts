/**
 * facePaths: turns a pose (lib/face-pose) into what an SVG draws, in a 100 × 100 box. Each part of
 * the face is drawn by its own function, so each can be redrawn in your own style without touching
 * the others or the motion: the eyes (lib/face-eye), the brows (lib/face-brow), the mouth
 * (lib/face-mouth), the tongue inside it or stuck out of it (lib/face-tongue), tears
 * (lib/face-tear) and the light in the eyes (lib/face-sparkle). This puts them together, with where
 * the body under it stands (lib/face-body) and where the face on it looks.
 * Docs: https://airflib.com/docs/lib#face-paths
 */

import { bodyPlace } from "./face-body";
import { browPath } from "./face-brow";
import { eyePath, type EyeSide } from "./face-eye";
import { fixed } from "./face-geometry";
import { mouthPath } from "./face-mouth";
import type { FacePose } from "./face-pose";
import { type FaceSpot, sparkleSpots } from "./face-sparkle";
import { tearPath } from "./face-tear";
import { type LickShape, lickPath, type TongueShape, tongueShape } from "./face-tongue";

/**
 * How each part of a face is drawn: a function from the pose to that part's shape. Replace one to
 * draw that part your way (star eyes, a thicker brow, a square mouth); the pose it is handed is
 * the face at this very moment, so your shape moves, blinks and talks as ours does.
 */
export interface FaceParts {
  /** An eye: a closed SVG path, filled. */
  eye: (pose: FacePose, side: EyeSide) => string;
  /** A brow: a closed SVG path, filled. */
  brow: (pose: FacePose, side: EyeSide) => string;
  /** The mouth: a closed SVG path, filled and stroked; the tongue is cut to it. */
  mouth: (pose: FacePose) => string;
  /** The tongue: an ellipse inside the mouth. */
  tongue: (pose: FacePose) => TongueShape;
  /** The tongue stuck out: its whole outline, filled, and its sides and tip, stroked. */
  lick: (pose: FacePose) => LickShape;
  /** A tear: a closed SVG path, filled. */
  tear: (pose: FacePose, side: EyeSide) => string;
}

/** What the SVG draws for one pose. */
export interface FaceDrawing {
  /** The body's `transform`, for the face it carries: where it has hopped to and how it leans. */
  bodyAt: string;
  /** The `transform` of the face on the body: where it looks. */
  face: string;
  leftEye: string;
  rightEye: string;
  leftBrow: string;
  rightBrow: string;
  mouth: string;
  /** The tongue, to cut to the mouth; the caller may let it lag (lib/face-tongue). */
  tongue: TongueShape;
  /** The tongue stuck out; a tear under each eye; the spots of light in the eyes, two an eye. */
  lick: LickShape;
  leftTear: string;
  rightTear: string;
  sparkles: FaceSpot[];
}

/** The face as we draw it. */
export const FACE_PARTS: FaceParts = {
  eye: eyePath,
  brow: browPath,
  mouth: mouthPath,
  tongue: tongueShape,
  lick: lickPath,
  tear: tearPath,
};

/** What to draw for a pose, each part by the function given for it. */
export function facePaths(pose: FacePose, parts: FaceParts = FACE_PARTS): FaceDrawing {
  return {
    bodyAt: bodyPlace(pose),
    face: `translate(${fixed(pose.shiftX)} ${fixed(pose.shiftY)})`,
    leftEye: parts.eye(pose, "left"),
    rightEye: parts.eye(pose, "right"),
    leftBrow: parts.brow(pose, "left"),
    rightBrow: parts.brow(pose, "right"),
    mouth: parts.mouth(pose),
    tongue: parts.tongue(pose),
    lick: parts.lick(pose),
    leftTear: parts.tear(pose, "left"),
    rightTear: parts.tear(pose, "right"),
    sparkles: [...sparkleSpots(pose, "left"), ...sparkleSpots(pose, "right")],
  };
}
