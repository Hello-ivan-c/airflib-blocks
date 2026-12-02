/**
 * faceTear: a tear, as an outline to fill: pointed above and round below. It wells at the lower
 * edge of its eye, a bead that grows, then lets go and runs down the face, faster as it goes and
 * drawn out by its speed, thinning away at the end of its run, and the next one wells after it
 * (lib/face-life moves `tearFall`). A face that is not crying has tears of no size.
 * Docs: https://airflib.com/docs/lib#face-tear
 */

import { type EyeSide, eyePlace } from "./face-eye";
import { pathPoint } from "./face-geometry";
import type { FacePose } from "./face-pose";

/** Points around a tear. */
const TEAR_POINTS = 16;
/** A full tear's half-width, and how much fatter it is low down than a circle pinched to a point. */
const TEAR = { size: 1.5, fat: 1.25 };
/**
 * Its life, as shares of one tear's time: first it wells at the lid, a bead growing where it is;
 * then it lets go and runs, slowly at first and faster as it goes, drawn out longer as it speeds.
 */
const WELLS_FOR = 0.4;
/** From this share of its life on, it runs out. */
const RUNS_OUT_FROM = 0.72;
/** How far it runs, in units, and how tall it is for its width: at rest, and at full speed. */
const TEAR_RUNS = 13;
const TEAR_TALL = { atRest: 1.15, running: 1.9 };
/** It leaves the eye from under its outer half. */
const TEAR_OUT = 0.35;
/** The two eyes do not weep in step: the right one's tear is this far through its life ahead. */
const RIGHT_AHEAD = 0.45;

/** One eye's tear for a pose. */
export function tearPath(pose: FacePose, side: EyeSide): string {
  const eye = eyePlace(pose, side);
  const left = side === "left";
  const life = (Math.min(Math.max(pose.tearFall, 0), 1) + (left ? 0 : RIGHT_AHEAD)) % 1;
  // Welling, it grows; running, it keeps its size and gathers speed.
  const welled = Math.min(life / WELLS_FOR, 1);
  const run = Math.max((life - WELLS_FOR) / (1 - WELLS_FOR), 0) ** 2;
  // At the end of its run it thins away to nothing: it is never there one moment and gone the next.
  const spent = Math.min(Math.max((life - RUNS_OUT_FROM) / (1 - RUNS_OUT_FROM), 0), 1);
  const size =
    TEAR.size * Math.max(pose.tears, 0) * Math.sqrt(welled) * (1 - spent * spent);
  const tall = TEAR_TALL.atRest + (TEAR_TALL.running - TEAR_TALL.atRest) * Math.sqrt(run);
  const at = {
    x: eye.x + (left ? -1 : 1) * eye.size * TEAR_OUT,
    y: eye.y + eye.size + size * tall + run * TEAR_RUNS,
  };
  const around: string[] = [];
  for (let index = 0; index < TEAR_POINTS; index += 1) {
    const angle = (index / TEAR_POINTS) * Math.PI * 2;
    // A circle pinched to a point at the top: its width is nothing there and fullest low down.
    around.push(
      pathPoint(at, {
        x: TEAR.fat * size * Math.sin(angle) * Math.sin(angle / 2) ** 2,
        y: -tall * size * Math.cos(angle),
      }),
    );
  }
  return `M${around.join("L")}Z`;
}
