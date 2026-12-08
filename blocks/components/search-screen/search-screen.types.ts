/**
 * The public types of Search screen: its props, its fields and places, and the words it shows.
 * Docs: https://airflib.com/components/search-screen
 */
import type { ComponentPropsWithRef, ReactNode, RefObject } from "react";

import type { BlockStyle } from "../../lib/css-variables";
import type { PlaceFieldsField } from "../../lib/place-fields";
import type { PlaceLabels } from "../../lib/place-labels";
import type { Place, SearchPlaces } from "../../lib/use-place-query";

export type SearchScreenPlace = Place;
/** `fullscreen` comes as a layer of its own over everything, its parts dropping into place; `sheet` rises from the bottom with a grabber and is pulled away. */
export type SearchScreenPresentation = "fullscreen" | "sheet";
/** What it covers: the window, fixed over the page however far it is scrolled, or its container. */
export type SearchScreenCover = "viewport" | "container";
export type SearchScreenTone = "light" | "dark";
export type SearchScreenDismiss = "back" | "close";
/** `two`: a route's fields at once (where from, where to). `steps`: the two, one at a time. `one`: a single place. */
export type SearchScreenFieldCount = "one" | "two" | "steps";
/** Every word the screen shows or announces; pass any of them to translate or reword. */
export type SearchScreenLabels = PlaceLabels;

/** A field: its `id` (passed to `onFieldChange` and `onSelect`), its `label` and the place picked, `value`. */
export type SearchScreenField = PlaceFieldsField;

/** Where from, then where to: an ordinary list, of which the first two are used; with `fieldCount="one"` the first is enough. */
export type SearchScreenFields = readonly SearchScreenField[];

export interface SearchScreenProps extends Omit<
  ComponentPropsWithRef<"div">,
  "onSelect"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** The fields: where from, then where to (only the first with `fieldCount="one"`). @default "Where from" and "Where to" */
  fields?: SearchScreenFields;
  /** Controlled id of the field being searched. @default undefined (uncontrolled) */
  field?: string;
  /** Uncontrolled start. @default the first field */
  defaultField?: string;
  /** Fired when another field is focused, or when a pick moves on to the next field. */
  onFieldChange?: (id: string) => void;
  /** Controlled: shown or put away; it animates either way. @default undefined (uncontrolled) */
  open?: boolean;
  /** Uncontrolled start: shown, until a pick or a dismissal puts it away. @default true */
  defaultOpen?: boolean;
  /** Fired by the back chevron, a pull down, and after the second field is picked. */
  onOpenChange?: (open: boolean) => void;
  /** How it comes and goes. @default "sheet" */
  presentation?: SearchScreenPresentation;
  /** The window (fixed over the page), or its nearest positioned container, as inside a phone frame of your own. @default "viewport" */
  cover?: SearchScreenCover;
  /** The search bar it belongs to: the panel takes its width plus 16px on each side and, `fullscreen`, grows out of it. @default undefined (the container's width) */
  from?: RefObject<HTMLElement | null>;
  /** Light or dark paint. It does not follow the page theme. @default "light" */
  tone?: SearchScreenTone;
  /** Your search, sync or async. @default a small sample list */
  search?: SearchPlaces;
  /** Recent picks, shown before typing. @default two sample places */
  recent?: readonly Place[];
  /** Suggestions under the recents. @default five sample places */
  suggested?: readonly Place[];
  /** Your lists are still on their way: every row before typing shows as a shimmering stand-in. @default false */
  loading?: boolean;
  /** Fired with the field and the place picked for it. */
  onSelect?: (field: string, place: Place) => void;
  /** Fired when the place in the searched field is deleted, its text erased: drop the place you hold for it. */
  onFieldClear?: (field: string) => void;
  /** Controlled text typed in the searched field; `null` while untouched, so the field shows its place. @default undefined (uncontrolled) */
  query?: string | null;
  /** Fired with each edit of the searched field, and with `null` once it shows its place again (a pick, a switch of field). */
  onQueryChange?: (query: string | null) => void;
  /** "Inspire me", offered for the second field: you pick a place and hand it back in `fields` (put your own animation in `inspire` meanwhile). Leave out to hide it. @default undefined */
  onInspire?: () => void;
  /** "Current location", offered beside "Clear search" when nothing is found on the first field; pressing it clears the search, back to your `start` row. @default undefined */
  onLocate?: () => void;
  /** Shown in the second field instead of its input, while something plays there. @default undefined */
  inspire?: ReactNode;
  /** Corner radius of the fields card, in pixels; the panel rounds a little wider. Left out, the shared `--airflib-radius` applies wherever your page or a flow sets it, and 20 where nothing does. @default 20 */
  radius?: number;
  /** Your own row at the top of the first field's list before typing, such as a "use my location" button (airflib's Locate button is a block of its own: npx airflib add locate-button). @default undefined */
  start?: ReactNode;
  /** Your own sound (`lib/use-sound`, silent as shipped) on picks and buttons. @default true */
  sound?: boolean;
  /** `two` fields for a route at once; `steps`, the same two one at a time, a pick moving on to the next; `one` (labelled `labels.search`) for a single place. @default "two" */
  fieldCount?: SearchScreenFieldCount;
  /** The notch that pinches the fields card between its two fields, as on Mobile search: give it what that bar has. One field has none. @default false */
  waist?: boolean;
  /** Fullscreen with one field in view (`one`, `steps`): a back chevron in the field, or a round cross beside it, which empties a field that holds words and closes an empty one. Two fields at once always take the chevron. @default "close" */
  dismiss?: SearchScreenDismiss;
  /** Words to show instead of the English defaults, any subset. @default English */
  labels?: Partial<SearchScreenLabels>;
}
