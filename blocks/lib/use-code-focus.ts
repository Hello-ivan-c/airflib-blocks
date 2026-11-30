/**
 * useCodeFocus: the focus of a row of code boxes: a box-sized place the block draws its caret in.
 * Typed on, deleted back or moved by the keys a box at a time, it slides to the next box with a
 * little inertia, running a touch past and back. Put by a press, filled or emptied at once, or shown
 * again, it is simply there. The slide is a Web Animation of `translate` alone, run by the
 * browser's compositor: work on the page (a key's render) never makes it stutter.
 * Docs: https://airflib.com/docs/lib#use-code-focus
 */
"use client";

import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";

import { useReducedMotion } from "./use-reduced-motion";

// ── Constants ─────────────────────────────

const GLIDE_MS = 280;
/** Off at once, a touch past the box and back: the weight of something that slides. */
const GLIDE_EASE = "cubic-bezier(0.3, 1.35, 0.5, 1)";
/** A move this soon after a press is the press's: the focus is put there, not flowed. */
const PRESS_MS = 250;

export interface CodeFocus {
  /** The next move is a press's. */
  landNext: () => void;
}

// ── Hook ──────────────────────────────────

export function useCodeFocus(
  row: RefObject<HTMLElement | null>,
  focus: RefObject<HTMLElement | null>,
  {
    index,
    length,
    shown,
  }: {
    index: number;
    length: number;
    /** Out of sight it never moves: it is where it should be when it shows again. */
    shown: boolean;
  },
): CodeFocus {
  const still = useReducedMotion();
  const pressedAt = useRef(-Infinity);
  const was = useRef<number | null>(null);
  const wasShown = useRef(shown);
  // Only its own slide is ever stopped, never the fade the block's CSS runs on it.
  const glide = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const element = focus.current;
    const cells = row.current?.querySelectorAll<HTMLElement>("[data-cell]");
    const box = cells?.[index];
    if (!element || !box) return;
    // Going out of sight, it stops where it is and fades there: a caret still catching up with
    // quick typing never flies across the row as it goes.
    if (!shown) {
      if (wasShown.current && glide.current) {
        const here = getComputedStyle(element).translate;
        glide.current.cancel();
        glide.current = null;
        element.style.translate = here;
      }
      was.current = index;
      wasShown.current = false;
      return;
    }
    const pressed = performance.now() - pressedAt.current < PRESS_MS;
    const glides =
      !still &&
      !pressed &&
      wasShown.current &&
      was.current !== null &&
      Math.abs(index - was.current) === 1;
    was.current = index;
    // Coming back into sight, it is simply where it belongs: it never flies in from where it hid.
    wasShown.current = true;
    pressedAt.current = -Infinity;
    // Where Web Animations are missing (an old browser, a test), it is simply there.
    const animates = typeof element.animate === "function";
    // Caught on its way, it goes on from where it is now.
    const from = getComputedStyle(element).translate;
    glide.current?.cancel();
    glide.current = null;
    const to = `${String(box.offsetLeft)}px ${String(box.offsetTop)}px`;
    element.style.inlineSize = `${String(box.offsetWidth)}px`;
    element.style.blockSize = `${String(box.offsetHeight)}px`;
    element.style.translate = to;
    if (!glides || !animates) return;
    glide.current = element.animate([{ translate: from }, { translate: to }], {
      duration: GLIDE_MS,
      easing: GLIDE_EASE,
    });
  }, [row, focus, index, length, still, shown]);
  return useMemo(
    () => ({
      landNext: () => {
        pressedAt.current = performance.now();
      },
    }),
    [],
  );
}
