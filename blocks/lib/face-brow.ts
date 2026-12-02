/**
 * faceBrow: one brow of a face, as an outline to fill. A brow is always there, over its eye: it
 * never comes or goes, it only rises, sinks, slants and arches, and that is most of what makes one
 * expression read differently from another. It is drawn as a brush lays it down: full at the
 * inner end, thinning to nothing much at the outer.
 * Docs: https://airflib.com/docs/lib#face-brow
 */

import type { EyeSide } from "./face-eye";
import { FACE_MIDDLE, pathPoint, turned } from "./face-geometry";
import type { FacePose } from "./face-pose";

/** A brow sits a little out from the middle of its eye, as a share of its half-length. */
const BROW_OUT = 0.12;
/** Half its thickness at the inner end and at the outer: a brush stroke, not a ruled line. */
const BROW_WEIGHT = { inner: 1.25, outer: 0.5 };
/** Points along each edge of the stroke. */
const BROW_POINTS = 10;
/**
 * How sharply its ends round off: the higher, the longer it keeps its weight before closing over
 * at each end.
 */
const BROW_ENDS_ROUND = 10;

/** One brow's outline for a pose. */
export function browPath(pose: FacePose, side: EyeSide): string {
  const brow =
    side === "left"
      ? {
          out: -1,
          lift: pose.leftBrowLift,
          tilt: pose.leftBrowTilt,
          bend: pose.leftBrowBend,
        }
      : {
          out: 1,
          lift: pose.rightBrowLift,
          tilt: pose.rightBrowTilt,
          bend: pose.rightBrowBend,
        };
  const at = {
    x: FACE_MIDDLE + brow.out * (pose.eyeGap + pose.browWide * BROW_OUT),
    y: FACE_MIDDLE + pose.eyeY - brow.lift,
  };
  // Mirrored: a positive tilt drops the inner end of either brow, as a frown does.
  const turn = turned(-brow.out * brow.tilt);
  const upper: string[] = [];
  const lower: string[] = [];
  for (let index = 0; index <= BROW_POINTS; index += 1) {
    // Along the brow, −1 at its inner end to 1 at its outer.
    const along = (index / BROW_POINTS) * 2 - 1;
    const x = brow.out * along * pose.browWide;
    const y = -brow.bend * (1 - along * along);
    // Its weight runs down from the inner end to the outer, and both ends are rounded off.
    const weight =
      (BROW_WEIGHT.inner + (BROW_WEIGHT.outer - BROW_WEIGHT.inner) * ((along + 1) / 2)) *
      Math.sqrt(Math.max(1 - along ** BROW_ENDS_ROUND, 0));
    upper.push(pathPoint(at, turn(x, y - weight)));
    lower.unshift(pathPoint(at, turn(x, y + weight)));
  }
  return `M${upper.join("L")}L${lower.join("L")}Z`;
}
