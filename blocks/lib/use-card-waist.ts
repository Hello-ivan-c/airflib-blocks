/**
 * useCardWaist: the waist of a two-field card that stands still, cut exactly as Mobile search cuts
 * it on a bar of the same size (lib/waist-cut), so a card that lands on that bar has its shape.
 * It lands as deep as that bar's (part folded, part cut), eases shut with the card's folding,
 * opens as quickly as a card lands back on its bar, and comes off whole. It is cut, corners with
 * it, for the height the card has in that frame. The block draws the card's plate with
 * lib/waist-plate; its CSS reads `--<prefix>-waist-{depth,radius,lead}`.
 * Docs: https://airflib.com/docs/lib#use-card-waist
 */
"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

import { useEased } from "./use-eased";
import { useStableCallback } from "./use-stable-callback";
import { paintWaist, waistCut } from "./waist-cut";

/** It closes with the card folding to one line. */
const SHUT_MS = 420;
/** It opens as a card put away lands on its bar, before that card has dissolved over it. */
const OPEN_MS = 160;

export function useCardWaist(
  prefix: string,
  /** How deep it is cut, 0–1. */
  waist: number,
  /** It takes that depth at once: unseen yet, it is landing on its bar. */
  atOnce: boolean,
): {
  cardRef: RefObject<HTMLDivElement | null>;
  cutRef: RefObject<HTMLSpanElement | null>;
} {
  const cardRef = useRef<HTMLDivElement>(null);
  const cutRef = useRef<HTMLSpanElement>(null);
  const open = useEased(waist, atOnce ? 0 : waist > 0 ? OPEN_MS : SHUT_MS);

  const paint = useStableCallback(() => {
    const card = cardRef.current;
    const plate = cutRef.current;
    if (!card || !plate) return;
    const name = (part: string) => `--${prefix}-waist-${part}`;
    if (open === 0) {
      card.style.removeProperty(name("radius"));
      card.style.removeProperty(name("lead"));
      plate.style.removeProperty("clip-path");
      card.parentElement?.style.removeProperty(name("depth"));
      return;
    }
    const look = getComputedStyle(card);
    const radius = Number.parseFloat(look.getPropertyValue(`--${prefix}-radius`)) || 0;
    const height = Number.parseFloat(look.height) || Infinity;
    const cut = waistCut(radius, height, open);
    paintWaist(plate, cut);
    card.parentElement?.style.setProperty(name("depth"), `${String(cut.depthPx)}px`);
    card.style.setProperty(name("radius"), `${String(cut.rightRadiusPx)}px`);
    card.style.setProperty(name("lead"), `${String(Math.min(radius, height / 2))}px`);
  });
  // Every render: the customer's radius token can change at any time.
  useLayoutEffect(paint);
  // And every height its rows pass through on their way, before it shows.
  useEffect(() => {
    const card = cardRef.current;
    if (!card || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      paint();
    });
    observer.observe(card);
    return () => {
      observer.disconnect();
    };
  }, [paint]);

  return { cardRef, cutRef };
}
