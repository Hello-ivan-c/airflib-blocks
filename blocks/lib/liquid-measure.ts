/**
 * liquidMeasure: where a sheet of glass and its panes are on the page, in the sheet's own CSS
 * px, and how finely to draw them. A scaled ancestor (a card shrunk to fit, a zoom animation)
 * changes only how many screen px each CSS px takes, so it is divided out.
 * Docs: https://airflib.com/docs/lib#liquid-measure
 */
import type { GlassPane } from "./liquid-shape";

/** Map pixels per CSS px, at most: a phone's screen. */
const MAX_SCALE = 2;
const PERCENT = 100;
/** The most map pixels per drawing; a larger sheet is drawn coarser, which its soft maps allow. */
const MAX_MAP_PIXELS = 240_000;

/** A pane where it is drawn now, inside the sheet, with its own corner radius. */
export function paneIn(pane: HTMLElement, sheet: DOMRect, zoom: number): GlassPane {
  const rect = pane.getBoundingClientRect();
  const corner = getComputedStyle(pane).borderTopLeftRadius;
  const radius = cornerPx(corner, rect.width / zoom, rect.height / zoom);
  return {
    x: (rect.left - sheet.left) / zoom,
    y: (rect.top - sheet.top) / zoom,
    width: rect.width / zoom,
    height: rect.height / zoom,
    radius,
  };
}

/** A computed corner in px. Percentages stay percentages there: of the shorter side, as a pill's. */
export function cornerPx(corner: string, width: number, height: number): number {
  const value = Number.parseFloat(corner) || 0;
  return corner.endsWith("%") ? (value / PERCENT) * Math.min(width, height) : value;
}

export function mapScale(width: number, height: number): number {
  const wanted = Math.min(window.devicePixelRatio || 1, MAX_SCALE);
  return Math.min(wanted, Math.sqrt(MAX_MAP_PIXELS / (width * height)));
}
