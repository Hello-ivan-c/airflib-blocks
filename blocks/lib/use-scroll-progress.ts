/**
 * useScrollProgress: maps scrollTop to 0…1 over `rangePx`, then calls `onProgress`.
 * Re-pins scrollTop after layout when a height scrub would feedback into scroll: only a move that
 * the layout change itself explains (scroll anchoring), never someone else's scroll.
 * Docs: https://airflib.com/docs/lib#use-scroll-progress
 */
"use client";

import { type RefObject, useEffect, useRef } from "react";

export interface UseScrollProgressOptions {
  /** Scroller to read. Omit for `window`. */
  scrollTarget?: RefObject<HTMLElement | null> | undefined;
  /** Distance in px for progress 0→1. */
  rangePx: number;
  /** Starting progress used for dedupe. @default 0 */
  initial?: number | undefined;
  /** Fired when progress changes. */
  onProgress?: ((progress: number) => void) | undefined;
}

/** Subscribe to a scroller; no React state — callers write DOM / refs themselves. */
export function useScrollProgress({
  scrollTarget,
  rangePx,
  initial = 0,
  onProgress,
}: UseScrollProgressOptions): void {
  const progressRef = useRef(initial);
  const onProgressRef = useRef(onProgress);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const element = scrollTarget?.current ?? null;
    const scroller: HTMLElement | Window = element ?? window;
    const range = Math.max(rangePx, 1);
    let ignore = false;
    let pinFrame = 0;

    const topNow = () => (element ? element.scrollTop : window.scrollY);
    const heightNow = () =>
      element ? element.scrollHeight : document.documentElement.scrollHeight;

    const publish = (next: number, top: number) => {
      const height = heightNow();
      progressRef.current = next;
      onProgressRef.current?.(next);
      if (pinFrame !== 0) cancelAnimationFrame(pinFrame);
      pinFrame = requestAnimationFrame(() => {
        pinFrame = 0;
        const moved = topNow() - top;
        const grew = heightNow() - height;
        // A scroll by hand or by script since then is theirs to keep; only the browser's anchoring
        // follows the layout change by exactly as much as it grew or shrank.
        if (moved === 0 || grew === 0 || Math.abs(moved - grew) > 1) return;
        ignore = true;
        if (element) element.scrollTop = top;
        else window.scrollTo(window.scrollX, top);
        ignore = false;
      });
    };

    const read = () => {
      if (ignore) return;
      const top = topNow();
      const next = Math.min(1, Math.max(0, top / range));
      if (next === progressRef.current) return;
      publish(next, top);
    };

    if (topNow() > 0) read();

    scroller.addEventListener("scroll", read, { passive: true });
    return () => {
      if (pinFrame !== 0) cancelAnimationFrame(pinFrame);
      scroller.removeEventListener("scroll", read);
    };
  }, [scrollTarget, rangePx]);
}
