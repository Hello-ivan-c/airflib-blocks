/**
 * liquidField: the pictures drawn from the shape of a sheet of glass (lib/liquid-shape).
 * From its one distance field comes the lens: how far and which way each point bends what lies
 * behind, with the glass's shape in its alpha. Chromium's live filter takes it as a picture; the
 * graphics card draws everything else (lib/liquid-gpu).
 * Docs: https://airflib.com/docs/lib#liquid-field
 */

import { type GlassPane, paneDistance, sheetDistance } from "./liquid-shape";

export interface GlassFieldOptions {
  /** Width and height of the sheet, in CSS px. */
  width: number;
  height: number;
  /** Map pixels per CSS px. */
  scale: number;
  /** How close panes come, in px, before a neck starts to form between them. */
  merge: number;
  /** How far in from the edge the glass bends, in px: the bevel. */
  depth: number;
}

export interface GlassMaps {
  /**
   * Size of the map, in map pixels: only the area around the panes, so the picture handed to the
   * filter, and the filter's own work, stay as small as the glass.
   */
  width: number;
  height: number;
  /** Where that area starts in the sheet, in map pixels. */
  left: number;
  top: number;
  /** Map pixels per CSS px. */
  scale: number;
  /**
   * Red and green: which way and how far to look, 128 = straight through, 0/255 = the full bend.
   * Alpha: the mask, so the same image shapes the glass where a mask is needed.
   */
  lens: Uint8ClampedArray;
}

/** The map pixels around the panes, the only ones drawn: [left, right) × [top, bottom). */
interface MapArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Bytes per pixel, and where red, green and alpha sit in them. */
const RGBA = 4;
const RED = 0;
const GREEN = 1;
const ALPHA = 3;
/** A pixel is sampled at its centre; the edge is antialiased across one map pixel either side of it. */
const PIXEL_CENTRE = 0.5;
const MID = 128;
const HALF_RANGE = 127;
const OPAQUE = 255;
/** The thinnest bending edge, in px: a crisp rim. */
const MIN_DEPTH = 1.5;
/** How much of its depth a pane's glass gives up under a full press: it flattens, as a drop does. */
const PRESS_FLATTEN = 0.55;
/** The slope is read this share of the bevel to each side. */
const SLOPE_WINDOW_SHARE = 0.25;

/** How much a point at `inside` px from the edge bends: 1 at the edge, easing to 0 at `depth`. */
export function bevel(inside: number, depth: number): number {
  if (depth <= 0 || inside >= depth) return 0;
  const t = 1 - Math.max(inside, 0) / depth;
  // A quarter circle: steep at the rim, flat towards the middle, as a thick lens edge is.
  return 1 - Math.sqrt(1 - t * t);
}

/**
 * How far in from the edge the glass bends, in px, for a depth of 0–1: that share of the smallest
 * pane's half, so a button and a panel agree. At 0 only a thin rim bends; at 1 it bends to the middle;
 * past 1 the bend runs on past the middle, so no spot is flat.
 */
export function bendDepth(panes: readonly GlassPane[], share: number): number {
  const half = Math.min(...panes.map((pane) => Math.min(pane.width, pane.height) / 2));
  if (!Number.isFinite(half)) return MIN_DEPTH;
  return Math.max(MIN_DEPTH, Math.max(share, 0) * half);
}

/**
 * Draws the lens of a sheet of panes, its shape in the alpha. The field is measured once per map
 * pixel, and only around the panes; the lens's slope and the outline (lib/liquid-outline) are read
 * from those same measures.
 */
