/**
 * useUnfoldFrom: an element that opens out of another one and folds back into it, with focus
 * following. On each change of `open` it first writes where `from` stands (lib/open-from) and
 * lets the browser take that in, then sets `data-open` on the opener, so its CSS glides from
 * exactly there. Opening, focus moves into `focusTarget` when it was somewhere on the page;
 * folding, focus anywhere inside goes back where it was. The first render only sets `data-open`,
 * with no glide: render it yourself too, so what stands open shows before hydration.
 * Docs: https://airflib.com/docs/lib#use-unfold-from
 */
"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";

import { writeOpenFrom } from "./open-from";

interface UseUnfoldFromOptions {
  /** The block's class prefix: the pose is written as `--<prefix>-from-*`. */
  prefix: string;
  /** The element that opens; it gets `data-open`. */
  opener: RefObject<HTMLElement | null>;
  /** Where focus goes as it opens. */
  focusTarget: RefObject<HTMLElement | null>;
  /** The element it opens out of; leave out to simply stand open. */
  from: RefObject<HTMLElement | null> | undefined;
  open: boolean;
}

export function useUnfoldFrom({
  prefix,
  opener,
  focusTarget,
  from,
  open,
}: UseUnfoldFromOptions): void {
  const wasOpen = useRef<boolean | null>(null);
  const returnFocus = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const root = opener.current;
    if (!root || wasOpen.current === open) return;
    const first = wasOpen.current === null;
    wasOpen.current = open;
    writeOpenFrom(prefix, root, from?.current ?? null);
    // Reading the layout makes the browser take the pose in before `data-open` changes it.
    root.getBoundingClientRect();
    root.toggleAttribute("data-open", open);
    if (first) return;

    if (open) {
      returnFocus.current = document.activeElement;
      if (returnFocus.current !== document.body) {
        focusTarget.current?.focus({ preventScroll: true });
      }
    } else if (
      returnFocus.current instanceof HTMLElement &&
      root.contains(document.activeElement)
    ) {
      returnFocus.current.focus({ preventScroll: true });
    }
  }, [prefix, opener, focusTarget, from, open]);
}
