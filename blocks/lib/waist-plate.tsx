/**
 * WaistPlate: the painted plate of a card with a waist (lib/waist-cut): a surface, inside it the
 * element that is cut, inside that the paint. The cut element has no size and stands at the
 * surface's trailing edge, half way down, so the notch stays there whatever size the card takes.
 * Each block styles, under its own prefix, `__surface` (absolute over the card; a flex box that
 * centres at its end), `__cut` (no size, not positioned) and `__plate` (absolute, inset 0: the fill
 * and the corners). What stands on the plate is never clipped.
 * Docs: https://airflib.com/docs/lib#waist-plate
 */
"use client";

import type { Ref } from "react";

export function WaistPlate({
  prefix,
  cutRef,
}: {
  prefix: string;
  /** The element lib/waist-cut's `paintWaist` cuts. */
  cutRef: Ref<HTMLSpanElement>;
}) {
  return (
    <span className={`${prefix}__surface`} aria-hidden="true">
      <span ref={cutRef} className={`${prefix}__cut`}>
        <span className={`${prefix}__plate`} />
      </span>
    </span>
  );
}
