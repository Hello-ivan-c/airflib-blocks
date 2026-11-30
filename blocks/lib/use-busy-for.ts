/**
 * useBusyFor: busy for a set time after `start`, as while something flies: `isBusy` reads it inside
 * event handlers, and nothing is drawn again when it ends. The timer goes with the component.
 * Docs: https://airflib.com/docs/lib#use-busy-for
 */
"use client";

import { useEffect, useRef } from "react";

export function useBusyFor(): { isBusy: () => boolean; start: (ms: number) => void } {
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  return {
    isBusy: () => timer.current !== null,
    start: (ms) => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        timer.current = null;
      }, ms);
    },
  };
}
