/**
 * useBarShape: the shape of the search bar a screen opens from, as it stands when the screen opens
 * and again when it is put away: how far it has folded, and so one line or two, how tall each, and
 * how far its waist is cut. The screen lands in that shape and moves on from it, so nothing plays
 * a fold that has already happened. Without a bar it is two whole lines.
 * Docs: https://airflib.com/docs/lib#use-bar-shape
 */
"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

/** Past half way the bar shows its pill rather than its two lines (lib/fold-band). */
const PILL_FROM = 0.5;
const LINES = 2;

export interface BarShape {
  /** It stands as the pill: one line. */
  pill: boolean;
  /** How tall each of its lines is, in px; undefined while it is two whole lines. */
  linePx: number | undefined;
  /** How far its waist is cut, 0–1. */
  waist: number;
}

const WHOLE: BarShape = { pill: false, linePx: undefined, waist: 1 };

export function useBarShape({
  prefix,
  rootRef,
  from,
  open,
}: {
  prefix: string;
  rootRef: RefObject<HTMLElement | null>;
  from: RefObject<HTMLElement | null> | undefined;
  /** Read each time this changes, before that frame is painted. */
  open: boolean;
}): BarShape {
  const [shape, setShape] = useState(WHOLE);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const bar = from?.current;
    const row = root
      ? Number.parseFloat(
          getComputedStyle(root).getPropertyValue(`--${prefix}-field-row`),
        )
      : 0;
    // The layout box: a press or a flick scales the bar, and that is not its shape.
    setShape(barShape(bar?.offsetHeight ?? 0, row));
  }, [prefix, rootRef, from, open]);

  return shape;
}

/** The shape of a bar `height` tall whose one line is `row` tall. Pure, so it is easy to test. */
export function barShape(height: number, row: number): BarShape {
  if (!(height > 0) || !(row > 0)) return WHOLE;
  const stands = Math.min(Math.max(height, row), row * LINES);
  // Measured in whole px: a whole bar may read a hair short of its two lines.
  if (stands > row * LINES - 1) return WHOLE;
  const folded = 1 - (stands - row) / row;
  const pill = folded >= PILL_FROM;
  return { pill, linePx: pill ? stands : stands / LINES, waist: 1 - folded };
}
