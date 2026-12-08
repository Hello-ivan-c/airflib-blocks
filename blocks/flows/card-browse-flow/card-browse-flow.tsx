/**
 * Card browse flow: a deck you fling through, whose front card opens into a row of its own cards.
 * The row unfolds out of the deck's front card and folds back into it; Close or Escape folds it.
 * Docs: https://airflib.com/flows/card-browse-flow
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { CardStack } from "../../components/card-stack";
import { StoriesSlider } from "../../components/stories-slider";
import { rowOf, wrapIndex } from "../../lib/card-deck";
import { STORY_MS } from "../../lib/card-stories";
import type { CSSVariables } from "../../lib/css-variables";
import { given } from "../../lib/given";
import { SAMPLE_TRIPS } from "../../lib/sample-trips";
import { useControllable } from "../../lib/use-controllable";
import type { CardBrowseFlowProps } from "./card-browse-flow.types";
import "./card-browse-flow.css";

// ── Constants ─────────────────────────────

const SLIDE_COUNT_DEFAULT = 5;

/**
 * The flow's sizes and paint, one property each (card-browse-flow.css), handed to the deck and the
 * row under their own documented names, so the card the row opens out of and the row's first card
 * can never drift apart.
 */
const STACK_STYLE: CSSVariables = {
  "--card-stack-card-width": "var(--card-browse-flow-card-width)",
  "--card-stack-scale": "var(--card-browse-flow-stack-scale)",
  "--card-stack-height": "var(--card-browse-flow-stack-height)",
  "--card-stack-photo-bleed": "var(--card-browse-flow-parallax)",
  "--card-stack-accent": "var(--card-browse-flow-accent)",
  "--card-stack-text": "var(--card-browse-flow-text)",
  "--card-stack-muted": "var(--card-browse-flow-muted)",
  "--card-stack-edge": "var(--card-browse-flow-edge)",
  "--card-stack-edge-width": "var(--card-browse-flow-edge-width)",
  "--card-stack-shadow": "var(--card-browse-flow-shadow)",
  "--card-stack-ambient": "var(--card-browse-flow-ambient)",
};
const SLIDER_STYLE: CSSVariables = {
  "--stories-slider-card-width": "var(--card-browse-flow-card-width)",
  "--stories-slider-height": "var(--card-browse-flow-row-height)",
  "--stories-slider-parallax": "var(--card-browse-flow-parallax)",
  "--stories-slider-accent": "var(--card-browse-flow-accent)",
  "--stories-slider-text": "var(--card-browse-flow-text)",
  "--stories-slider-muted": "var(--card-browse-flow-muted)",
  "--stories-slider-edge": "var(--card-browse-flow-edge)",
  "--stories-slider-edge-width": "var(--card-browse-flow-edge-width)",
  "--stories-slider-shadow": "var(--card-browse-flow-shadow)",
  "--stories-slider-ambient": "var(--card-browse-flow-ambient)",
};

// ── Component ─────────────────────────────

export function CardBrowseFlow({
  items = SAMPLE_TRIPS,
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
  parallax = true,
  storyMs = STORY_MS,
  content = true,
  buttonLabel = "Select",
  onSelect,
  sound = true,
  slots = {},
  className,
  style,
  ...rest
}: CardBrowseFlowProps) {
  const { stack: Stack = CardStack, slider: Slider = StoriesSlider } = slots;
  const frontRef = useRef<HTMLDivElement | null>(null);
  const [rawIndex, setIndex] = useControllable({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const index = wrapIndex(rawIndex, items.length);
  const [open, setOpen] = useControllable({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [slide, setSlide] = useControllable({
    value: slideProp,
    defaultValue: defaultSlide,
    onChange: onSlideChange,
  });
  // What the row last finished doing. Until it has landed back, the deck keeps its front card
  // hidden: one card and one shadow on screen at a time.
  const [landedOpen, setLandedOpen] = useState(open);
  const rowUp = open || landedOpen;
  // Folded, the row waits for a swipe to land before it takes the new front card's cards: their
  // photos would cost Safari a tenth of a second in the very frame the card leaves. The deck says
  // when its cards have glided to their places.
  const [landedIndex, setLandedIndex] = useState(index);
  const rowFront = rowUp ? index : wrapIndex(landedIndex, items.length);
  const row = useMemo(() => {
    const front = items[rowFront];
    return front ? rowOf(front, slideCount) : [];
  }, [items, rowFront, slideCount]);

  // However it folded, by Close or by a new `open`, the row next opens at its first card.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (!open && slide !== 0) setSlide(0);
  }, [open, slide, setSlide]);

  const changeOpen = (next: boolean) => {
    if (slide !== 0) setSlide(0);
    setOpen(next);
  };
  // One shared token reaches both components: the radius, where it is set.
  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { "--airflib-radius": `${String(radius)}px` }),
    // Through the flow's own property, so the deck's photos lose their bleed with the row's trail.
    ...(parallax ? {} : { "--card-browse-flow-parallax": "0px" }),
  };

  return (
    <div
      {...rest}
      className={className ? `card-browse-flow ${className}` : "card-browse-flow"}
      data-flow="card-browse-flow"
      style={rootStyle}
    >
      <Stack
        items={items}
        value={index}
        onValueChange={setIndex}
        onOpen={(tapped) => {
          onOpen?.(tapped);
          changeOpen(true);
        }}
        onSettle={setLandedIndex}
        open={open}
        frontHidden={rowUp}
        frontRef={frontRef}
        layout={layout}
        loop={loop}
        content={content}
        sound={sound}
        style={STACK_STYLE}
        // Options not given stay unset, so the deck keeps its own defaults.
        {...given({ onSwap, angleX, angleY })}
      />
      <Slider
        items={row}
        value={slide}
        onValueChange={setSlide}
        open={open}
        onClose={() => {
          changeOpen(false);
        }}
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
        style={SLIDER_STYLE}
        {...given({ gap })}
      />
    </div>
  );
}
