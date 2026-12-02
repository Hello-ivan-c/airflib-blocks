/**
 * facePose: a face as numbers. Every expression is the same few shapes (a body, eyes, brows, a
 * mouth) with different measures, so any face turns into any other by moving each number to its
 * new value: there is no pair of faces that cannot be blended. A pose also says how the face lives
 * while it rests (how deep it breathes, whether it blinks). All lengths are in units of a face
 * drawn in a 100 × 100 box; angles are in degrees.
 * Docs: https://airflib.com/docs/lib#face-pose
 */

import { type Motion, spring, type Spring } from "./spring";

/**
 * The base every pose is written from: two dots and a short line. Every pose, `neutral` included,
 * spreads it and says only how it differs.
 */
export const BASE_FACE = {
  // ── The body the face sits on: a drop of clear glass with fog inside. Its size is its mood as
  //    much as the face is. ──
  /** Half its width and half its height. */
  bodyWide: 40,
  bodyTall: 36,
  /** How far it slumps: wider below its middle, narrower above. A little always: it is a soft
   *  drop standing on something, not a head. */
  bodySag: 0.45,
  /** Its colour, each part 0–255: a mood has a colour, and it turns with the face. */
  bodyRed: 255,
  bodyGreen: 212,
  bodyBlue: 46,
  /**
   * The fog inside it has the mood too: how fast it churns (1 is its own pace), how much of the
   * body it fills, 0–1, and how far below the middle it sits, as a share of the body's height.
   */
  fogStir: 1,
  fogSpread: 0.84,
  fogDrop: 0,
  /**
   * And how it moves: which way it streams (up is negative, 1 a brisk drift), how rough its
   * folds are (1 its own, below it smooth and slow-limbed, above it torn), and how hard it beats,
   * as a share of the body it swells by on each beat.
   */
  fogFlowX: 0,
  fogFlowY: 0,
  fogRough: 1,
  fogPulse: 0,
  /** Where it is: moved by its hops and shakes (lib/face-life). */
  bodyX: 0,
  bodyY: 0,
  /** Its lean, clockwise, about the place it stands on; the face leans with it. */
  tilt: 0,

  // ── The face on it ──
  /** Where it looks: the features slide this far from the middle of the body. */
  shiftX: 0,
  shiftY: 3,

  // ── Eyes: one soft shape each. Round, it is an open eye; pressed flat it is a shut one, a
  //    line that bends up in a smile or down in peace. It is never swapped for another shape. ──
  /** From the middle of the face out to each eye, and the eyes' height (up is negative). */
  eyeGap: 14,
  eyeY: -5,
  /** Half the eye's width, and half its height: no height is an eye shut into a line. */
  leftWidth: 3.1,
  rightWidth: 3.1,
  leftHeight: 3.1,
  rightHeight: 3.1,
  /** How far a shut eye's middle rises: up is a smiling eye, down an eye shut in peace. */
  leftBend: 0,
  rightBend: 0,
  /** The eye's slope: positive drops its inner end, as a frown does. */
  leftTilt: 0,
  rightTilt: 0,
  /** How far the upper lid has come down: 0 leaves the eye whole, 1 cuts it flat across its middle. */
  leftLid: 0,
  rightLid: 0,
  /** How far the eye has turned into a heart, 0–1. */
  leftHeart: 0,
  rightHeart: 0,
  /** How much light the eyes catch, 0–1: two bright spots in each, for a face that adores. */
  sparkle: 0,
  /** How big its tears are, 0–1, and how far down the face the one now falling has got, 0–1. */
  tears: 0,
  tearFall: 0,

  // ── Brows: a line over each eye. Always there; they only move. ──
  /** Half a brow's length. */
  browWide: 3.9,
  /** How far above the middle of its eye each brow sits. */
  leftBrowLift: 6.8,
  rightBrowLift: 6.8,
  /** Its slope: positive drops its inner end, as a frown does; negative lifts it, as worry does. */
  leftBrowTilt: 0,
  rightBrowTilt: 0,
  /** How far its middle arches up. */
  leftBrowBend: 1.3,
  rightBrowBend: 1.3,

  // ── Mouth: two lips that meet at the corners. Closed, they are one line. ──
  mouthX: 0,
  mouthY: 6,
  /** Half its width. */
  mouthWidth: 4.5,
  /** How far the corners rise over the middle: a smile; below zero, a frown. */
  mouthCurve: 0,
  /** How far the lower lip drops, and the upper one rises. */
  mouthOpen: 0,
  mouthTop: 0,
  /** How an open mouth is cut: 1 is a triangle, 2 round, and higher ever more of a box. */
  mouthShape: 2,
  /** A "w": the middle and the corners up, between them down. */
  mouthWave: 0,
  /** A "~": one half up, the other down. */
  mouthSquiggle: 0,
  mouthTilt: 0,
  /** How far the tongue is raised off the floor of the mouth. */
  tongueLift: 0,
  /** How far the tongue is stuck out, 0–1, and where along the mouth: −1 its left corner, 1 its right. */
  tongueOut: 0,
  tongueSide: 0,
  /** How far a stuck-out tongue is bent aside along its length: −1 its tip swung left, 1 right. */
  tongueBend: 0,

  // ── Life: what it does while it rests (lib/face-life) ──
  /** How far it rises and falls with each breath. */
  breath: 0.5,
  /** How high it hops. */
  bounce: 0,
  /** How hard it laughs, or sobs, 0–1: the mouth and the body bob in bursts, "ha-ha-ha" or the
   *  heave of crying; which it is, the face says. */
  laugh: 0,
  /** How far it shakes. */
  tremble: 0,
  /** How far the mouth's line quivers. */
  quiver: 0,
  /** How far its look drifts about. */
  wander: 1.4,
  /** How far the head sways from side to side, in degrees. */
  nod: 2,
  /** Whether it blinks: 1 does, 0 never (its eyes are shut already). */
  blink: 1,
};

