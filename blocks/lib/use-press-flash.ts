/**
 * usePressFlash: show a button pressed for a moment, then run what the press does. For a
 * keyboard shortcut that stands in for a tap: the button gets `data-pressed` (style it like
 * `:active`) so the shortcut reads as a press, then the action follows.
 * Docs: https://airflib.com/docs/lib#use-press-flash
 */
"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";

// ── Constants ─────────────────────────────

/** Long enough to be seen, short enough not to feel like a delay. */
const FLASH_MS = 110;

export function usePressFlash(
  button: RefObject<HTMLElement | null>,
): (action: () => void) => void {
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  return useCallback(
    (action) => {
      const element = button.current;
      element?.setAttribute("data-pressed", "");
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        element?.removeAttribute("data-pressed");
        timer.current = null;
        action();
      }, FLASH_MS);
    },
    [button],
  );
}
