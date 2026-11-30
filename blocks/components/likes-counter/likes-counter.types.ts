/**
 * The public types of Likes counter.
 * Docs: https://airflib.com/components/likes-counter
 */
import type { ComponentPropsWithRef } from "react";

import type { BlockStyle } from "../../lib/css-variables";

export interface LikesCounterProps extends Omit<
  ComponentPropsWithRef<"button">,
  "children"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Controlled number of likes, the person's own included: change it yourself on a tap. @default undefined */
  count?: number;
  /** Uncontrolled start: the likes as they are now, the person's own included. @default 999 */
  defaultCount?: number;
  /** Fired on a tap with the new number. */
  onCountChange?: (count: number) => void;
  /** Controlled: whether this person likes it. @default undefined */
  liked?: boolean;
  /** Uncontrolled start: whether this person likes it already. @default false */
  defaultLiked?: boolean;
  /**
   * Fired on a tap: save it here. Return a promise, and if it rejects an uncontrolled counter rolls
   * back by itself; a controlled one you set back.
   */
  onLikedChange?: (liked: boolean) => unknown;
  /** Short numbers: 1.2K, 3.4M. @default false */
  compact?: boolean;
  /** The language whose separators and short forms it writes, always in 0–9. @default "en" */
  locale?: string;
  /** What screen readers call the button; the number follows it. @default "Like" */
  label?: string;
  /** The heart's size in pixels; the number and the touch area scale with it. @default 20 */
  size?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) on like and unlike. @default true */
  sound?: boolean;
}
