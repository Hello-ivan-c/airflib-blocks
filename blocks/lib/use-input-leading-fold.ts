/**
 * useInputLeadingFold: what the room of Input's `leading` icon shows as the icon comes and goes.
 * An icon taken away lingers to fold its room shut, a new one folds in, and one there from the
 * first frame simply stands. Input writes what this returns as `data-leading` and
 * `data-leading-folding` on its root (the label and the outline follow the room) and as
 * `data-leaving` / `data-arriving` on the icon, and its CSS folds the room over `--input-footer`.
 * Told by whether there is an icon, not by the element, which is new on every render.
 * Docs: https://airflib.com/docs/lib#use-input-leading-fold
 */
"use client";

import { type ReactNode, useState } from "react";

import { useLaggedValue } from "./use-lagged-value";

/** How long an icon taken away stays to fold out: input.css's 320ms `--input-footer`, and a frame or two. */
const LEADING_FOLD_MS = 360;

export interface InputLeadingFold {
  /** Whether the icon's room is in the page: also while a removed icon folds away. */
  drawn: boolean;
  /** The icon to show: the one given, or the last one while it folds out. */
  icon: ReactNode;
  /** The room is folding open or shut: the label follows it frame by frame. */
  folding: boolean;
  leaving: boolean;
  arriving: boolean;
}

/** `present` is whether `leading` draws anything (`false`, `null` and `""` do not). */
export function useInputLeadingFold(
  leading: ReactNode,
  present: boolean,
): InputLeadingFold {
  const [wasPresent, folding] = useLaggedValue(present, LEADING_FOLD_MS);
  // The icon as it came in, kept to show while it folds out: taken when it comes (React's "store
  // what changed" pattern), not on every render, as the element is new each time.
  const [kept, setKept] = useState(leading);
  const [seen, setSeen] = useState(present);
  // Only an icon switched on folds in: one there from the first frame is simply there, or its
  // label would slide aside and back.
  const [arriving, setArriving] = useState(false);
  if (seen !== present) {
    setSeen(present);
    if (present) {
      setKept(leading);
      setArriving(true);
    }
  }
  return {
    drawn: present || wasPresent,
    icon: present ? leading : kept,
    folding,
    leaving: !present,
    arriving,
  };
}
