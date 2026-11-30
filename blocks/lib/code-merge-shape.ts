/**
 * codeMergeShape: the outline of a row of code boxes as drops of one liquid: the boxes and, across
 * each gap, a bridge, joined by Liquid material's smooth union (lib/liquid-shape) and traced as a
 * clip path (lib/liquid-outline). Pure, so useCodeMerge moves it and a test can read it.
 * Docs: https://airflib.com/docs/lib#code-merge-shape
 */

import { outlineGrid, sheetOutline } from "./liquid-outline";
import { type GlassPane, paneDistance, smoothMin } from "./liquid-shape";

/** How softly a thin bridge and its boxes run together, in px; a full one joins them crisply. */
const MERGE_PX = 10;
/** The outline's samples, in px: fine enough that boxes standing still keep their true corners. */
const STEP_PX = 1;
/** Thinner than this, in px, a parting neck has broken. */
const NECK_BREAKS_PX = 3;
/** A growing neck comes softly: its softness swells in over this first share of its height. */
const SOFT_GROWS_OVER = 0.35;
/** Cut to nothing: the boxes stand apart, each its own. */
export const APART = "inset(50%)";

/**
 * The boxes and, across each gap, a bridge as tall as its share of the boxes (`bridges[i]`, 0–1,
 * between box i and i + 1), as one outline. A thin bridge runs into its boxes softly; a full one
 * crisply, so the row's top and bottom run straight with no swell where their edges meet.
 * `growing` necks come out of nothing, softness and all; parting ones snap once thin as a thread.
 * `blend` (px) runs each two neighbouring boxes into each other directly, as drops do: once their
 * gap is under it they reach out and join with a waist as wide as it lets, no bridge needed.
 */
export function mergedPath(
  boxes: readonly GlassPane[],
  shares: readonly number[],
  sheet: { width: number; height: number },
  growing = false,
  blend = 0,
): string {
  const bridges = boxes.slice(1).flatMap((next, at): (GlassPane & { gap: number })[] => {
    const box = boxes[at];
    const share = shares[at] ?? 0;
    const height = box ? box.height * share : 0;
    // Thinner than a thread, a parting neck has broken; a growing one is there from the first hair.
    if (!box || height <= 0 || (!growing && height < NECK_BREAKS_PX)) return [];
    const left = box.x + box.width - box.radius;
    return [
      {
        x: left,
        y: box.y + (box.height - height) / 2,
        width: next.x + next.radius - left,
        height,
        // A pill while thin, square once it fills the gap: the row's top and bottom run straight.
        radius: Math.min(box.radius * (1 - share), height / 2),
        gap: at,
      },
    ];
  });
  // Each gap on its own: each of its boxes runs into its bridge, as soft as its join, never
  // straight into the other box (their flat sides would join as a wall, not a neck); the gaps
  // together by a hard union, so a gap not yet reached leaves its boxes exactly as they are.
  const bridgeOf = new Map(bridges.map((bridge) => [bridge.gap, bridge]));
  const softOf = (at: number) => {
    const share = shares[at] ?? 0;
    const swell = growing ? Math.min(share / SOFT_GROWS_OVER, 1) : 1;
    return MERGE_PX * swell * (1 - share);
  };
  const distance = (x: number, y: number) => {
    const own = boxes.map((box) => paneDistance(x, y, box));
    let nearest = Math.min(...own);
    if (blend > 0) {
      for (let at = 1; at < own.length; at += 1) {
        nearest = Math.min(
          nearest,
          smoothMin(own[at - 1] ?? Infinity, own[at] ?? Infinity, blend),
        );
      }
    }
    bridgeOf.forEach((bridge, at) => {
      const soft = softOf(at);
      const across = paneDistance(x, y, bridge);
      const joined = Math.min(
        smoothMin(own[at] ?? Infinity, across, soft),
        smoothMin(own[at + 1] ?? Infinity, across, soft),
      );
      nearest = Math.min(nearest, joined);
    });
    return nearest;
  };
  const outline = sheetOutline(
    outlineGrid([...boxes, ...bridges], {
      ...sheet,
      merge: Math.max(MERGE_PX, blend),
      step: STEP_PX,
      distance,
    }),
  );
  return outline ? `path(evenodd, "${outline}")` : APART;
}

/** Where each box stands side by side with the others, no gaps, the row's middle kept. */
export function packedXs(boxes: readonly GlassPane[]): number[] {
  const first = boxes[0];
  const last = boxes[boxes.length - 1];
  if (!first || !last) return [];
  const widths = boxes.reduce((sum, box) => sum + box.width, 0);
  let x = (first.x + last.x + last.width) / 2 - widths / 2;
  return boxes.map((box) => {
    const at = x;
    x += box.width;
    return at;
  });
}
