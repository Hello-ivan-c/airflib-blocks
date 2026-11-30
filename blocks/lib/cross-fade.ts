/**
 * Cross-fade: one part fades out while another fades in where it stood, as a search bar gives way
 * to the fields card of the screen it opens. Both take the same time, nothing moves, so the swap
 * reads as one card, never a jump. The arriving part reads the time from its `--<prefix>-cross-fade`.
 * Docs: https://airflib.com/docs/lib#cross-fade
 */

import type { CSSProperties } from "react";

import type { CSSVariables } from "./css-variables";

/** How long both parts take. */
export const CROSS_FADE_MS = 240;

/** The leaving part's style once replaced: faded out, and letting presses through. */
export const FADED_OUT: CSSProperties = {
  opacity: 0,
  pointerEvents: "none",
  transition: `opacity ${String(CROSS_FADE_MS)}ms ease`,
};

/** The arriving part's fade, as its own token: `--<prefix>-cross-fade`. */
export function crossFadeIn(prefix: string): CSSVariables {
  return { [`--${prefix}-cross-fade`]: `${String(CROSS_FADE_MS)}ms` };
}
