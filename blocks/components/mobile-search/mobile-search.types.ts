/**
 * The public types of Mobile search: its props, its fields and the states it folds between.
 * Docs: https://airflib.com/components/mobile-search
 */
import type { ComponentPropsWithRef, RefObject } from "react";
import type { BlockStyle } from "../../lib/css-variables";

export type MobileSearchState = "expanded" | "folded";
/** Folded pill settle + waist side. */
export type MobileSearchFold = "center" | "left";
/** Own paint only — not page/site theme. */
export type MobileSearchTone = "light" | "dark";

export interface MobileSearchField {
  /** Stable name passed to `onFieldSelect`. */
  id: string;
  /** Placeholder while the field is empty, and its name in the folded pill. */
  label: string;
  /** The answer, shown in the main colour. Leave out for an empty field. */
  value?: string;
  /** Suggestions typed after the label of an empty field when `dynamicText` is on. */
  hints?: readonly string[];
}

/** One line or two. */
export type MobileSearchFieldCount = "one" | "two";
/** The line, or the two lines: an ordinary list, of which the first two show. */
export type MobileSearchFields = readonly MobileSearchField[];

/** Search only — scrolling list stays outside as siblings under `scrollTarget`. */
export interface MobileSearchProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Controlled fold state, open or folded; omit so scroll drives the fold. @default undefined (scroll drives it) */
  state?: MobileSearchState;
  /** Uncontrolled starting fold state. @default "expanded" */
  defaultState?: MobileSearchState;
  /** Fired with the fold state when the scroll folds or opens the search. */
  onStateChange?: (state: MobileSearchState) => void;
  /** The fields: one line, or two (where from, where to). With `fieldCount="one"` only the first shows. @default "Search" for one line, a sample from / to pair for two */
  fields?: MobileSearchFields;
  /** One line (it never folds and has no waist), or two for a search with two answers (from and to, what and where). @default "two" */
  fieldCount?: MobileSearchFieldCount;
  /** Pill text. @default each value (or label, when empty) joined with a dash */
  summary?: string;
  /** Fired when a field row is tapped. */
  onFieldSelect?: (id: string) => void;
  /** Fired when the folded pill is tapped — host chooses the action. */
  onSummaryPress?: () => void;
  /** Outer scroller (list is never inside). @default the window */
  scrollTarget?: RefObject<HTMLElement | null>;
  /** Scroll px for progress 0→1, for two lines. @default 57 (what the height loses) */
  foldAt?: number;
  /** Corner radius in px; the notched side caps at ¼ card height. Left out, the `--mobile-search-radius` token applies (24px unless you set it). @default 24 */
  radius?: number;
  /** Two lines fold into a pill as the page scrolls. Off, they stay open; `state` still sets it. One line never folds. @default true */
  foldOnScroll?: boolean;
  /** The notch that pinches the card between its two fields; one line has none. Off, a plain rounded card; give Search screen's `waist` the same. @default true */
  waist?: boolean;
  /** Velocity strain punch on flick. @default true */
  physics?: boolean;
  /** Folded pill: `center` summary, or `left` with morphing open icon. @default "left" */
  fold?: MobileSearchFold;
  /** Type, hold and erase the hints of the empty field while open. @default true */
  dynamicText?: boolean;
  /** Light/dark paint for this control only. @default "light" */
  tone?: MobileSearchTone;
  /** Your own sound (`lib/use-sound`, silent as shipped) on field and summary presses. @default true */
  sound?: boolean;
  /** Press weight 0–1 (airy → heavy). @default 0.3 */
  soundMuffle?: number;
  /** Press length in ms. @default 10 */
  soundDuration?: number;
}
