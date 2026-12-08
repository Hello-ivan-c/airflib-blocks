/**
 * The public types of Hold to confirm.
 * Docs: https://airflib.com/components/hold-to-confirm
 */
import type { ComponentPropsWithRef, ReactNode } from "react";

import type { BlockStyle } from "../../lib/css-variables";

export interface HoldToConfirmProps extends Omit<
  ComponentPropsWithRef<"button">,
  "children" | "type"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** The words on the button; screen readers hear them, then "press and hold". @default "Hold to confirm" */
  children?: ReactNode;
  /** A mark before the words, about 16px, drawn in `currentColor`: a play or skip mark. @default none */
  icon?: ReactNode;
  /** Fired once the ring is full. Do the thing here: the next episode, the skip, the delete. */
  onConfirm?: () => void;
  /** How long it takes to fill, in milliseconds. @default 1500 */
  holdMs?: number;
  /**
   * A solid fill, for the main action. Off, there is no fill at all: the
   * track round its edge is its shape and the ring its charge (a "Skip" over a video). @default true
   */
  filled?: boolean;
  /** Paint for a light or a dark page; every colour is a token too. @default "light" */
  tone?: "light" | "dark";
  /** Corner radius in pixels, 22 being a pill. Left out, the shared `--airflib-radius` applies wherever your page or a flow sets it, and 22 where nothing does. @default 22 */
  radius?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) as it charges, when it is let go and when it clicks into place. @default true */
  sound?: boolean;
}
