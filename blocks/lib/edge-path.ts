/**
 * edgePath: the edge of a rounded box as one SVG path, for a line that runs round it (a hold's
 * ring, a progress border). It starts at the top middle and goes clockwise, as a clock's hand
 * does, so with `pathLength="1"` a dash offset of `1 - progress` draws that share of the way round.
 * Docs: https://airflib.com/docs/lib#edge-path
 *
 * `inset` pulls it in from the box's edge, by half the stroke for a line drawn just inside. The
 * corner shrinks by the same amount, so the line stays parallel to the box's own rounded edge,
 * and it never rounds past a pill.
 */

/** Coordinates are kept to this fraction of a pixel: finer than the screen, shorter than a float. */
const STEPS_PER_PX = 100;

export interface EdgeBox {
  /** The box's width and height, in px. */
  width: number;
  height: number;
  /** Its corner radius, in px (a pill's is half its height or more). */
  radius: number;
  /** How far inside the box's edge the path runs, in px. @default 0 */
  inset?: number;
}

export function edgePath({ width, height, radius, inset = 0 }: EdgeBox): string {
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - inset;
  const corner = Math.max(
    0,
    Math.min(radius - inset, (right - left) / 2, (bottom - top) / 2),
  );
  const middle = width / 2;
  const arc = (x: number, y: number): string =>
    `A${fmt(corner)} ${fmt(corner)} 0 0 1 ${fmt(x)} ${fmt(y)}`;
  return [
    `M${fmt(middle)} ${fmt(top)}`,
    `H${fmt(right - corner)}`,
    arc(right, top + corner),
    `V${fmt(bottom - corner)}`,
    arc(right - corner, bottom),
    `H${fmt(left + corner)}`,
    arc(left, bottom - corner),
    `V${fmt(top + corner)}`,
    arc(left + corner, top),
    "Z",
  ].join("");
}

function fmt(value: number): string {
  return String(Math.round(value * STEPS_PER_PX) / STEPS_PER_PX);
}
