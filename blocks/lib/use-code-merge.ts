/**
 * useCodeMerge: a row of code boxes running together into one, as drops of the same liquid, joined by
 * Liquid material's own smooth union (lib/liquid-shape) and traced as a clip path
 * (lib/liquid-outline): never a picture, never late. Merging, after `MERGE_AFTER_MS` (what stood on
 * it leaving first), the boxes run together into one bar as wide as them side by side; let go,
 * after `PART_AFTER_MS`, that same bar parts again into drops. The liquid is soft and springy, never
 * stringy: no thread is ever drawn out between two boxes. Coming together, they are drawn in faster
 * the nearer they come, reach out for each other once close and run together with a wide waist,
 * hit hard, and the one drop gives once, narrower and taller, rebounds a little and stops clean.
 * Parting, the waist lets go first, then they fly apart, once a hair past their places and straight
 * back, the soft join between them easing off as they go, so it breaks wide, not thin. As one body
 * its corners settle a little rounder, as round for its height as the boxes are for theirs: boxes
 * as round as they go make a pill.
 * Each gap runs together on its own, as softly as its join says: still, the boxes stand exactly as
 * they are, so the start and the end of it never jump.
 * Docs: https://airflib.com/docs/lib#use-code-merge
 */
"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";

import { APART, mergedPath, packedXs } from "./code-merge-shape";
import { cornerPx } from "./liquid-measure";
import { useElementSize } from "./use-element-size";
import { useReducedMotion } from "./use-reduced-motion";

// ── Constants ─────────────────────────────

/** Merging waits this long, for the characters to start rising away. */
const MERGE_AFTER_MS = 160;
/** The easing's curve: cubic. */
const EASE_POWER = 3;
const HALF = 0.5;

/** Parting waits this long, for what stands on the row to leave first. */
export const PART_AFTER_MS = 200;
/** Joined, or about to part, the bar's corners settle this long between the boxes' and its own. */
const SETTLE_MS = 120;
/** The boxes being drawn together into one drop. */
const GATHER_MS = 260;
/** Drawn together, they gather speed as they near, hitting hard: the cube of the time. */
const GATHER_POWER = 3;
/**
 * How springy the liquid is, 0–1 (`elasticity`): the middle is a soft, springy drop, 0 all but
 * firm (a narrow blend, hardly any give or overshoot) and 1 a jelly. Each value below is given at
 * 0 and at 1.
 */
export const DEFAULT_ELASTICITY = 0.5;
/**
 * Two neighbours run into each other directly, as drops do, over up to this many px: the blend
 * grows as they near and eases off as they part, so apart they stand crisp.
 */
const BLEND_PX = { firm: 7.2, springy: 52.8 } as const;
/** From this share of the way, the waist where they joined fills out, to one straight bar. */
const WAIST_FILLS_FROM = 0.7;
/**
 * Joined, the drop gives once and settles in this long: narrower and taller (hardly at all at
 * the lowest elasticity, about 12% at the middle), then a small rebound wider and lower, and still,
 * exactly, with no tail.
 */
const WOBBLE_MS = 360;
const WOBBLE_DEPTH = { firm: 0.01, springy: 0.39 } as const;
/** The height swings this much more than the width, as water keeping its volume would. */
const WOBBLE_TALL = 1.6;
/** The boxes pulling apart into drops. */
const SPLIT_MS = 380;
/**
 * Parting carries the boxes once past their places (about 20% of the way at the middle elasticity)
 * and straight back: no tail.
 */
const OVERSHOOT = { firm: 0.17, springy: 6.63 } as const;
/** Parting, the joined waist has let go by this share of the time. */
const WAIST_GONE_AT = 0.25;

/** How long the whole row takes to part again, from the moment it is let go. */
export function partMs(): number {
  return PART_AFTER_MS + SETTLE_MS + SPLIT_MS;
}

/** Slow out of the start, slow into the end: the cubic ease out, mirrored about the middle. */
function easeInOut(t: number): number {
  const half = (rise: number) => rise ** EASE_POWER / 2;
  return t < HALF ? half(2 * t) : 1 - half(2 - 2 * t);
}

/** From 0 to 1, once `overshoot` past 1 and back, landing still: the "back" ease out. */
function overshootOut(t: number, overshoot: number): number {
  const from = t - 1;
  return 1 + (overshoot + 1) * from ** EASE_POWER + overshoot * from ** 2;
}

/** A value `elasticity` (0–1) of the way from firm to springy. */
function byElasticity(
  range: { firm: number; springy: number },
  elasticity: number,
): number {
  const share = Math.min(Math.max(elasticity, 0), 1);
  return range.firm + (range.springy - range.firm) * share;
}

/**
 * The drop's give over its settling (0–1): one swing out and a small one back, its slope dying to
 * nothing at the end, so it stops clean.
 */
function giveOf(t: number): number {
  return Math.sin(2 * Math.PI * t) * (1 - t) ** 2;
}

/**
 * How long the row takes to run together into one: what stands on it comes in then, while the
 * drop's last wobble dies away under it.
 */
export function mergeMs(): number {
  return MERGE_AFTER_MS + GATHER_MS + SETTLE_MS;
}

// ── Hook ──────────────────────────────────

/**
 * Cuts `sheet` (a fill under the row's `[data-cell]` boxes) to them running together while `merged`,
 * and to them parting again while `parting` (just after `merged` turned off).
 */
