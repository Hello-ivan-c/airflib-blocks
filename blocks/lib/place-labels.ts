/**
 * placeLabels: every word a place search shows or announces, in one set, so an app can translate or
 * reword any of them. Blocks take a partial set and fill the rest from the defaults.
 * Docs: https://airflib.com/docs/lib#place-labels
 */

import type { PlaceFieldsField } from "./place-fields";

/** The two fields a place search starts with: where from, then where to, both empty. */
export const DEFAULT_PLACE_FIELDS: readonly [PlaceFieldsField, PlaceFieldsField] = [
  { id: "from", label: "Where from" },
  { id: "to", label: "Where to" },
];

/** A route of two fields from one or two (or none: "Where from", "Where to"); a missing second takes "Where to". */
export function routeFields(
  fields: readonly PlaceFieldsField[] = DEFAULT_PLACE_FIELDS,
): readonly [PlaceFieldsField, PlaceFieldsField] {
  const [first = DEFAULT_PLACE_FIELDS[0], second = DEFAULT_PLACE_FIELDS[1]] = fields;
  return [first, second];
}

export interface PlaceLabels {
  /** The lead row on the second field: a place picked for you. */
  inspire: string;
  inspireNote: string;
  /** Offered on the first field when nothing is found: start from where you are. */
  locate: string;
  recent: string;
  /** The suggestions' title on the first field, and on the second. */
  suggestedFrom: string;
  suggestedTo: string;
  empty: string;
  /** Clears the search: the button under "nothing found", and the round cross while the field holds words. */
  clear: string;
  /** The search failed (the server, not the network): a title, a line under it, and the button to ask again. */
  failed: string;
  failedNote: string;
  /** No network: a title and a line under it. */
  offline: string;
  offlineNote: string;
  retry: string;
  /** The back chevron, for screen readers. */
  back: string;
  /** The whole screen, for screen readers. */
  dialog: string;
  /** The one field, when there is only one. */
  search: string;
  /** The round close button beside the field. */
  close: string;
}

export const DEFAULT_PLACE_LABELS: PlaceLabels = {
  inspire: "Inspire me",
  inspireNote: "Let us pick somewhere for you",
  locate: "Current location",
  recent: "Recent searches",
  suggestedFrom: "Suggested",
  suggestedTo: "Recommended",
  empty: "Nothing found",
  clear: "Clear search",
  failed: "Couldn't search",
  failedNote: "Something went wrong on our side.",
  offline: "You're offline",
  offlineNote: "We'll search again once you're back online.",
  retry: "Try again",
  back: "Back",
  dialog: "Search places",
  search: "Search",
  close: "Close",
};
