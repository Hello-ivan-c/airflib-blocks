/**
 * The public types of Stories slider: its cards and its props.
 * Docs: https://airflib.com/components/stories-slider
 */
import type { ComponentPropsWithRef, RefObject } from "react";

import type { RowCard } from "../../lib/card-deck";
import type { BlockStyle } from "../../lib/css-variables";

/** A card of the row: its title and line, and its picture (`image`, then `stories`) or colour. */
export type StoriesSliderItem = RowCard;

export interface StoriesSliderProps extends Omit<
  ComponentPropsWithRef<"div">,
  "defaultValue" | "content" | "onSelect"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Your cards, in the order they lie. @default three sample weekend plans */
  items?: readonly StoriesSliderItem[];
  /** Controlled card in the middle: its index in `items`. */
  value?: number;
  /** Uncontrolled start card. @default 0 */
  defaultValue?: number;
  /** Fired when another card comes to the middle, with its index in `items`. */
  onValueChange?: (index: number) => void;
  /** Unfolded. Turned off, the row folds into `from` (or into its own first card) and is not drawn; turned on again, it unfolds out of it. @default true */
  open?: boolean;
  /** Fired when Close (or Escape) is pressed: a cross in each card's corner says it can fold. Fold it by turning `open` off. Left out, there is no Close and Escape is left to the page. */
  onClose?: () => void;
  /** The element it unfolds out of and folds back into: its box, its transform and the perspective it is seen through, read as each fold or unfold starts. Left out, it unfolds in place. @default undefined */
  from?: RefObject<HTMLElement | null>;
  /** Fired when the row has finished unfolding (`true`) or folding (`false`). */
  onSettle?: (open: boolean) => void;
  /** The card in the middle plays its photos (its `image`, then its `stories`) like stories. @default true */
  stories?: boolean;
  /** How long each photo of a story shows, in ms. @default 4000 */
  storyMs?: number;
  /** Photos trail their cards as the row moves (by `--stories-slider-parallax`); off, each photo stays put in its card. @default true */
  parallax?: boolean;
  /** Each card's title, line and button; off, cards are photos alone. @default true */
  content?: boolean;
  /** Words on the button of each card. @default "Select" */
  buttonLabel?: string;
  /** Fired when a card's button is pressed, with that card's index in `items`. */
  onSelect?: (index: number) => void;
  /** Corner radius of every card, in pixels. Left out, the shared `--airflib-radius` applies wherever your page or a flow sets it, and 20 where nothing does. @default 20 */
  radius?: number;
  /** Space between the cards, in pixels. @default 16 */
  gap?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) on press and on Close. @default true */
  sound?: boolean;
}
