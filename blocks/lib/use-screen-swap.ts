/**
 * useScreenSwap: one screen gives way to the next where it stood, the way a phone pushes a page:
 * the old one drifts aside, blurring out, while the new one comes in from the other side. React
 * drops the old screen at once, so the hook keeps what it drew (the very nodes, typed text and
 * all) in a layer of its own until it has left. The styles move both by `data-way`.
 * Docs: https://airflib.com/docs/lib#use-screen-swap
 */
"use client";

import {
  type AnimationEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { useReducedMotion } from "./use-reduced-motion";

// ── Types ─────────────────────────────────

/** Which way the screens move: on to a later one, or back to an earlier one. */
export type ScreenSwapWay = "forward" | "back";

export interface ScreenSwap<Arriving extends HTMLElement> {
  /**
   * The way the current screen is coming in; `null` for the first one, which was simply there,
   * and for one that has arrived (see `arrived`).
   */
  way: ScreenSwapWay | null;
  /**
   * Goes on the current screen's `onAnimationEnd`: a screen comes in once, so a part that appears
   * on it later (a button that unfolds) does not play the arrival again.
   */
  arrived: (event: AnimationEvent) => void;
  /** Goes on the current screen's element, keyed by its screen so each is an element of its own. */
  arriving: RefObject<Arriving | null>;
  /**
   * Goes on an empty layer over the screens (`inert`, hidden from screen readers): the leaving
   * screen is put in it, and it carries `data-way` while that one leaves.
   */
  leaving: RefObject<HTMLDivElement | null>;
  /** Call when the layer's own animation ends: the screen that left is thrown away. */
  clear: () => void;
}

// ── Hook ──────────────────────────────────

/** `order` lists the screens from first to last: moving to a later one is "forward". */
export function useScreenSwap<Screen extends string, Arriving extends HTMLElement>(
  screen: Screen,
  order: readonly Screen[],
): ScreenSwap<Arriving> {
  const reduced = useReducedMotion();
  const [seen, setSeen] = useState<{
    screen: Screen;
    way: ScreenSwapWay | null;
    arrived: boolean;
  }>({ screen, way: null, arrived: true });
  // Known as the new screen is first drawn, so it starts from the right side.
  if (seen.screen !== screen) {
    const forward = order.indexOf(screen) > order.indexOf(seen.screen);
    setSeen({ screen, way: forward ? "forward" : "back", arrived: false });
  }
  const { way } = seen;

  const arriving = useRef<Arriving>(null);
  const leaving = useRef<HTMLDivElement>(null);
  const drawn = useRef<Arriving | null>(null);

  useLayoutEffect(() => {
    const old = drawn.current;
    const layer = leaving.current;
    drawn.current = arriving.current;
    if (old === null || layer === null || old === arriving.current) return;
    // Reduced motion, or a browser that cannot settle animations: the old screen simply goes.
    if (way === null || reduced || !("getAnimations" in old)) return;

    // The new screen owns the ids now; the old one is only a picture of itself.
    for (const part of [old, ...old.querySelectorAll("[id]")]) part.removeAttribute("id");
    layer.replaceChildren(old);
    // Put back in the page, its parts would play their entrances again: they are already there.
    // One that never ends (a spinner) cannot be finished: it stands still while it leaves.
    for (const animation of old.getAnimations({ subtree: true })) {
      // One started by a script (a spinner being redrawn as a check) simply carries on.
      if (!("animationName" in animation)) continue;
      const endless = animation.effect?.getComputedTiming().endTime === Infinity;
      if (endless) animation.pause();
      else animation.finish();
    }
    // The layer's own animation starts over, even while an earlier screen is still leaving.
    layer.removeAttribute("data-way");
    layer.getBoundingClientRect();
    layer.setAttribute("data-way", way);
  }, [screen, way, reduced]);

  const clear = () => {
    leaving.current?.removeAttribute("data-way");
    leaving.current?.replaceChildren();
  };

  const arrived = (event: AnimationEvent) => {
    // Its own animation, not one of a part inside it.
    if (event.target === event.currentTarget) setSeen({ ...seen, arrived: true });
  };

  return { way: seen.arrived ? null : way, arrived, arriving, leaving, clear };
}
