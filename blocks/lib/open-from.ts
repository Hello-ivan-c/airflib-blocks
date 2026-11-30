/**
 * openFrom: where an element stands, in the coordinates of another element that opens out of it.
 * The opener starts with the element's layout box, its transform and the perspective it is seen
 * through, so the hand-over is exact even for a tilted card, and the opener folds back the same
 * way. Layout boxes are read without transforms and corrected for any zoom on an ancestor.
 * Docs: https://airflib.com/docs/lib#open-from
 */

import { screenScale } from "./screen-scale";

export interface OpenFromPose {
  /** Centre of the element's layout box from the centre of the opener, in px. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The element's computed transform (`none` or a matrix). */
  transform: string;
  /** The perspective the element is seen through, from its parent: `none` or a length. */
  perspective: string;
  /** Where that perspective looks from, in the opener's coordinates: `<x>px <y>px`. */
  perspectiveOrigin: string;
}

/**
 * Writes the pose of `from` as `--<prefix>-from-*` custom properties on `opener` (or clears them
 * without `from`), for CSS that glides between the opener's own place and that pose. The scale is
 * `from`'s width over `--<prefix>-card-width`: how much smaller a card of the opener is folded.
 */
export function writeOpenFrom(
  prefix: string,
  opener: HTMLElement | null,
  from: HTMLElement | null,
): void {
  if (!opener) return;
  const pose = openFromPose(opener, from);
  const names = [
    "x",
    "y",
    "width",
    "height",
    "transform",
    "scale",
    "scale-y",
    "perspective",
    "perspective-origin",
  ];
  if (pose === undefined) {
    for (const name of names) opener.style.removeProperty(`--${prefix}-from-${name}`);
    return;
  }
  const style = getComputedStyle(opener);
  const cardWidth = Number.parseFloat(style.getPropertyValue(`--${prefix}-card-width`));
  const cardHeight = Number.parseFloat(style.getPropertyValue(`--${prefix}-card-height`));
  const values = [
    `${String(pose.x)}px`,
    `${String(pose.y)}px`,
    `${String(pose.width)}px`,
    `${String(pose.height)}px`,
    // A transform list cannot hold `none`, and this one follows a translate.
    pose.transform === "none" ? "translate(0)" : pose.transform,
    String(cardWidth > 0 ? pose.width / cardWidth : 1),
    String(cardHeight > 0 ? pose.height / cardHeight : 1),
    pose.perspective,
    pose.perspectiveOrigin,
  ];
  for (const [position, name] of names.entries()) {
    opener.style.setProperty(`--${prefix}-from-${name}`, values[position] ?? "");
  }
}

/** The pose of `from` as seen from `opener`, or undefined while either is not mounted. */
export function openFromPose(
  opener: HTMLElement | null,
  from: HTMLElement | null,
): OpenFromPose | undefined {
  const parent = from?.offsetParent;
  if (!opener || !from || !(parent instanceof HTMLElement)) return undefined;

  const openerRect = opener.getBoundingClientRect();
  const parentRect = parent.getBoundingClientRect();
  // Client rects carry any scale on an ancestor; offsets do not. Undo it on the rects.
  const zoom = screenScale(opener);
  const parentLeft = (parentRect.left - openerRect.left) / zoom;
  const parentTop = (parentRect.top - openerRect.top) / zoom;

  const width = from.offsetWidth;
  const height = from.offsetHeight;
  const parentStyle = getComputedStyle(parent);
  const [originX = 0, originY = 0] = parentStyle.perspectiveOrigin
    .split(" ")
    .map(Number.parseFloat);

  return {
    x: parentLeft + from.offsetLeft + width / 2 - opener.offsetWidth / 2,
    y: parentTop + from.offsetTop + height / 2 - opener.offsetHeight / 2,
    width,
    height,
    transform: getComputedStyle(from).transform,
    perspective: parentStyle.perspective,
    perspectiveOrigin: `${String(parentLeft + originX)}px ${String(parentTop + originY)}px`,
  };
}