/** One measure of a face. */
type FaceChannel = keyof typeof BASE_FACE;

/** A whole face: a value for every measure. */
export type FacePose = Record<FaceChannel, number>;

/**
 * How each part of a face moves into a new pose. They do not arrive together: the eyes are there
 * first, the mouth follows and wobbles as it lands, and the head and the face's manner settle last.
 * That stagger is what makes a change read as a reaction and not as a slide.
 */
const EYES_FEEL: Spring = { stiffness: 320, damping: 24 };
const MOUTH_FEEL: Spring = { stiffness: 170, damping: 17 };
const HEAD_FEEL: Spring = { stiffness: 90, damping: 12 };

/**
 * Every measure, in a fixed order, with the spring it moves on. Each eye's and brow's own measures
 * keep the eyes' time; the tongue keeps the mouth's, so a tongue put out or drawn in moves with
 * it. Where the eyes sit, their light and tears, and the brows' length move with the head.
 */
const CHANNEL_FEELS: readonly (readonly [FaceChannel, Spring])[] = [
  ["bodyWide", HEAD_FEEL],
  ["bodyTall", HEAD_FEEL],
  ["bodySag", HEAD_FEEL],
  ["bodyRed", HEAD_FEEL],
  ["bodyGreen", HEAD_FEEL],
  ["bodyBlue", HEAD_FEEL],
  ["fogStir", HEAD_FEEL],
  ["fogSpread", HEAD_FEEL],
  ["fogDrop", HEAD_FEEL],
  ["fogFlowX", HEAD_FEEL],
  ["fogFlowY", HEAD_FEEL],
  ["fogRough", HEAD_FEEL],
  ["fogPulse", HEAD_FEEL],
  ["bodyX", HEAD_FEEL],
  ["bodyY", HEAD_FEEL],
  ["tilt", HEAD_FEEL],
  ["shiftX", HEAD_FEEL],
  ["shiftY", HEAD_FEEL],
  ["eyeGap", HEAD_FEEL],
  ["eyeY", HEAD_FEEL],
  ["leftWidth", EYES_FEEL],
  ["rightWidth", EYES_FEEL],
  ["leftBend", EYES_FEEL],
  ["rightBend", EYES_FEEL],
  ["leftTilt", EYES_FEEL],
  ["rightTilt", EYES_FEEL],
  ["leftHeight", EYES_FEEL],
  ["rightHeight", EYES_FEEL],
  ["leftLid", EYES_FEEL],
  ["rightLid", EYES_FEEL],
  ["leftHeart", EYES_FEEL],
  ["rightHeart", EYES_FEEL],
  ["sparkle", HEAD_FEEL],
  ["tears", HEAD_FEEL],
  ["tearFall", HEAD_FEEL],
  ["browWide", HEAD_FEEL],
  ["leftBrowLift", EYES_FEEL],
  ["rightBrowLift", EYES_FEEL],
  ["leftBrowTilt", EYES_FEEL],
  ["rightBrowTilt", EYES_FEEL],
  ["leftBrowBend", EYES_FEEL],
  ["rightBrowBend", EYES_FEEL],
  ["mouthX", MOUTH_FEEL],
  ["mouthY", MOUTH_FEEL],
  ["mouthWidth", MOUTH_FEEL],
  ["mouthCurve", MOUTH_FEEL],
  ["mouthOpen", MOUTH_FEEL],
  ["mouthTop", MOUTH_FEEL],
  ["mouthShape", MOUTH_FEEL],
  ["mouthWave", MOUTH_FEEL],
  ["mouthSquiggle", MOUTH_FEEL],
  ["mouthTilt", MOUTH_FEEL],
  ["tongueLift", MOUTH_FEEL],
  ["tongueOut", MOUTH_FEEL],
  ["tongueSide", MOUTH_FEEL],
  ["tongueBend", MOUTH_FEEL],
  ["breath", HEAD_FEEL],
  ["bounce", HEAD_FEEL],
  ["laugh", HEAD_FEEL],
  ["tremble", HEAD_FEEL],
  ["quiver", HEAD_FEEL],
  ["wander", HEAD_FEEL],
  ["nod", HEAD_FEEL],
  ["blink", HEAD_FEEL],
];

