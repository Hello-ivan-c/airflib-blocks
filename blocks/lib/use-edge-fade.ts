/**
 * useEdgeFade: text longer than its field fades out at the side it runs on past, never cut or ended
 * in "…". The input carries `data-more-start` / `data-more-end` while there is more text that way,
 * and the block's CSS fades that edge by a mask, so it works on any background. Measured on
 * whatever scrolls the text, and again whenever the text or its drawing (a password's dots or
 * letters) changes.
 * Docs: https://airflib.com/docs/lib#use-edge-fade
 */
"use client";

import { type RefObject, useLayoutEffect } from "react";

/** The caret moving scrolls the text without changing it: arrows, a press, a selection. */
const SCROLLING_EVENTS = [
  "scroll",
  "input",
  "keyup",
  "pointerup",
  "focus",
  "blur",
] as const;

/** `value` and `type` are what the input shows: a change of either is measured again. */
export function useEdgeFade(
  inputRef: RefObject<HTMLInputElement | null>,
  value: string,
  type: string | undefined,
): void {
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return undefined;
    const measure = () => {
      measureEdges(input);
    };
    for (const name of SCROLLING_EVENTS) input.addEventListener(name, measure);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(input);
    return () => {
      for (const name of SCROLLING_EVENTS) input.removeEventListener(name, measure);
      observer?.disconnect();
    };
  }, [inputRef]);

  // A value set from outside, or the other drawing, scrolls nothing and fires none of those.
  useLayoutEffect(() => {
    if (inputRef.current) measureEdges(inputRef.current);
  }, [inputRef, value, type]);
}

/** Marks the input's ends that have more text past them. */
function measureEdges(input: HTMLInputElement): void {
  const hidden = input.scrollWidth - input.clientWidth;
  // `scrollLeft` is negative right to left; its size is how far from the start it is.
  const scrolled = Math.abs(input.scrollLeft);
  input.toggleAttribute("data-more-start", hidden > 1 && scrolled > 1);
  input.toggleAttribute("data-more-end", hidden > 1 && scrolled < hidden - 1);
}
