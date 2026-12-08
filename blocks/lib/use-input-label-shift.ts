/**
 * useInputLabelShift: how far Input's text slot starts past the box's padding (past a `leading`
 * icon, a longer dial code), measured and written on the box as the custom property named by
 * `property` (Input's `--input-label-shift`, in px). The block's CSS opens the gap in the outline
 * there, over the rising label, and lays what lies over the text from the same place. Measured
 * from the start in either writing direction, and again whenever the slot's size changes.
 * Docs: https://airflib.com/docs/lib#use-input-label-shift
 */
"use client";

import { type RefObject, useLayoutEffect } from "react";

/** `enabled` is off for a label that does not rise: nothing is measured or written. */
export function useInputLabelShift(
  boxRef: RefObject<HTMLElement | null>,
  slotRef: RefObject<HTMLElement | null>,
  property: string,
  enabled: boolean,
): void {
  useLayoutEffect(() => {
    const box = boxRef.current;
    const slot = slotRef.current;
    if (!enabled || !box || !slot) return undefined;
    const measure = () => {
      const padding = Number.parseFloat(getComputedStyle(box).paddingInlineStart) || 0;
      const rtl = getComputedStyle(box).direction === "rtl";
      const start = rtl
        ? box.clientWidth - slot.offsetLeft - slot.offsetWidth
        : slot.offsetLeft;
      box.style.setProperty(property, `${String(Math.max(0, start - padding))}px`);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    // The slot narrows as what stands before it widens (a longer dial code), so its size tells.
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    return () => {
      observer.disconnect();
    };
  }, [boxRef, slotRef, property, enabled]);
}