/** Every measure, in a fixed order. */
export const FACE_CHANNELS: readonly FaceChannel[] = CHANNEL_FEELS.map(
  ([channel]) => channel,
);

/** The same measures for both eyes, for a pose whose eyes match. */
export function bothEyes(eye: {
  width?: number;
  height?: number;
  bend?: number;
  tilt?: number;
  lid?: number;
  heart?: number;
}): Partial<FacePose> {
  return {
    ...(eye.width === undefined ? {} : { leftWidth: eye.width, rightWidth: eye.width }),
    ...(eye.bend === undefined ? {} : { leftBend: eye.bend, rightBend: eye.bend }),
    ...(eye.tilt === undefined ? {} : { leftTilt: eye.tilt, rightTilt: eye.tilt }),
    ...(eye.height === undefined
      ? {}
      : { leftHeight: eye.height, rightHeight: eye.height }),
    ...(eye.lid === undefined ? {} : { leftLid: eye.lid, rightLid: eye.lid }),
    ...(eye.heart === undefined ? {} : { leftHeart: eye.heart, rightHeart: eye.heart }),
  };
}

/** The same measures for both brows. */
export function bothBrows(brow: {
  lift?: number;
  tilt?: number;
  bend?: number;
}): Partial<FacePose> {
  return {
    ...(brow.lift === undefined
      ? {}
      : { leftBrowLift: brow.lift, rightBrowLift: brow.lift }),
    ...(brow.tilt === undefined
      ? {}
      : { leftBrowTilt: brow.tilt, rightBrowTilt: brow.tilt }),
    ...(brow.bend === undefined
      ? {}
      : { leftBrowBend: brow.bend, rightBrowBend: brow.bend }),
  };
}

/** A face in motion: the pose it shows now, and how fast each measure is changing. */
export interface FaceMotion {
  pose: FacePose;
  speed: FacePose;
}

/** A face at rest in a pose. */
export function faceMotion(pose: FacePose): FaceMotion {
  const speed = { ...pose };
  for (const channel of FACE_CHANNELS) speed[channel] = 0;
  return { pose: { ...pose }, speed };
}

/**
 * Moves every measure one step towards a pose, each on its own spring. A new pose given mid-way
 * only changes where the springs pull: the face keeps its speed, so no change of mind ever jumps.
 */
export function stepFace(motion: FaceMotion, target: FacePose, dt: number): void {
  for (const [channel, feel] of CHANNEL_FEELS) {
    const measure: Motion = { value: motion.pose[channel], speed: motion.speed[channel] };
    spring(measure, target[channel], feel, dt);
    motion.pose[channel] = measure.value;
    motion.speed[channel] = measure.speed;
  }
}

/** Whether two poses are the same face, measure by measure, whether or not they are one object. */
export function samePose(one: FacePose, other: FacePose): boolean {
  return (
    one === other || FACE_CHANNELS.every((channel) => one[channel] === other[channel])
  );
}

/**
 * The start of a change: the face dips, as anything does before it moves, set moving down at
 * `dip` units a second. Its springs lift it back.
 */
export function nudgeFace(motion: FaceMotion, dipUnitsPerS: number): void {
  motion.speed.shiftY += dipUnitsPerS;
}

/** Puts a face in a pose at once, at rest. */
export function settleFace(motion: FaceMotion, target: FacePose): void {
  for (const channel of FACE_CHANNELS) {
    motion.pose[channel] = target[channel];
    motion.speed[channel] = 0;
  }
}
