/**
 * rowStep, tappedIndex: the geometry of a row of cards for lib/use-row-pan, read from the DOM as it
 * is laid out: how far one card travels to the next one's place, and which card a point is on.
 * Docs: https://airflib.com/docs/lib#row-step
 */

import { screenScale } from "./screen-scale";

export interface RowGeometry {
  /** Selector of a card slot: with the gap and the shrink, it gives the distance between centres. */
  slotSelector: string;
  /** Name of the CSS custom property holding the gap between cards (a px length). */
  gapVar: string;
  /** Name of the CSS custom property holding how much smaller a neighbour is drawn (0–1). */
  shrinkVar: string;
}

/** How far the card in the middle travels to the next one's place, in screen px, as a finger does. */
export function rowStep(
  row: HTMLElement | null,
  { slotSelector, gapVar, shrinkVar }: RowGeometry,
): number {
  const slot = row?.querySelector<HTMLElement>(slotSelector);
  if (!row || !slot) return 1;
  const style = getComputedStyle(row);
  const gap = Number.parseFloat(style.getPropertyValue(gapVar)) || 0;
  const shrink = Number.parseFloat(style.getPropertyValue(shrinkVar)) || 0;
  return Math.max((slot.offsetWidth * (1 - shrink / 2) + gap) * screenScale(row), 1);
}

/** The card at `clientX`, counted from `index`, the one in the middle. */
export function tappedIndex(
  row: HTMLElement,
  clientX: number,
  index: number,
  step: number,
): number {
  const { left, width } = row.getBoundingClientRect();
  return Math.round(index + (clientX - left - width / 2) / step);
}
