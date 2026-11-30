/**
 * useHoldSound: one sound when an element is pressed and another when it is let go, wherever the
 * pointer is lifted. Only the primary button or a finger. Takes `useSound` play functions, so it
 * sounds whatever lib/use-sound plays.
 * Docs: https://airflib.com/docs/lib#use-hold-sound
 */
"use client";

import { type RefObject, useEffect } from "react";

export interface HoldSoundOptions {
  /** Plays on the press: a `useSound(…)` play function. */
  press: () => void;
  /** Plays on the release, wherever the pointer is lifted. */
  release: () => void;
  /** Only a press inside an element matching this selector counts. @default the whole element */
  within?: string | undefined;
}

export function useHoldSound(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  { press, release, within }: HoldSoundOptions,
): void {
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return undefined;
    let held = false;
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (
        within !== undefined &&
        !(event.target instanceof Element && event.target.closest(within))
      ) {
        return;
      }
      held = true;
      press();
    };
    const up = () => {
      if (!held) return;
      held = false;
      release();
    };
    element.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [ref, enabled, within, press, release]);
}
