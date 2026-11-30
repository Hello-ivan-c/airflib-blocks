/**
 * The public types of Card browse: its cards, its modes and its props.
 * Docs: https://airflib.com/components/card-browse
 */
import type { ComponentPropsWithRef } from "react";

import type { DeckItem } from "../../lib/card-deck";
import type { BlockStyle } from "../../lib/css-variables";

/** A card: what it shows and, optionally, the `slides` it opens into. */
export type CardBrowseItem = DeckItem;

/** `tap`: a deck that opens on a tap. `always`: a row, always open. `never`: a deck alone. */
export type CardBrowseExpand = "tap" | "always" | "never";

/** `deck` = flat peeking stack; `isometric` = a stack tilted in 3D. */
export type CardBrowseLayout = "deck" | "isometric";

export interface CardBrowseProps extends Omit<
  ComponentPropsWithRef<"div">,
  "defaultValue" | "content" | "onSelect"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Your cards. With `tap` each opens into its own `slides`; with `always` they are the row themselves. @default three sample weekend plans */
  items?: readonly CardBrowseItem[];
  /** How it expands: `tap` opens the front card into a row of its own cards, `always` stands open as a row of `items`, `never` stays a folded deck. @default "tap" */
  expand?: CardBrowseExpand;
  /** With `tap`, the cards a card without `slides` opens into, itself included. @default 5 */
  slideCount?: number;
  /** Controlled front card: its index in `items`. With `always`, the card the row starts from. */
  value?: number;
  /** Uncontrolled start index. @default 0 */
  defaultValue?: number;
  /** Fired when another card comes to the front, with its index in `items`. */
  onValueChange?: (index: number) => void;
  /** Fired after a swipe, with the index in `items` of the card that left the front. */
  onSwap?: (index: number) => void;
  /** Fired when the front card is tapped (or Enter pressed), with its index: with `never`, open whatever is yours. */
  onOpen?: (index: number) => void;
  /** Controlled: the front card is open as its row. Only `tap` reads it. @default undefined */
  open?: boolean;
  /** Uncontrolled start. @default false */
  defaultOpen?: boolean;
  /** Fired when a tap opens the row, or Close or Escape folds it. */
  onOpenChange?: (open: boolean) => void;
  /** Controlled card of the open row: 0 is the front card, then 1, 2… its `slides` in order, or with `always` the cards after it in `items`. @default undefined */
  slide?: number;
  /** Uncontrolled start card of the row. @default 0 */
  defaultSlide?: number;
  /** Fired when the open row moves to another card. */
  onSlideChange?: (slide: number) => void;
  /** The deck's geometry. @default "deck" */
  layout?: CardBrowseLayout;
  /** A swiped card goes to the back of the deck instead of being thrown out. @default true */
  loop?: boolean;
  /** Isometric pitch (`rotateX`, deg). @default -14 */
  angleX?: number;
  /** Isometric yaw (`rotateY`, deg). @default -30 */
  angleY?: number;
  /** Corner radius of every card, in pixels. Inside a flow, the flow's radius applies until this is set. @default 32 */
  radius?: number;
  /** Space between the cards of the row, in pixels. @default 16 */
  gap?: number;
  /** The card in the middle of the row plays its photos (its `image`, then its `stories`) like stories. @default true */
  stories?: boolean;
  /** How long each photo of a story shows, in ms. @default 4000 */
  storyMs?: number;
  /** Each card's title and line, and in the row its button; off, cards are photos alone. @default true */
  content?: boolean;
  /** Words on the button of each card of the row. @default "Select" */
  buttonLabel?: string;
  /** Fired when a row card's button is pressed: the front card's index and the row card (`slide`). With `always` that card is `items[(index + slide) % items.length]`. */
  onSelect?: (index: number, slide: number) => void;
  /** Your own sound (`lib/use-sound`, silent as shipped) on press, swipe and fold. @default true */
  sound?: boolean;
}
