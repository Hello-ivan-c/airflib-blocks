/**
 * cardDeck: the model of a deck of cards — slot math around the circle, and the cards each
 * one opens into. Slot 0 is the front card, 1 the one behind it, and so on.
 * Docs: https://airflib.com/docs/lib#card-deck
 */

import type { CSSProperties } from "react";

import type { CSSVariables } from "./css-variables";

// ── Faces: what a card shows, and what it opens into ──

/** What one card shows: its title and line, and its picture or colour. */
export interface CardFace {
  title: string;
  description: string;
  /** Ring and wash colour. Omit it with `image` to have it sampled from the photo. */
  accent?: string;
  image?: string;
  /** More photos after `image`, shown in turn where the block plays stories (lib/card-stories). */
  stories?: readonly string[];
}

/** A card of the deck. Opened, it becomes itself followed by its own `slides`. */
export interface DeckItem extends CardFace {
  /** Stable identity for React keys. */
  id: string;
  /** The cards it opens into after itself. Leave out for plain numbered ones. */
  slides?: readonly CardFace[];
}

/** Plain slides alternate lighter and darker than the cover's accent, this much per step. */
const SHADE_STEP_PERCENT = 9;

/** A card that can be told apart from every other card on screen, for keys and accents. */
export interface RowCard extends CardFace {
  id: string;
}

/**
 * The cards a deck card opens into, itself first: its own slides, or plain numbered ones in
 * shades of its accent, `count` cards in all. Ids are unique: `<item id>:<position>`.
 */
export function rowOf(item: DeckItem, count: number): RowCard[] {
  return spreadOf(item, count).map((face, position) => ({
    ...face,
    id: position === 0 ? item.id : `${item.id}:${String(position)}`,
  }));
}

function spreadOf(item: DeckItem, count: number): CardFace[] {
  if (item.slides) return [item, ...item.slides];
  const total = Math.max(Math.floor(count), 1);
  return Array.from({ length: total }, (_, position) =>
    position === 0 ? item : plainSlide(item, position, total),
  );
}

function plainSlide(item: DeckItem, position: number, total: number): CardFace {
  const shade = position % 2 === 0 ? "black" : "white";
  const accent = item.accent
    ? {
        accent: `color-mix(in srgb, ${item.accent}, ${shade} ${String(position * SHADE_STEP_PERCENT)}%)`,
      }
    : {};
  return {
    title: item.title,
    description: `${String(position + 1)} / ${String(total)}`,
    ...accent,
  };
}

// ── Slots: where each card of the stack sits ──

/** How many cards behind the front one are drawn in a stack. */
export const STACK_DEPTH_MAX = 5;

/** Wrap any index (negative included) into 0…total-1. */
export function wrapIndex(index: number, total: number): number {
  if (total === 0) return 0;
  return ((index % total) + total) % total;
}

/** Slot of a card, or null when it sits deeper than `depth` and is not drawn. */
export function deckSlot(
  itemIndex: number,
  frontIndex: number,
  total: number,
  depth: number = STACK_DEPTH_MAX,
): number | null {
  if (total === 0) return null;
  const slot = wrapIndex(itemIndex - frontIndex, total);
  return slot <= depth ? slot : null;
}

export interface DeckLook {
  layout: "deck" | "isometric";
  /** Isometric pitch and yaw in degrees; a flat deck ignores them. */
  angleX?: number | undefined;
  angleY?: number | undefined;
  /** Corner radius in px. */
  radius?: number | undefined;
}

/** The custom properties a deck's look needs, merged over the caller's own `style`. */
export function deckStyle(
  prefix: string,
  look: DeckLook,
  style?: CSSProperties,
): CSSVariables {
  const result: CSSVariables = { ...style };
  if (look.radius !== undefined) {
    result[`--${prefix}-radius`] = `${String(look.radius)}px`;
  }
  if (look.layout === "deck") {
    result[`--${prefix}-tilt-x`] = "0deg";
    result[`--${prefix}-tilt-y`] = "0deg";
  } else {
    if (look.angleX !== undefined) {
      result[`--${prefix}-tilt-x`] = `${String(look.angleX)}deg`;
    }
    if (look.angleY !== undefined) {
      result[`--${prefix}-tilt-y`] = `${String(look.angleY)}deg`;
    }
  }
  return result;
}
