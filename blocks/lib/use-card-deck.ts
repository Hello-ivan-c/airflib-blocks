/**
 * useCardDeck: which cards a deck holds and which one is in front. The front index is
 * controlled or not, and always wrapped into range.
 * Docs: https://airflib.com/docs/lib#use-card-deck
 */
"use client";

import { useEffect } from "react";

import { type CardFace, wrapIndex } from "./card-deck";
import { useControllable } from "./use-controllable";

export interface UseCardDeckOptions<Item extends CardFace> {
  items: readonly Item[];
  /** Controlled front-card index. */
  value?: number | undefined;
  /** Uncontrolled start index. */
  defaultValue?: number | undefined;
  onValueChange?: ((index: number) => void) | undefined;
}

export interface CardDeck<Item extends CardFace> {
  total: number;
  /** Index of the front card, 0…total-1. */
  front: number;
  active: Item | undefined;
  /** Set the front card; any index is wrapped. */
  setIndex: (index: number) => void;
}

export function useCardDeck<Item extends CardFace>({
  items,
  value,
  defaultValue = 0,
  onValueChange,
}: UseCardDeckOptions<Item>): CardDeck<Item> {
  const [index, setIndex] = useControllable({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const front = wrapIndex(index, items.length);

  // Decode the photos now: showing a card large for the first time must not pay for decoding it
  // in the middle of an animation. Keyed by the photos, so an equal list in a new array is free.
  const photos = items.flatMap((face) => (face.image === undefined ? [] : [face.image]));
  const photosKey = photos.join("\n");
  useEffect(() => {
    for (const src of photosKey === "" ? [] : photosKey.split("\n")) {
      const image = new Image();
      image.src = src;
      void image.decode().catch(() => undefined);
    }
  }, [photosKey]);

  return { total: items.length, front, active: items[front], setIndex };
}
