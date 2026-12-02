/**
 * Input's outline: a fieldset, so its top line opens where the risen label sits (the legend holds the
 * label's words, unseen, at the risen size). Where the line parts it ends round, as a drawn line
 * does: half a dot the line's width at each end of the gap, set on the line itself, down the
 * corner's curve when the gap begins there.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

// ── Constants ─────────────────────────────

const PREFIX = "input";
/** The gap's height where the line is straight: the stylesheet's own, when nothing is measured. */
const GAP_TALL_PX = 10;
/** Kept clear under the line's end, so the gap cuts it on its side and never from below. */
const GAP_CLEAR_PX = 1;
/** Well past the outline on every side: the cut takes the gap away and nothing else. */
const FAR_PX = 9999;

// ── Part ──────────────────────────────────

interface InputOutlineProps {
  /** The label's words (and its required star), as the gap must fit them. */
  children: ReactNode;
}

export function InputOutline({ children }: InputOutlineProps) {
  const outlineRef = useRef<HTMLFieldSetElement>(null);
  const notchRef = useRef<HTMLLegendElement>(null);

  useLayoutEffect(() => {
    const outline = outlineRef.current;
    const notch = notchRef.current;
    if (!outline || !notch) return;
    const place = () => {
      const style = getComputedStyle(outline);
      const edge = Number.parseFloat(style.borderTopWidth) || 0;
      // The line runs through the middle of the gap: the box it rounds starts there. A radius
      // larger than half that box is drawn as half of it.
      const drawn = outline.offsetHeight - notch.offsetHeight / 2;
      const radius = Math.min(
        Number.parseFloat(style.borderTopLeftRadius) || 0,
        drawn / 2,
        outline.offsetWidth / 2,
      );
      // Layout pixels from the outline's outer edges, as the field draws them, whatever scale it is
      // shown at (the legend's offset is from inside the line).
      const start = notch.offsetLeft + edge;
      const end = outline.offsetWidth - start - notch.offsetWidth;
      const startDrop = drop(start, radius, edge);
      const endDrop = drop(end, radius, edge);
      notch.style.setProperty(`--${PREFIX}-cap-start-drop`, `${String(startDrop)}px`);
      notch.style.setProperty(`--${PREFIX}-cap-end-drop`, `${String(endDrop)}px`);
      // Down a round corner the line dips under a gap of the usual height, which would cut it from
      // below, to a point. The gap grows to reach past the line's end, the line still through
      // its middle.
      const deep = Math.ceil(Math.max(startDrop, endDrop) + edge + GAP_CLEAR_PX);
      const tall = Math.max(GAP_TALL_PX, 2 * deep);
      outline.style.setProperty(`--${PREFIX}-notch-tall`, `${String(tall)}px`);
      // A fieldset's own gap is not the same in every browser: Safari cuts only the strip of the
      // straight line, so the corner's curve would show on under the label. The outline is cut
      // to the gap itself, between the two round ends, the same everywhere.
      const from = start + edge / 2;
      const to = start + notch.offsetWidth - edge / 2;
      outline.style.clipPath = to > from ? gapCut(from, to, tall) : "";
    };
    place();
    if (typeof ResizeObserver === "undefined") return undefined;
    // The gap opens as the label rises and changes with its words and the field's width.
    const resize = new ResizeObserver(place);
    resize.observe(notch);
    resize.observe(outline);
    return () => {
      resize.disconnect();
    };
  }, []);

  return (
    <fieldset ref={outlineRef} className={`${PREFIX}__outline`} aria-hidden="true">
      <legend ref={notchRef} className={`${PREFIX}__notch`}>
        <span>{children}</span>
      </legend>
    </fieldset>
  );
}

/**
 * How far below the straight top line the middle of the stroke is, `inset` from the outline's outer
 * edge: nothing along the straight, more down the corner's curve.
 */
function drop(inset: number, radius: number, edge: number): number {
  const along = radius - inset;
  if (along <= 0) return 0;
  const middle = radius - edge / 2;
  return middle - Math.sqrt(Math.max(middle * middle - along * along, 0));
}

/** Everything but the gap: a box well past the outline, less the gap from its top down to `tall`. */
function gapCut(from: number, to: number, tall: number): string {
  const far = String(FAR_PX);
  const everything = `M-${far} -${far}H${far}V${far}H-${far}Z`;
  const gap = `M${String(from)} -${far}H${String(to)}V${String(tall)}H${String(from)}Z`;
  return `path(evenodd, "${everything} ${gap}")`;
}