export function glassMaps(
  panes: readonly GlassPane[],
  options: GlassFieldOptions,
): GlassMaps {
  const { scale, merge, depth } = options;
  const sheetWidth = Math.max(1, Math.round(options.width * scale));
  const sheetHeight = Math.max(1, Math.round(options.height * scale));
  const step = 1 / scale;
  const reach = depth;
  // The slope is read across a wide window: where two edges meet in a thin neck their slopes cancel
  // there, so the bend fades to nothing on the neck's crest instead of flipping into a seam.
  const window = Math.max(1, Math.round(depth * SLOPE_WINDOW_SHARE * scale));
  const area = paneBounds(panes, merge + 2 * step, scale, sheetWidth, sheetHeight);
  if (area.right <= area.left || area.bottom <= area.top) {
    return {
      width: 1,
      height: 1,
      left: 0,
      top: 0,
      scale,
      lens: new Uint8ClampedArray(RGBA),
    };
  }
  const width = area.right - area.left;
  const height = area.bottom - area.top;
  const lens = new Uint8ClampedArray(width * height * RGBA);
  const distance = new Float32Array(width * height).fill(Number.POSITIVE_INFINITY);
  /** A sheet pixel's place in the area's own arrays. */
  const index = (col: number, row: number) =>
    (row - area.top) * width + (col - area.left);

  for (let row = area.top; row < area.bottom; row++) {
    for (let col = area.left; col < area.right; col++) {
      const value = sheetDistance(
        (col + PIXEL_CENTRE) * step,
        (row + PIXEL_CENTRE) * step,
        panes,
        merge,
      );
      distance[index(col, row)] = value;
      const pixel = index(col, row) * RGBA;
      const cover = Math.round(clamp01(PIXEL_CENTRE - value * scale) * OPAQUE);
      // The lens image carries the glass's shape in its alpha too, so the one picture is both the
      // filter's lens and the surface's mask.
      lens[pixel + RED] = MID;
      lens[pixel + GREEN] = MID;
      lens[pixel + ALPHA] = cover;
    }
  }
  const at = (col: number, row: number) =>
    distance[
      index(
        Math.min(Math.max(col, area.left), area.right - 1),
        Math.min(Math.max(row, area.top), area.bottom - 1),
      )
    ] ?? 0;
  // A pressed pane flattens, and only its own glass: each point takes the press of the pane nearest it.
  const pressed = panes.some((pane) => (pane.press ?? 0) > 0);
  const flattening = (col: number, row: number) => {
    const px = (col + PIXEL_CENTRE) * step;
    const py = (row + PIXEL_CENTRE) * step;
    let nearest = Number.POSITIVE_INFINITY;
    let press = 0;
    for (const pane of panes) {
      const distance = paneDistance(px, py, pane);
      if (distance < nearest) {
        nearest = distance;
        press = pane.press ?? 0;
      }
    }
    return 1 - PRESS_FLATTEN * press;
  };
  for (let row = area.top; row < area.bottom; row++) {
    for (let col = area.left; col < area.right; col++) {
      const inside = -at(col, row);
      if (inside < -step || inside > reach) continue;
      const slopeX = gap(at(col + window, row), at(col - window, row), reach);
      const slopeY = gap(at(col, row + window), at(col, row - window), reach);
      const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY);
      // The outward normal: where the glass looks past its edge.
      const nx = slopeX / (length || 1);
      const ny = slopeY / (length || 1);
      const steepness = Math.min((length * scale) / (2 * window), 1);
      const bend =
        bevel(inside, pressed ? depth * flattening(col, row) : depth) * steepness;
      const pixel = index(col, row) * RGBA;
      lens[pixel + RED] = Math.round(MID + nx * bend * HALF_RANGE);
      lens[pixel + GREEN] = Math.round(MID + ny * bend * HALF_RANGE);
    }
  }
  return { width, height, left: area.left, top: area.top, scale, lens };
}

/** The difference of two measures, with "far outside" (not measured) counted as just past the reach. */
function gap(ahead: number, behind: number, reach: number): number {
  const far = reach + 1;
  return Math.min(ahead, far) - Math.min(behind, far);
}

/** The map pixels around every pane, `margin` px wider on each side, inside the map. */
function paneBounds(
  panes: readonly GlassPane[],
  margin: number,
  scale: number,
  width: number,
  height: number,
): MapArea {
  const edge = (value: number, size: number) =>
    Math.min(Math.max(Math.round(value * scale), 0), size);
  // A stretched pane reaches past its box by its stretch.
  const reach = (pane: GlassPane) =>
    Math.abs(pane.stretch?.amount ?? 0) * Math.max(pane.width, pane.height);
  return {
    left: edge(Math.min(...panes.map((pane) => pane.x - reach(pane))) - margin, width),
    top: edge(Math.min(...panes.map((pane) => pane.y - reach(pane))) - margin, height),
    right: edge(
      Math.max(...panes.map((pane) => pane.x + pane.width + reach(pane))) + margin,
      width,
    ),
    bottom: edge(
      Math.max(...panes.map((pane) => pane.y + pane.height + reach(pane))) + margin,
      height,
    ),
  };
}

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}
