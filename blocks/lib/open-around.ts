/**
 * openAround: lines a panel up with an element it belongs to, such as a screen with its search bar:
 * as wide as the element plus a gutter on each side, centred on it. It also writes how far down the
 * container the element starts, which is where a screen that grows out of it starts, and where it
 * folds back to. How tall the panel is, and where it starts, is the block's own CSS.
 * Docs: https://airflib.com/docs/lib#open-around
 */
"use client";

import { type RefObject, useLayoutEffect } from "react";

import { openFromPose } from "./open-from";

const NAMES = ["panel-left", "panel-width", "from-top"] as const;

/**
 * Writes `--<prefix>-panel-{left,width}` and `--<prefix>-from-top` (px) on
 * `container`, or clears them without `from`, so the panel falls back to the container's width.
 */
export function writeOpenAround(
  prefix: string,
  container: HTMLElement | null,
  from: HTMLElement | null,
  gutterPx: number,
): void {
  if (!container) return;
  const pose = openFromPose(container, from);
  if (!pose) {
    for (const name of NAMES) container.style.removeProperty(`--${prefix}-${name}`);
    return;
  }

  const fromTop = container.offsetHeight / 2 + pose.y - pose.height / 2;
  const fromLeft = container.offsetWidth / 2 + pose.x - pose.width / 2;

  const values: Record<(typeof NAMES)[number], number> = {
    "panel-left": fromLeft - gutterPx,
    "panel-width": pose.width + gutterPx * 2,
    "from-top": fromTop,
  };
  for (const name of NAMES) {
    container.style.setProperty(`--${prefix}-${name}`, `${String(values[name])}px`);
  }
}

/**
 * Keeps the panel lined up with `from`, measured again whenever `remeasureKey` changes (say, on every
 * open and close), so it always comes from, and folds back into, where that element is now.
 */
export function useOpenAround(
  prefix: string,
  containerRef: RefObject<HTMLElement | null>,
  from: RefObject<HTMLElement | null> | undefined,
  gutterPx: number,
  remeasureKey: string,
): void {
  useLayoutEffect(() => {
    writeOpenAround(prefix, containerRef.current, from?.current ?? null, gutterPx);
  }, [prefix, containerRef, from, gutterPx, remeasureKey]);
}
