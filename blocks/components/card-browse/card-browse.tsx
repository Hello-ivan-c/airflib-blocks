/**
 * Card browse: a deck you fling through, whose front card opens into a row of cards; or always
 * that row, or always that deck.
 * Fling for the next card; tap the front one to open it; Close or Escape folds it back.
 * Docs: https://airflib.com/components/card-browse
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { rowOf, wrapIndex } from "../../lib/card-deck";
import { STORY_MS } from "../../lib/card-stories";
import type { CSSVariables } from "../../lib/css-variables";
import { SAMPLE_TRIPS } from "../../lib/sample-trips";
import { useControllable } from "../../lib/use-controllable";
import { useLaggedValue } from "../../lib/use-lagged-value";
import type { CardBrowseProps } from "./card-browse.types";
import { CardBrowseRow } from "./parts/row";
import { CardBrowseStack } from "./parts/stack";
import "./card-browse.css";

// ── Constants ─────────────────────────────

const SLIDE_COUNT_DEFAULT = 5;
/** A swipe has played out by then: the deck's slot glide and a little over. */
const SWAP_SETTLES_MS = 560;

// ── Component ─────────────────────────────

export function CardBrowse({
  items = SAMPLE_TRIPS,
  expand = "tap",
  slideCount = SLIDE_COUNT_DEFAULT,
  value,
  defaultValue = 0,
  onValueChange,
  onSwap,
  onOpen,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  slide: slideProp,
  defaultSlide = 0,
  onSlideChange,
  layout = "deck",
  loop = true,
  angleX,
  angleY,
  radius,
  gap,
  stories = true,
  storyMs = STORY_MS,
  content = true,
  buttonLabel = "Select",
  onSelect,
  sound = true,
  className,
  style,
  ...rest
}: CardBrowseProps) {
  const frontRef = useRef<HTMLDivElement | null>(null);
  const [rawIndex, setIndex] = useControllable({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const index = wrapIndex(rawIndex, items.length);
  const [tapOpen, setTapOpen] = useControllable({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [slide, setSlide] = useControllable({
    value: slideProp,
    defaultValue: defaultSlide,
    onChange: onSlideChange,
  });
  const always = expand === "always";
  const open = always || (expand === "tap" && tapOpen);
  // What the row last finished doing. Until it has landed back, the deck keeps its front card
  // hidden: one card and one shadow on screen at a time.
  const [landedOpen, setLandedOpen] = useState(open);
  const rowUp = open || landedOpen;
  // Folding, the row keeps the cards it was open with.
  const [spreadAll, setSpreadAll] = useState(always);
  if (open && spreadAll !== always) setSpreadAll(always);
  // Folded, the row waits for a swipe to land before it takes the new front card's cards: their
  // photos would cost Safari a tenth of a second in the very frame the card leaves.
  const [landedIndex] = useLaggedValue(index, SWAP_SETTLES_MS);
  const rowFront = rowUp ? index : wrapIndex(landedIndex, items.length);
  // A deck that never opens draws no row cards at all.
  const rowDrawn = rowUp || expand === "tap";
  // The same cards through an unfold and a fold: new ones would redraw every card in the landing frame.
  const rowOfItems = rowUp && spreadAll;
  const row = useMemo(() => {
    const front = items[rowFront];
    if (!front || !rowDrawn) return [];
    if (rowOfItems) {
      return [...items.slice(rowFront), ...items.slice(0, rowFront)];
    }
    return rowOf(front, slideCount);
  }, [items, rowFront, rowDrawn, rowOfItems, slideCount]);

  // However it folded, by Close or by another `expand`, the row next opens at its first card.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (!open && slide !== 0) setSlide(0);
  }, [open, slide, setSlide]);

  // Standing open, the deck is only the card the row would fold back into.
  const deckAtRest = !(always && landedOpen);
  const front = items[index];
  const deck = deckAtRest || !front ? items : [front];

  const changeOpen = (next: boolean) => {
    if (slide !== 0) setSlide(0);
    setTapOpen(next);
  };
  const openable = expand === "tap" || onOpen !== undefined;
  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { "--card-browse-radius": `${String(radius)}px` }),
    ...(gap === undefined ? {} : { "--card-browse-gap": `${String(gap)}px` }),
  };

  return (
    <div
      {...rest}
      className={className ? `card-browse ${className}` : "card-browse"}
      style={rootStyle}
      data-expand={expand}
    >
      <CardBrowseStack
        items={deck}
        value={deckAtRest ? index : 0}
        onValueChange={setIndex}
        onSwap={onSwap}
        onOpen={
          openable
            ? (tapped) => {
                onOpen?.(tapped);
                if (expand === "tap") changeOpen(true);
              }
            : undefined
        }
        open={open}
        frontHidden={rowUp}
        frontRef={frontRef}
        layout={layout}
        loop={loop}
        angleX={angleX}
        angleY={angleY}
        content={content}
        sound={sound}
      />
      <CardBrowseRow
        items={row}
        value={slide}
        onValueChange={setSlide}
        open={open}
        onClose={
          always
            ? undefined
            : () => {
                changeOpen(false);
              }
        }
        onSettle={setLandedOpen}
        from={frontRef}
        stories={stories}
        storyMs={storyMs}
        content={content}
        buttonLabel={buttonLabel}
        onSelect={(card) => {
          onSelect?.(index, card);
        }}
        sound={sound}
      />
    </div>
  );
}
