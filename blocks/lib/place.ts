/**
 * Place: the shape every place block shows and picks, and the search an app passes to find them.
 * Types only, so a block that just names places (sample words, a label) brings nothing else.
 * Docs: https://airflib.com/docs/lib#place
 */

/** A place to pick: a city, a region, an airport. */
export interface Place {
  /** Stable key. */
  id: string;
  /** What the row shows in large type, and what a field shows once picked. */
  name: string;
  /** The line under the name: country, region. */
  country?: string;
  /** ISO 3166-1 alpha-2 code (`"PT"`): the row's mark is that country's flag. */
  countryCode?: string;
  /** A short mark at the row's start when there is no flag for it: an airport code, an emoji. */
  flag?: string;
  /** A small pill at the row's end, whatever the host wants to say: "12 options". Shown for the destination. */
  badge?: string;
}

/**
 * Your search. Throw or reject when it cannot answer; reject with an error named `OfflineError`
 * (`Object.assign(new Error("…"), { name: "OfflineError" })`) when it knows the network is down,
 * which the browser's own flag does not always see.
 */
export type SearchPlaces = (
  query: string,
) => readonly Place[] | Promise<readonly Place[]>;
