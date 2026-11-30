/**
 * samplePlaces: a small list of cities, so place blocks work out of the box before an app passes
 * its own data. Replace them with your search, your recents and your suggestions.
 * Docs: https://airflib.com/docs/lib#sample-places
 */

import type { Place } from "./place";

/** How long the sample search pretends to wait for a server. */
const SAMPLE_SEARCH_LATENCY_MS = 450;

export const SAMPLE_PLACES: readonly Place[] = [
  {
    id: "lisbon",
    name: "Lisbon",
    country: "Portugal",
    countryCode: "PT",
    badge: "12 options",
  },
  {
    id: "porto",
    name: "Porto",
    country: "Portugal",
    countryCode: "PT",
    badge: "8 options",
  },
  {
    id: "barcelona",
    name: "Barcelona",
    country: "Spain",
    countryCode: "ES",
    badge: "15 options",
  },
  {
    id: "paris",
    name: "Paris",
    country: "France",
    countryCode: "FR",
    badge: "21 options",
  },
  {
    id: "prague",
    name: "Prague",
    country: "Czechia",
    countryCode: "CZ",
    badge: "9 options",
  },
  {
    id: "vienna",
    name: "Vienna",
    country: "Austria",
    countryCode: "AT",
    badge: "7 options",
  },
  { id: "rome", name: "Rome", country: "Italy", countryCode: "IT", badge: "18 options" },
  {
    id: "berlin",
    name: "Berlin",
    country: "Germany",
    countryCode: "DE",
    badge: "11 options",
  },
  {
    id: "copenhagen",
    name: "Copenhagen",
    country: "Denmark",
    countryCode: "DK",
    badge: "6 options",
  },
  {
    id: "bergen",
    name: "Bergen",
    country: "Norway",
    countryCode: "NO",
    badge: "4 options",
  },
  {
    id: "kyoto",
    name: "Kyoto",
    country: "Japan",
    countryCode: "JP",
    badge: "10 options",
  },
];

/** Where the sample "current location" finds you. */

/** Recent picks and suggestions to show before anything is typed. */
export const SAMPLE_RECENT: readonly Place[] = samplePlaces("rome", "berlin");
export const SAMPLE_SUGGESTED: readonly Place[] = samplePlaces(
  "lisbon",
  "porto",
  "barcelona",
  "paris",
  "prague",
);

/** Just the city names, for blocks that only show words. */
export const SAMPLE_PLACE_NAMES: readonly string[] = SAMPLE_PLACES.map(
  (place) => place.name,
);

/** The sample places with these ids, in list order. */
export function samplePlaces(...ids: readonly string[]): readonly Place[] {
  return SAMPLE_PLACES.filter((place) => ids.includes(place.id));
}

/** Finds sample places by name or country, after a short pretend wait. */
export function sampleSearch(query: string): Promise<readonly Place[]> {
  const needle = query.toLowerCase();
  const found = SAMPLE_PLACES.filter((place) =>
    `${place.name} ${place.country ?? ""}`.toLowerCase().includes(needle),
  );
  return new Promise((resolve) => {
    window.setTimeout(() => {
      resolve(found);
    }, SAMPLE_SEARCH_LATENCY_MS);
  });
}

/** Where the sample lookup finds you. */
const SAMPLE_HERE: Place = {
  id: "here",
  name: "Amsterdam",
  country: "Netherlands",
  countryCode: "NL",
};
/** The sample lookup takes as long as a real one might. */
const SAMPLE_LOCATE_MS = 2400;

/** Resolves to the sample current location after a short pretend wait. */
export function sampleLocate(): Promise<Place> {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      resolve(SAMPLE_HERE);
    }, SAMPLE_LOCATE_MS);
  });
}
