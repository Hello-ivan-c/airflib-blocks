/**
 * liquidShape: the shape of a sheet of glass. Panes are rounded rectangles, stretched as they
 * move (lib/liquid-motion); their distance fields are joined with a smooth minimum, so two panes
 * brought close grow a neck between them that thickens as they near, the way two drops of water meet.
 * Docs: https://airflib.com/docs/lib#liquid-shape
 */

/** Below this the smooth minimum is a plain minimum: no neck at all. */
const MIN_BLEND = 0.001;
/** A polynomial smooth minimum joins two fields when they are closer than half its width. */
const BLEND_PER_MERGE = 2;
/** The polynomial smooth minimum's own constant: how deep its join dips at the middle. */
const SMOOTH_DIP = 4;
/** A stretched pane thins across by this share of its stretch, so it keeps its volume. */
export const SQUEEZE = 0.5;

/** One pane of glass, in CSS px from the sheet's top-left corner. */
export interface GlassPane {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Corner radius; more than half the shorter side makes a pill. */
  radius: number;
  /**
   * How the glass gives as it moves (lib/liquid-motion): stretched by `amount` (a share of its
   * size) along the unit direction (x, y), thinner across; a negative amount squashes it. The pane
   * itself never turns.
   */
  stretch?: { x: number; y: number; amount: number } | undefined;
  /** 0–1: how hard the pane is pressed (lib/liquid-motion); its glass flattens by as much. */
  press?: number | undefined;
}

/** Signed distance from a point to a rounded rectangle: negative inside. */
export function paneDistance(px: number, py: number, pane: GlassPane): number {
  const halfW = pane.width / 2;
  const halfH = pane.height / 2;
  const radius = Math.min(pane.radius, halfW, halfH);
  let dx = px - (pane.x + halfW);
  let dy = py - (pane.y + halfH);
  let shrink = 1;
  const { stretch } = pane;
  if (stretch && stretch.amount !== 0) {
    // Measure in the unstretched pane: undo the stretch along (x, y) and the thinning across it.
    const along = 1 + stretch.amount;
    const across = 1 - SQUEEZE * stretch.amount;
    const onAxis = dx * stretch.x + dy * stretch.y;
    const offAxis = -dx * stretch.y + dy * stretch.x;
    const backAlong = onAxis / along;
    const backAcross = offAxis / across;
    dx = backAlong * stretch.x - backAcross * stretch.y;
    dy = backAlong * stretch.y + backAcross * stretch.x;
    shrink = Math.min(along, across);
  }
  const qx = Math.abs(dx) - (halfW - radius);
  const qy = Math.abs(dy) - (halfH - radius);
  // Math.hypot is several times slower than this, and this runs for every pixel.
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return (Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - radius) * shrink;
}

/** Joins two distances smoothly: a neck forms when the shapes are closer than `blend / 2`. */
export function smoothMin(first: number, second: number, blend: number): number {
  if (blend < MIN_BLEND) return Math.min(first, second);
  const overlap = Math.max(blend - Math.abs(first - second), 0) / blend;
  return Math.min(first, second) - (overlap * overlap * blend) / SMOOTH_DIP;
}

/** Distance from a point to the whole sheet: every pane, joined. */
export function sheetDistance(
  px: number,
  py: number,
  panes: readonly GlassPane[],
  merge: number,
): number {
  const blend = merge * BLEND_PER_MERGE;
  let distance = Number.POSITIVE_INFINITY;
  for (const pane of panes) {
    const next = paneDistance(px, py, pane);
    distance =
      distance === Number.POSITIVE_INFINITY ? next : smoothMin(distance, next, blend);
  }
  return distance;
}
