/**
 * The public types of the mobile search flow: its props, and the props it hands each slot, so
 * a part of your own takes exactly what the flow gives it.
 * Docs: https://airflib.com/flows/mobile-search-flow
 */
import type { ComponentPropsWithRef, ComponentType, RefObject } from "react";

import type { LocateButtonProps } from "../../components/locate-button";
import type {
  SearchScreenDismiss,
  SearchScreenFieldCount,
  SearchScreenPlace,
  SearchScreenPresentation,
  SearchScreenProps,
} from "../../components/search-screen";
import type {
  MobileSearchFields,
  MobileSearchFold,
  MobileSearchProps,
  MobileSearchState,
  MobileSearchTone,
} from "../../components/mobile-search";
import type { WordReelProps } from "../../components/word-reel";
import type { BlockStyle } from "../../lib/css-variables";
import type { PickedPlaces } from "../../lib/use-picked-fields";

/**
 * What the flow gives the search; a search of your own takes these props (documented on Mobile
 * search). The screen grows out of its root (`ref`); a fullscreen screen takes the search's place
 * while open, so the flow hides it then (`style`), and only one fields card is ever in view.
 */
export type MobileSearchFlowSearchProps = Required<
  Pick<
    MobileSearchProps,
    | "ref"
    | "fields"
    | "fieldCount"
    | "onFieldSelect"
    | "onSummaryPress"
    | "fold"
    | "dynamicText"
    | "tone"
    | "physics"
    | "foldOnScroll"
    | "waist"
    | "radius"
    | "sound"
  >
> &
  Pick<
    MobileSearchProps,
    "onStateChange" | "scrollTarget" | "summary" | "foldAt" | "style"
  >;

/** What the flow gives the search screen (documented on Search screen). */
export type MobileSearchFlowScreenProps = Required<
  Pick<
    SearchScreenProps,
    | "fields"
    | "fieldCount"
    | "field"
    | "onFieldChange"
    | "open"
    | "onOpenChange"
    | "presentation"
    | "cover"
    | "tone"
    | "waist"
    | "dismiss"
    | "from"
    | "onSelect"
    | "onFieldClear"
    | "onInspire"
    | "onLocate"
    | "sound"
  >
> &
  Pick<
    SearchScreenProps,
    | "query"
    | "onQueryChange"
    | "inspire"
    | "labels"
    | "start"
    | "search"
    | "recent"
    | "suggested"
    | "style"
  >;

/** What the flow gives the word reel that picks a place for "Inspire me" (documented on Word reel). */
export type MobileSearchFlowInspireProps = Required<
  Pick<WordReelProps, "bare" | "direction" | "rolling" | "onLand" | "sound">
> &
  Pick<WordReelProps, "items">;

/** What the flow gives the "use my location" row (documented on Locate button). The flow runs the lookup, so the row and "Current location" show the same one. */
export type MobileSearchFlowLocateProps = Required<
  Pick<LocateButtonProps<SearchScreenPlace>, "phase" | "onClick" | "tone" | "sound">
>;

/** Places picked so far: each field's id to the place's name; `null` marks a field emptied by hand. */
export type MobileSearchFlowPlaces = PickedPlaces;

export interface MobileSearchFlowSlots {
  search?: ComponentType<MobileSearchFlowSearchProps>;
  screen?: ComponentType<MobileSearchFlowScreenProps>;
  inspire?: ComponentType<MobileSearchFlowInspireProps>;
  locate?: ComponentType<MobileSearchFlowLocateProps>;
}

export interface MobileSearchFlowProps extends ComponentPropsWithRef<"div"> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** The fields: one line, or two. Picked places fill in their values; with one line only the first is used, and its label names the search screen's field. @default "Search" (id "from") for one line; "Where from" (id "from") and "Where to" (id "to") for two, all empty: the keys of `places` */
  fields?: MobileSearchFields;
  /** `one`: one line outside (never folded, no waist), one field inside. `two`: two lines, both fields inside at once. `steps`: two lines outside, inside one field at a time, a pick moving on to the next. @default "steps" */
  fieldCount?: SearchScreenFieldCount;
  /** The way out of a fullscreen search screen with one field in view (`one`, `steps`): a back chevron, or a cross that empties the field first. Either keeps what was picked. @default "close" */
  dismiss?: SearchScreenDismiss;
  /** Folded pill text. @default each value (or label) joined with a dash */
  summary?: string;
  /** Fired when the search folds or opens. */
  onStateChange?: (state: MobileSearchState) => void;
  /** Fired when a field row is tapped, as the search screen opens on it. */
  onFieldSelect?: (id: string) => void;
  /** Fired with the field's id and the place's name, picked from the list, where you are, or "Inspire me". */
  onPlaceChange?: (field: string, place: string) => void;
  /** "Where from" from where you are: your lookup, sync or async. @default a sample place after a moment */
  onLocate?: () => SearchScreenPlace | Promise<SearchScreenPlace>;
  /** Finds places as the person types: your own search, sync or async. @default sample places */
  search?: SearchScreenProps["search"];
  /** Places shown before typing, under "Recent searches". @default sample places */
  recent?: SearchScreenProps["recent"];
  /** Places shown before typing, under "Suggested". @default sample places */
  suggested?: SearchScreenProps["suggested"];
  /** Places "Inspire me" picks from. @default sample city names */
  inspireWords?: WordReelProps["items"];
  /** The scroller the search folds with. @default the window */
  scrollTarget?: RefObject<HTMLElement | null>;
  /** Scroll distance in px over which the search folds. @default the search's height change */
  foldAt?: number;
  /** Folded pill: `center` summary, or `left` with the open icon. @default "left" */
  fold?: MobileSearchFold;
  /** Type, hold and erase the hints of the empty field while open. @default true */
  dynamicText?: boolean;
  /** Light or dark paint for the search and its search screen. @default "light" */
  tone?: MobileSearchTone;
  /** Velocity strain on a flick. @default true */
  physics?: boolean;
  /** The search folds into a pill as the page scrolls; off, it stays open. @default true */
  foldOnScroll?: boolean;
  /** The notch that pinches the search, and the fields inside its search screen, between the two fields; off, plain rounded cards. @default true */
  waist?: boolean;
  /** How the search screen comes: rises as a sheet, or grows out of the search. @default "fullscreen" */
  presentation?: SearchScreenPresentation;
  /** The element the search screen covers (positioned, not static); `null` while it mounts. @default the viewport, from a fixed layer */
  screenRoot?: HTMLElement | null;
  /** Corner radius of every part, in pixels. @default 20 */
  radius?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) in every part. @default true */
  sound?: boolean;
  /** Your own parts in place of ours. @default the airflib components */
  slots?: MobileSearchFlowSlots;
  /** Controlled: the search screen is up. @default undefined (uncontrolled, closed) */
  open?: boolean;
  /** Fired when the search screen opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Controlled id of the field being searched. @default undefined (uncontrolled, the first field) */
  field?: string;
  /** Fired when another field is searched. */
  onFieldChange?: (id: string) => void;
  /** Controlled text typed in the searched field; `null` while untouched. @default undefined (uncontrolled) */
  query?: string | null;
  /** Fired with each edit of the searched field, and `null` once it shows its place again. */
  onQueryChange?: (query: string | null) => void;
  /** Controlled places picked, by field id. @default undefined (uncontrolled, the fields' own values) */
  places?: MobileSearchFlowPlaces;
  /** Fired with every place picked or emptied, as the whole set. */
  onPlacesChange?: (places: MobileSearchFlowPlaces) => void;
}
