/**
 * faceGeometry: what the parts of a face share when they are drawn (lib/face-eye, lib/face-mouth,
 * lib/face-tongue): the box they are measured in, the thickness of a line, and turning a point.
 * Docs: https://airflib.com/docs/lib#face-geometry
 */

/** The side of the square box a face is drawn in, and its middle. */
export const FACE_BOX = 100;
export const FACE_MIDDLE = FACE_BOX / 2;

/** How thick the mouth's line is drawn, and a shut eye at its middle. */
export const FACE_LINE = 2.3;

/** A place, or an offset from one. */
export interface FacePoint {
  x: number;
  y: number;
}

const HALF_TURN_DEGREES = 180;
const DECIMALS = 2;

/** Turns a point about the origin by `degrees`, clockwise on screen. */
export function turned(degrees: number): (x: number, y: number) => FacePoint {
  const angle = (degrees * Math.PI) / HALF_TURN_DEGREES;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return (x, y) => ({ x: x * cos - y * sin, y: x * sin + y * cos });
}

/** A place and an offset from it, as an SVG path writes a point. */
export function pathPoint(at: FacePoint, offset: FacePoint): string {
  return `${fixed(at.x + offset.x)} ${fixed(at.y + offset.y)}`;
}

/** A number as an SVG attribute writes it. */
export function fixed(value: number): string {
  return value.toFixed(DECIMALS);
}
