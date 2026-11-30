/**
 * sampleTrips: a few weekend plans, so card blocks look finished before an app passes its own
 * cards. Replace them with your own `items`.
 * Docs: https://airflib.com/docs/lib#sample-trips
 */

import type { DeckItem } from "./card-deck";

/** Three plans for a deck, each in its own colour. */
export const SAMPLE_TRIPS: readonly DeckItem[] = [
  {
    id: "lisbon",
    title: "Lisbon golden hour",
    description: "Trams, miradouros, pasteis at sunset.",
    accent: "#c47a3a",
  },
  {
    id: "kyoto",
    title: "Kyoto temple loop",
    description: "Bamboo paths, quiet shrines, matcha.",
    accent: "#5f8f6b",
  },
  {
    id: "bergen",
    title: "Bergen fjord day",
    description: "Bryggen colours, funicular, harbour soup.",
    accent: "#4a7fa5",
  },
];
