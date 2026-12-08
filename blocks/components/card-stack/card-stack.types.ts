/**
 * The public types of Card stack: its cards, its geometry and its props.
 * Docs: https://airflib.com/components/card-stack
 */
import type { ComponentPropsWithRef, Ref } from "react";

import type { DeckItem } from "../../lib/card-deck";
import type { BlockStyle } from "../../lib/css-variables";

/** A card: what it shows and, optionally, the `slides` it opens into (read by what opens out of it). */
export type CardStackItem = DeckItem;

/** `deck` = flat peeking stack; `isometric` = a stack tilted in 3D. */
export type CardStackLayout = "deck" | "isometric";

export interface CardStackProps extends Omit<
  ComponentPropsWithRef<"div">,
  "defaultValue" | "content"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Your cards. @default three sample weekend plans */
  items?: readonly CardStackItem[];
  /** Controlled front card: its index in `items`. */
  value?: number;
  /** Uncontrolled start index. @default 0 */
  defaultValue?: number;
  /** Fired when another card comes to the front, with its index in `items`. */
  onValueChange?: (index: number) => void;
  /** Fired after a swipe, with the index in `items` of the card that left the front. */
  onSwap?: (index: number) => void;
  /** Fired when the front card is tapped (or Enter or Space pressed), with its index: open whatever is yours. Left out, a tap does nothing and Enter or Space swipes. */
  onOpen?: (index: number) => void;
  /** Fired once the cards have glided to their places after another card came to the front (a swipe, or a new `value`), with the front card's index. */
  onSettle?: (index: number) => void;
  /** Something opened out of the front card owns the space: the front card hides, the cards behind give way, and the deck takes no swipe, tap or key until it is off. @default false */
  open?: boolean;
  /** The front card stays hidden while something else stands in for it (a row still folding back into it); a tap or Enter opens nothing until it is back, the rest of the deck is as it is. @default false */
  frontHidden?: boolean;
  /** Filled with the front card's element, and moved to each new front card: for something to open out of it and fold back into it. @default undefined */
  frontRef?: Ref<HTMLDivElement>;
  /** The deck's geometry. @default "deck" */
  layout?: CardStackLayout;
  /** A swiped card glides straight to the back of the deck; off, it is thrown off the screen and fades back in at the end. Either way it returns. @default true */
  loop?: boolean;
  /** Isometric pitch (`rotateX`, deg). @default -14 */
  angleX?: number;
  /** Isometric yaw (`rotateY`, deg). @default -30 */
  angleY?: number;
  /** Corner radius of every card, in pixels. Left out, the shared `--airflib-radius` applies wherever your page or a flow sets it, and 20 where nothing does. @default 20 */
  radius?: number;
  /** Each card's title and line; off, cards are photos alone. @default true */
  content?: boolean;
  /** Your own sound (`lib/use-sound`, silent as shipped) on press and swipe. @default true */
  sound?: boolean;
}
