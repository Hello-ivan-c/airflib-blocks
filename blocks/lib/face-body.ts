/**
 * faceBody: the body a face sits on: a drop of clear glass with a core of fog inside it
 * (lib/fog-gl). It is a part of the character like its eyes and mouth, not a backdrop: it
 * stretches tall with joy, slumps wide and heavy with sadness, puffs up when cross, takes each
 * mood's colour, and breathes, hops and shakes with the face (lib/face-life), the core inside
 * trailing behind it as it moves. This turns a pose into the body's place on screen and into the
 * scene the fog is drawn from, and moves the fog inside on from one frame to the next.
 * Docs: https://airflib.com/docs/lib#face-body
 */

import { FACE_MIDDLE, fixed } from "./face-geometry";
import type { FacePose } from "./face-pose";
import type { FogScene } from "./fog-gl";

/** What of a fog scene the pose decides; the caller adds the canvas, the churn and the look. */
type BodyFog = Pick<
  FogScene,
  "middle" | "radii" | "tilt" | "sag" | "color" | "core" | "coreDrop" | "rough"
>;

/** Colour channels are 0–255 in a pose; the fog takes 0–1. */
const BYTE = 255;
/**
 * The fog inside catches up with a moving drop at this rate, a second; it streams this far a
 * second, in its own measure, for each unit of a mood's flow; and it lies under a grain this strong.
 */
const FOG_CATCHES_UP = 2.2;
const FOG_STREAMS = 0.28;
const FOG_GRAIN = 0.45;
/** Where the fog inside starts: the middle of the canvas, where the drop stands. */
const FOG_START = 0.5;

/** The fog inside a body, in motion: where it has got to, and how far it has churned and streamed. */
export interface FogMotion {
  /** Where the fog is: it trails the drop and catches it up, as anything in a jar does. */
  mist: { x: number; y: number };
  /**
   * How far it has churned and streamed. Each runs at the mood's own pace, so it is added up, not
   * read off the clock, and a change of mood changes its speed without a jump.
   */
  churned: number;
  streamed: { x: number; y: number };
}

/**
 * Where the body is, as a `transform` for what it carries: moved by its hops and shakes, and
 * leaning about the place it stands on, as a soft thing on a table leans, not about its middle.
 */
export function bodyPlace(pose: FacePose): string {
  return `translate(${fixed(pose.bodyX)} ${fixed(pose.bodyY)}) rotate(${fixed(pose.tilt)} ${String(FACE_MIDDLE)} ${fixed(FACE_MIDDLE + pose.bodyTall)})`;
}

/**
 * The body as fog, for a canvas `span` units wide and high whose middle is the middle of the
 * face's 100-unit box (the canvas is larger than the box, to leave a hop room).
 */
export function bodyFog(pose: FacePose, span: number): BodyFog {
  const share = (units: number) => units / span;
  return {
    middle: [share(span / 2 + pose.bodyX), share(span / 2 + pose.bodyY)],
    radii: [share(pose.bodyWide), share(pose.bodyTall)],
    tilt: pose.tilt,
    sag: pose.bodySag,
    color: [pose.bodyRed / BYTE, pose.bodyGreen / BYTE, pose.bodyBlue / BYTE],
    core: pose.fogSpread,
    coreDrop: pose.fogDrop,
    rough: Math.max(pose.fogRough, 0),
  };
}

/** Fog at rest in the middle of the canvas, not yet churned. */
export function fogMotion(): FogMotion {
  return { mist: { x: FOG_START, y: FOG_START }, churned: 0, streamed: { x: 0, y: 0 } };
}

/**
 * The body as fog for this moment, with the fog inside moved on by `dt` seconds: everything the
 * painter needs but the canvas's size. A still face's fog neither churns nor streams, and sits
 * where the drop is.
 */
export function stepFog(
  motion: FogMotion,
  pose: FacePose,
  span: number,
  dt: number,
  still: boolean,
): Omit<FogScene, "width" | "height"> {
  const scene = bodyFog(pose, span);
  const near = still ? 1 : Math.min(dt * FOG_CATCHES_UP, 1);
  if (!still) {
    motion.churned += dt * Math.max(pose.fogStir, 0);
    motion.streamed.x += dt * pose.fogFlowX * FOG_STREAMS;
    motion.streamed.y += dt * pose.fogFlowY * FOG_STREAMS;
  }
  const { mist } = motion;
  mist.x += (scene.middle[0] - mist.x) * near;
  mist.y += (scene.middle[1] - mist.y) * near;
  return {
    ...scene,
    churn: motion.churned,
    flow: [motion.streamed.x, motion.streamed.y],
    grain: FOG_GRAIN,
    wake: [mist.x - scene.middle[0], mist.y - scene.middle[1]],
  };
}
