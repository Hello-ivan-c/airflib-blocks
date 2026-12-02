/**
 * faceTongue: the tongue, a soft body of its own on the floor of the mouth (lib/face-mouth). It is
 * not part of the mouth's outline: an opening mouth uncovers it. It keeps its bulk, so in a wide
 * mouth it spreads out low and, squeezed by a narrow one, bunches up taller; it lifts for some
 * sounds of speech; and it lies on the jaw without being the jaw, so it follows a beat late and
 * settles without a wobble.
 * Docs: https://airflib.com/docs/lib#face-tongue
 */

import { FACE_LINE, FACE_MIDDLE, pathPoint, turned } from "./face-geometry";
import { lowerLip, mouthFloor, mouthPlace } from "./face-mouth";
import type { FacePose } from "./face-pose";
import { type Motion, spring, type Spring } from "./spring";

/** The tongue as an ellipse inside the mouth, for the caller to cut to the mouth's outline. */
export interface TongueShape {
  /** Where the mouth is: the `transform` the tongue is placed by. */
  at: string;
  /** How far down the mouth its middle lies, and its two radii. */
  y: number;
  radiusX: number;
  radiusY: number;
}

/** A tongue in motion: its height in the mouth and its half-width, each with its speed. */
interface TongueBody {
  y: Motion;
  radiusX: Motion;
}

/**
 * Its middle lies `sunk` under the lower lip. It keeps its bulk (`area`, its two radii
 * multiplied) and takes up `fills` of the mouth's width, between `narrowest` and `widest`.
 */
const TONGUE = {
  fills: 0.62,
  narrowest: 1.2,
  widest: 5.6,
  area: 12,
  sunk: 1.1,
  /** It stands no higher than this share of how far the mouth is open: a mound, not a filling. */
  fillsOpen: 0.42,
} as const;

/** A touch behind the mouth and settling without a wobble: a muscle, held, not water in a cup. */
const TONGUE_FEEL: Spring = { stiffness: 300, damping: 32 };

/** Where the tongue should be for a pose, and its shape there. */
export function tongueShape(pose: FacePose): TongueShape {
  const radiusX = Math.min(
    Math.max(pose.mouthWidth * TONGUE.fills, TONGUE.narrowest),
    TONGUE.widest,
  );
  const open = Math.max(pose.mouthOpen, 0) + Math.max(pose.mouthTop, 0);
  return {
    at: mouthPlace(pose),
    y: mouthFloor(pose) + TONGUE.sunk - pose.tongueLift,
    radiusX,
    radiusY: Math.min(TONGUE.area / radiusX, open * TONGUE.fillsOpen + TONGUE.sunk),
  };
}

/** A tongue at rest where it should be. */
export function tongueBody(shape: TongueShape): TongueBody {
  return {
    y: { value: shape.y, speed: 0 },
    radiusX: { value: shape.radiusX, speed: 0 },
  };
}

/**
 * Moves the tongue one step towards where it should be, and returns it as it is now. Its bulk is
 * kept: whatever width it has at this moment, its height makes up for.
 */
export function followTongue(
  body: TongueBody,
  shape: TongueShape,
  dt: number,
): TongueShape {
  spring(body.y, shape.y, TONGUE_FEEL, dt);
  spring(body.radiusX, shape.radiusX, TONGUE_FEEL, dt);
  const bulk = shape.radiusX * shape.radiusY;
  const radiusX = Math.max(body.radiusX.value, Number.EPSILON);
  return { at: shape.at, y: body.y.value, radiusX, radiusY: bulk / radiusX };
}

/** Puts the tongue where it should be at once, at rest. */
export function settleTongue(body: TongueBody, shape: TongueShape): TongueShape {
  body.y = { value: shape.y, speed: 0 };
  body.radiusX = { value: shape.radiusX, speed: 0 };
  return shape;
}

