/**
 * The public types of the card browse flow: its props, and the props it hands each slot, so a part
 * of your own takes exactly what the flow gives it.
 * Docs: https://airflib.com/flows/card-browse-flow
 */
import type { ComponentPropsWithRef, ComponentType } from "react";

import type {
  CardStackItem,
  CardStackLayout,
  CardStackProps,
} from "../../components/card-stack";
import type { StoriesSliderProps } from "../../components/stories-slider";
import type { BlockStyle } from "../../lib/css-variables";

/** A card of the deck: what it shows and, optionally, the `slides` it opens into after itself. */
export type CardBrowseFlowItem = CardStackItem;

/** `deck` = flat peeking stack; `isometric` = a stack tilted in 3D. */
export type CardBrowseFlowLayout = CardStackLayout;

/**
 * What the flow gives the deck (documented on Card stack). The row opens out of its front card
 * (`frontRef`); while the row is up or still folding back, the deck hides that card (`open`,
 * `frontHidden`), and it says when a swipe has landed (`onSettle`), so the folded row takes the new
 * front card's cards only then. The shared sizes and paint come in `style`.
 */
export type CardBrowseFlowStackProps = Required<
  Pick<
    CardStackProps,
    | "items"
    | "value"
    | "onValueChange"
    | "onOpen"
    | "onSettle"
    | "open"
    | "frontHidden"
    | "frontRef"
    | "layout"
    | "loop"
    | "content"
    | "sound"
    | "style"
  >
> &
  Pick<CardStackProps, "onSwap" | "angleX" | "angleY">;

/**
 * What the flow gives the row (documented on Stories slider): the front card's cards, unfolding out
 * of the deck's front card (`from`) and folding back into it, and telling when it has landed
 * (`onSettle`). The shared sizes and paint come in `style`.
 */
export type CardBrowseFlowSliderProps = Required<
  Pick<
    StoriesSliderProps,
    | "items"
    | "value"
    | "onValueChange"
    | "open"
    | "onClose"
    | "onSettle"
    | "from"
    | "stories"
    | "storyMs"
    | "content"
    | "buttonLabel"
    | "onSelect"
    | "sound"
    | "style"
  >
> &
  Pick<StoriesSliderProps, "gap">;

export interface CardBrowseFlowSlots {
  stack?: ComponentType<CardBrowseFlowStackProps>;
  slider?: ComponentType<CardBrowseFlowSliderProps>;
}

export interface CardBrowseFlowProps extends Omit<
  ComponentPropsWithRef<"div">,
  "defaultValue" | "content" | "onSelect"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Your cards. Each opens into itself followed by its own `slides`. @default three sample weekend plans */
  items?: readonly CardBrowseFlowItem[];
  /** The cards a card without `slides` opens into, itself included. @default 5 */
  slideCount?: number;
  /** Controlled front card: its index in `items`. */
  value?: number;
  /** Uncontrolled start index. @default 0 */
  defaultValue?: number;
  /** Fired when another card comes to the front, with its index in `items`. */
  onValueChange?: (index: number) => void;
  /** Fired after a swipe, with the index in `items` of the card that left the front. */
  onSwap?: (index: number) => void;
  /** Fired when the front card is tapped (or Enter or Space pressed), with its index, as it opens into its row. */
  onOpen?: (index: number) => void;
  /** Controlled: the front card is open as its row. @default undefined */
  open?: boolean;
  /** Uncontrolled start. @default false */
  defaultOpen?: boolean;
  /** Fired when a tap opens the row, or Close or Escape folds it. */
  onOpenChange?: (open: boolean) => void;
  /** Controlled card of the open row: 0 is the front card, then 1, 2… its `slides` in order. @default undefined */
  slide?: number;
  /** Uncontrolled start card of the row. @default 0 */
  defaultSlide?: number;
  /** Fired when the open row moves to another card. */
  onSlideChange?: (slide: number) => void;
  /** The deck's geometry. @default "deck" */
  layout?: CardBrowseFlowLayout;
  /** A swiped card goes to the back of the deck instead of being thrown out. @default true */
  loop?: boolean;
  /** Isometric pitch (`rotateX`, deg). @default -14 */
  angleX?: number;
  /** Isometric yaw (`rotateY`, deg). @default -30 */
  angleY?: number;
  /** Corner radius of every card, deck and row, in pixels: the flow writes the shared --airflib-radius. @default 20 */
  radius?: number;
  /** Space between the cards of the row, in pixels. @default 16 */
  gap?: number;
  /** The card in the middle of the row plays its photos (its `image`, then its `stories`) like stories. @default true */
  stories?: boolean;
  /** How long each photo of a story shows, in ms. @default 4000 */
  storyMs?: number;
  /** Photos trail their cards as the row moves (by `--card-browse-flow-parallax`); off, each photo stays put in its card. @default true */
  parallax?: boolean;
  /** Each card's title and line, and in the row its button; off, cards are photos alone. @default true */
  content?: boolean;
  /** Words on the button of each card of the row. @default "Select" */
  buttonLabel?: string;
  /**
   * Fired when a row card's button is pressed: the front card's index in `items`, and which row
   * card (`slide`: 0 is the card itself, 1 its first slide or stand-in).
   */
  onSelect?: (index: number, slide: number) => void;
  /** Your own sound (`lib/use-sound`, silent as shipped) in the deck and the row. @default true */
  sound?: boolean;
  /** Your own parts in place of ours. @default the airflib components */
  slots?: CardBrowseFlowSlots;
}