export function useCodeMerge(
  row: RefObject<HTMLElement | null>,
  sheet: RefObject<HTMLElement | null>,
  {
    merged,
    parting,
    shape,
    elasticity = DEFAULT_ELASTICITY,
  }: {
    merged: boolean;
    parting: boolean;
    /** Changes when the boxes' look does (their radius, their number): the cut follows at once. */
    shape: string;
    /** How springy the liquid is, 0 firm to 1 a jelly. @default 0.5 */
    elasticity?: number;
  },
): void {
  const still = useReducedMotion();
  // Drawn again as the row changes size, and when its look changes: never played again, only
  // carried on from where it is (or simply where it ended).
  const rowSize = useElementSize(row, { width: 0, height: 0 }, merged || parting);
  const phase = useRef({ key: "", start: 0 });
  useLayoutEffect(() => {
    const layer = sheet.current;
    const blendPx = byElasticity(BLEND_PX, elasticity);
    const wobbleDepth = byElasticity(WOBBLE_DEPTH, elasticity);
    const overshoot = byElasticity(OVERSHOOT, elasticity);
    const cells = row.current?.querySelectorAll<HTMLElement>("[data-cell]");
    if (!layer || !cells) return undefined;
    if (!merged && !parting) {
      phase.current = { key: "", start: 0 };
      layer.style.clipPath = APART;
      return undefined;
    }
    const boxes = Array.from(cells, (cell) => ({
      x: cell.offsetLeft,
      y: cell.offsetTop,
      width: cell.offsetWidth,
      height: cell.offsetHeight,
      radius: cornerPx(
        getComputedStyle(cell).borderTopLeftRadius,
        cell.offsetWidth,
        cell.offsetHeight,
      ),
    }));
    const size = { width: layer.offsetWidth, height: layer.offsetHeight };
    const gaps = boxes.length - 1;
    const packed = packedXs(boxes);
    // Each box `share` of the way from its place to side by side with the others; below 0, flown a
    // hair past its own place.
    const drawnIn = (share: number) =>
      boxes.map((box, at) => ({
        ...box,
        x: box.x + ((packed[at] ?? box.x) - box.x) * share,
      }));
    const first = boxes[0];
    const last = boxes[gaps];
    if (!first || !last) return undefined;
    // As round for its height as a box is for its narrower side.
    const roundness = Math.min(
      first.radius / (Math.min(first.width, first.height) / 2),
      1,
    );
    const barRadius = (roundness * first.height) / 2;
    // The boxes side by side as one bar, its corners `round` of the way from theirs to its own,
    // `wobbleMs` into its wobble (none when left out): narrower and taller, then wider and lower.
    const bar = (round: number, wobbleMs = WOBBLE_MS) => {
      const ends = drawnIn(1);
      const left = ends[0]?.x ?? first.x;
      const right = (ends[gaps]?.x ?? last.x) + last.width;
      const swing = wobbleDepth * giveOf(Math.min(wobbleMs / WOBBLE_MS, 1));
      const width = (right - left) * (1 - swing);
      const height = first.height * (1 + swing * WOBBLE_TALL);
      const radius = first.radius + (barRadius - first.radius) * round;
      const pane = {
        x: (left + right) / 2 - width / 2,
        y: first.y + first.height / 2 - height / 2,
        width,
        height,
        radius: Math.min(radius, height / 2),
      };
      layer.style.clipPath = mergedPath([pane], [], size);
    };
    // Coming together, `t` (0–1) of the time: the boxes are drawn in faster the nearer they come,
    // and run into each other as drops do, their blend growing with the way they have come: they
    // reach out once close and join with a wide waist, which fills out to one bar at the end.
    const gather = (t: number) => {
      const share = t ** GATHER_POWER;
      const waist = easeInOut(
        Math.max(share - WAIST_FILLS_FROM, 0) / (1 - WAIST_FILLS_FROM),
      );
      const joins = Array.from({ length: gaps }, () => waist);
      layer.style.clipPath = mergedPath(
        drawnIn(share),
        joins,
        size,
        true,
        // Gone as the waist fills, so the joined row is the bar exactly, with no swell at its seams.
        blendPx * share * (1 - waist),
      );
    };
    // Parting, `t` (0–1) of the time: the waist lets go first, the boxes fly apart, once a hair past
    // their places and straight home, and the soft join between them eases off with the distance,
    // so it breaks wide instead of drawing a thread.
    const split = (t: number) => {
      const share = 1 - overshootOut(t, overshoot);
      const waist = 1 - easeInOut(Math.min(t / WAIST_GONE_AT, 1));
      const joins = Array.from({ length: gaps }, () => waist);
      layer.style.clipPath = mergedPath(
        drawnIn(share),
        joins,
        size,
        false,
        blendPx * Math.min(Math.max(share, 0), 1) * (1 - waist),
      );
    };
    const paint = (elapsed: number) => {
      // Merging gathers like drops and gives once; parting pulls apart, past and back.
      const since = merged ? elapsed - MERGE_AFTER_MS : elapsed - PART_AFTER_MS;
      if (merged) {
        if (since < GATHER_MS) gather(Math.max(since, 0) / GATHER_MS);
        else {
          const joined = since - GATHER_MS;
          bar(easeInOut(Math.min(joined / SETTLE_MS, 1)), joined);
        }
        return;
      }
      if (since < SETTLE_MS) bar(1 - easeInOut(Math.max(since, 0) / SETTLE_MS));
      else split(Math.min((since - SETTLE_MS) / SPLIT_MS, 1));
    };
    const total = merged ? MERGE_AFTER_MS + GATHER_MS + WOBBLE_MS : partMs();
    if (still) {
      paint(total);
      return undefined;
    }
    const key = merged ? "merging" : "parting";
    if (phase.current.key !== key) phase.current = { key, start: performance.now() };
    const { start } = phase.current;
    // Cut before the first frame shows: the fill is never seen whole.
    paint(performance.now() - start);
    let frame = requestAnimationFrame(function tick(now) {
      paint(now - start);
      if (now - start < total) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [row, sheet, merged, parting, still, shape, rowSize, elasticity]);
}