/** Its sides run this share of the way down it; the rest is its round tip. */
const TIP_FROM = 0.66;
/** A tongue stuck out: half its width at the root, and how far it hangs when right out. */
const LICK = { half: 2.5, hangs: 6.5 };
/** Points down each of its sides, and round its tip. */
const LICK_SIDE_POINTS = 6;
const LICK_TIP_POINTS = 8;
/** It narrows a little towards its tip: its width there, as a share of its width at the root. */
const LICK_TAPERS_TO = 0.82;
/** How far its tip swings aside, in its own lengths, for each unit of `tongueBend`. */
const LICK_SWINGS = 0.4;
/**
 * It keeps its width as it goes in and out: only over this last share of the way in does it
 * narrow, as its tip slips behind the lip.
 */
const LICK_SLIPS_IN = 0.12;

/** Points along its root, where it leaves the lip. */
const LICK_ROOT_POINTS = 6;

/** The tongue stuck out, as two paths: all of it, to fill; and its sides and tip, to stroke. */
export interface LickShape {
  /** Its whole outline, closed along the lip it hangs from. */
  shape: string;
  /** Its edge: down one side, round the tip and up the other. Not across its root: that is the lip. */
  edge: string;
}

/**
 * The tongue stuck out of the mouth. It is a muscle, held out: it keeps its shape and gives only
 * a little. Its root runs along the lower lip, point for point on that lip's own curve, whatever
 * the mouth's shape, so it is joined to the mouth and never laid over it; it narrows a little to
 * a round tip, and bends along its length, its tip swinging further than its root (`tongueBend`).
 * It goes in as a tongue does, drawn back up into the mouth at its full width, growing shorter,
 * never folding.
 */
export function lickPath(pose: FacePose): LickShape {
  const out = Math.min(Math.max(pose.tongueOut, 0), 1);
  const half = LICK.half * Math.min(out / LICK_SLIPS_IN, 1);
  const hangs = LICK.hangs * out;
  const side = Math.min(Math.max(pose.tongueSide, -1), 1);
  const at = { x: FACE_MIDDLE + pose.mouthX, y: FACE_MIDDLE + pose.mouthY };
  const turn = turned(pose.mouthTilt);
  const middle = side * pose.mouthWidth;
  const width = Math.max(pose.mouthWidth, Number.EPSILON);
  // The outer edge of the mouth's line at a place across the mouth: where the tongue begins.
  const lipEdge = (x: number): number => lowerLip(pose, x / width) + FACE_LINE / 2;
  const level = lipEdge(middle);
  // A point of the tongue: `across` it, −1 its left edge to 1 its right, and `down` it, 0 at the
  // lip to 1 at its end. At the lip it lies on the lip's curve; that curve fades out of it on the
  // way down, where it has its own, swung aside by its bend.
  const place = (across: number, down: number): string => {
    const fromLip = (lipEdge(middle + across * half) - level) * (1 - down) ** 2;
    const reach = half * (1 + (LICK_TAPERS_TO - 1) * down);
    return pathPoint(
      at,
      turn(
        middle + across * reach + pose.tongueBend * LICK_SWINGS * hangs * down * down,
        level + fromLip + hangs * down,
      ),
    );
  };
  const edge: string[] = [];
  for (let index = 0; index < LICK_SIDE_POINTS; index += 1) {
    edge.push(place(-1, (index / LICK_SIDE_POINTS) * TIP_FROM));
  }
  // Its tip: a half-turn from one side round to the other, as deep as the tongue is wide there.
  for (let index = 0; index <= LICK_TIP_POINTS; index += 1) {
    const angle = Math.PI - (index / LICK_TIP_POINTS) * Math.PI;
    edge.push(place(Math.cos(angle), TIP_FROM + (1 - TIP_FROM) * Math.sin(angle)));
  }
  for (let index = LICK_SIDE_POINTS - 1; index >= 0; index -= 1) {
    edge.push(place(1, (index / LICK_SIDE_POINTS) * TIP_FROM));
  }
  // Back along the lip, from its right side to its left: the root, which only the fill has.
  const root: string[] = [];
  for (let index = 1; index < LICK_ROOT_POINTS; index += 1) {
    root.push(place(1 - (index / LICK_ROOT_POINTS) * 2, 0));
  }
  return {
    shape: `M${[...edge, ...root].join("L")}Z`,
    edge: `M${edge.join("L")}`,
  };
}
