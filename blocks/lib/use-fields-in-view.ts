/**
 * useFieldsInView: which field of a two-field search stands in view. One place, always the first.
 * Steps, the searched one, but a fullscreen screen lands as the bar it opens from, in the shape it
 * stands in (lib/use-bar-shape: two lines, part folded, or the pill), and only once it covers that
 * bar goes on to its own fields; put away, it takes the bar's shape back as it dissolves. So the icon, the words and the card travel as one, never in two places.
 * What stands beside that one field (a close button) waits until the card has folded to it, and
 * parts from it then; put away, the two run back into one first, and only then does it unfold.
 * Docs: https://airflib.com/docs/lib#use-fields-in-view
 */
"use client";

import { useState } from "react";

import { CROSS_FADE_MS } from "./cross-fade";
import type { BarShape } from "./use-bar-shape";
import { useLaggedValue } from "./use-lagged-value";
import { useReducedMotion } from "./use-reduced-motion";

/** The other field has folded away by then, to a px or two: the card may now give up width. */
const FOLDED_MS = 280;
/** Put away, a field that had parted from its cross runs back into one before anything unfolds. */
const REJOIN_MS = 170;

interface FieldsInViewOptions {
  fieldCount: "one" | "two" | "steps";
  /** It lands on the bar it opens from (fullscreen), rather than travelling in (a sheet). */
  lands: boolean;
  open: boolean;
  /** The field being searched. */
  active: string;
  /** The bar it lands on. */
  bar: BarShape;
  /** The one field parts into itself and a close button. */
  parts: boolean;
}

export function useFieldsInView({
  fieldCount,
  lands,
  open,
  active,
  bar,
  parts,
}: FieldsInViewOptions): {
  /** One place is searched. */
  single: boolean;
  /** One field is searched at a time. */
  oneLine: boolean;
  /** The one field in view; undefined while both are. */
  only: string | undefined;
  /** That field stands alone: the other has finished folding away. */
  alone: boolean;
  /** It stands as that bar: while it fades in over it, and from being put away. */
  landing: BarShape | undefined;
  /** Put away with its button parted: it dissolves only once they are one again. */
  rejoins: boolean;
} {
  const [covered] = useLaggedValue(open, CROSS_FADE_MS);
  const single = fieldCount === "one";
  const oneLine = fieldCount !== "two";
  const [, justPutAway] = useLaggedValue(open, useReducedMotion() ? 0 : REJOIN_MS);
  const [parted, setParted] = useState(false);
  const rejoins = !open && parted;
  const asBar = !single && lands && !(open && covered) && !(rejoins && justPutAway);
  const oneInView = asBar ? bar.pill : oneLine;
  const [folded] = useLaggedValue(oneInView, useReducedMotion() ? 0 : FOLDED_MS);
  const alone = oneLine && !asBar && oneInView && folded;
  // Remembered from while it was open: closing is what it is needed for.
  if (open && parted !== (parts && lands && alone)) setParted(parts && lands && alone);
  return {
    single,
    oneLine,
    only: oneInView ? active : undefined,
    alone,
    landing: asBar ? bar : undefined,
    rejoins,
  };
}
