/**
 * faceMouth: the mouth of a face, as an outline to fill and to stroke. It is two lips that share
 * their corners: closed, they lie on each other and the mouth is a line (straight, a smile, a
 * frown, a "w", a "~"); apart, it is an open mouth, cut round, like a box or like a triangle. The
 * number of its points never changes, so a line opens into a mouth and shuts again as one thing.
 * It is a little lopsided, as a hand draws it.
 * Docs: https://airflib.com/docs/lib#face-mouth
 */

import { FACE_MIDDLE, fixed, pathPoint, turned } from "./face-geometry";
import type { FacePose } from "./face-pose";

/** Points along each lip. More of them sit near the corners, where an open mouth turns sharply. */
const LIP_POINTS = 24;
/** Where along a lip the smile's curve crosses the mouth's own height, so a smile stays centred. */
const SMILE_LEVEL = 0.5;
/** One side of the mouth's line rides a little higher, as a share of its width. */
const LIP_LOPSIDED = { height: 0.055, turns: 2.1, start: 0.6 };
/** And an open mouth hangs a little to one side: how far its deepest place sits off the middle. */
const OPEN_LEAN = 0.13;

/** The mouth's outline for a pose: along the upper lip from corner to corner, and back along the lower. */
export function mouthPath(pose: FacePose): string {
  const at = { x: FACE_MIDDLE + pose.mouthX, y: FACE_MIDDLE + pose.mouthY };
  const turn = turned(pose.mouthTilt);
  const upper: string[] = [];
  const lower: string[] = [];
  for (let index = 0; index <= LIP_POINTS; index += 1) {
    const along = -Math.cos((index / LIP_POINTS) * Math.PI);
    const reach = lipReach(pose, along);
    const x = along * pose.mouthWidth;
    const line = lipLine(pose, along);
    upper.push(pathPoint(at, turn(x, line - Math.max(pose.mouthTop, 0) * reach)));
    lower.unshift(pathPoint(at, turn(x, line + Math.max(pose.mouthOpen, 0) * reach)));
  }
  return `M${upper.join("L")}L${lower.join("L")}Z`;
}

/** The height of a lip's resting line at a place `along` it, −1 at the left corner to 1 at the right. */
function lipLine(pose: FacePose, along: number): number {
  return (
    pose.mouthCurve * (SMILE_LEVEL - along * along) -
    pose.mouthWave * Math.cos(along * Math.PI * 2) +
    pose.mouthSquiggle * Math.sin(along * Math.PI) +
    pose.mouthWidth *
      LIP_LOPSIDED.height *
      Math.sin(along * LIP_LOPSIDED.turns + LIP_LOPSIDED.start)
  );
}

/**
 * How far a lip stands off its line at a place `along` it: nothing at the corners, all of it in
 * the middle. The mouth's shape bends that: straight for a triangle, a half-circle, or held wide
 * like a box.
 */
function lipReach(pose: FacePose, along: number): number {
  const shape = Math.max(pose.mouthShape, 1);
  const hang = along - OPEN_LEAN * (1 - along * along);
  return Math.max(1 - Math.abs(hang) ** shape, 0) ** (1 / shape);
}

/** The lower lip's height at a place `along` the mouth: what hangs out of the mouth hangs from this. */
export function lowerLip(pose: FacePose, along: number): number {
  const within = Math.min(Math.max(along, -1), 1);
  return lipLine(pose, within) + Math.max(pose.mouthOpen, 0) * lipReach(pose, within);
}

/** Where the mouth is, as a `transform`: what lies inside it (the tongue) is placed by this. */
export function mouthPlace(pose: FacePose): string {
  return `translate(${fixed(FACE_MIDDLE + pose.mouthX)} ${fixed(FACE_MIDDLE + pose.mouthY)}) rotate(${fixed(pose.mouthTilt)})`;
}

/** How far down the mouth, from its own middle, its floor lies: the lower lip at its lowest. */
export function mouthFloor(pose: FacePose): number {
  return lipLine(pose, 0) + Math.max(pose.mouthOpen, 0);
}
