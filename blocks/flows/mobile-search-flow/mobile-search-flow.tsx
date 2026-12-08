/**
 * Mobile search flow: a search of one line or two that folds into a pill as the page scrolls, and
 * opens into a full search screen when a field is tapped. It can start from where you are; with two
 * lines, searched together or one step after the other, "Inspire me" rolls a place into the second.
 * Docs: https://airflib.com/flows/mobile-search-flow
 */
"use client";

import { memo, useMemo, useRef, useState } from "react";

import { LocateButton } from "../../components/locate-button";
import { SearchScreen } from "../../components/search-screen";
import {
  MobileSearch,
  type MobileSearchField,
  type MobileSearchFields,
} from "../../components/mobile-search";
import { WordReel } from "../../components/word-reel";
import type { CSSVariables } from "../../lib/css-variables";
import { given } from "../../lib/given";
import { crossFadeIn, FADED_OUT } from "../../lib/cross-fade";
import { sampleLocate } from "../../lib/sample-places";
import { RestWhileCovered } from "../../lib/rest-while-covered";
import { ScreenLayer } from "../../lib/screen-layer";
import { useControllable } from "../../lib/use-controllable";
import { PIN_WHOLE_BY_MS } from "../../lib/locate-glyph";
import { useLateLocate } from "../../lib/use-late-locate";
import { usePickedFields } from "../../lib/use-picked-fields";
import { useStableCallback } from "../../lib/use-stable-callback";
import type { MobileSearchFlowProps } from "./mobile-search-flow.types";
import "./mobile-search-flow.css";

// ── Constants ─────────────────────────────

const DEFAULT_RADIUS_PX = 20;
/** How long a place the reel landed on stays in view before the search moves on. */
const REEL_HOLD_MS = 900;
/** The pin, once whole, is seen for this long before the search moves on: shorter than at rest, as the place is already in the field. */
const PIN_SEEN_MS = 300;
/**
 * How long a place the pin dropped on stays in view: the pin takes its time to set down
 * (lib/locate-glyph), so the search waits until it is whole, its sound heard, and a short beat more.
 */
const PIN_HOLD_MS = PIN_WHOLE_BY_MS + PIN_SEEN_MS;
const FIRST_FIELD: MobileSearchField = {
  id: "from",
  label: "Search",
  hints: ["Barcelona", "Cape Town"],
};
const DEFAULT_LINE: MobileSearchFields = [FIRST_FIELD];
const SECOND_FIELD: MobileSearchField = { id: "to", label: "Where to" };
const DEFAULT_FIELDS: MobileSearchFields = [
  { id: "from", label: "Where from" },
  { id: "to", label: "Where to", hints: ["Barcelona", "Cape Town"] },
];

/** The default search, drawn again only when its own props change: opening the screen leaves it be. */
const SteadyMobileSearch = memo(MobileSearch);

// ── Component ─────────────────────────────

export function MobileSearchFlow({
  fieldCount = "steps",
  fields = fieldCount === "one" ? DEFAULT_LINE : DEFAULT_FIELDS,
  summary,
  onStateChange,
  onFieldSelect,
  onPlaceChange,
  onLocate = sampleLocate,
  search,
  recent,
  suggested,
  inspireWords,
  scrollTarget,
  foldAt,
  fold = "left",
  dynamicText = true,
  tone = "light",
  physics = true,
  foldOnScroll = true,
  waist = true,
  presentation = "fullscreen",
  dismiss = "close",
  screenRoot,
  radius = DEFAULT_RADIUS_PX,
  sound = true,
  slots = {},
  open: openProp,
  onOpenChange,
  field: fieldProp,
  onFieldChange,
  query,
  onQueryChange,
  places,
  onPlacesChange,
  className,
  style,
  ...rest
}: MobileSearchFlowProps) {
  const {
    search: Search = SteadyMobileSearch,
    screen: Screen = SearchScreen,
    inspire: Inspire = WordReel,
    locate: Locate = LocateButton,
  } = slots;
  const [open, setOpen] = useControllable({
    value: openProp,
    defaultValue: false,
    onChange: onOpenChange,
  });
  const [field, setField] = useControllable({
    value: fieldProp,
    defaultValue: (fields[0] ?? FIRST_FIELD).id,
    onChange: onFieldChange,
  });
  const [inspire, setInspire] = useState<"off" | "rolling" | "landed">("off");
  const single = fieldCount === "one";
  const [first = FIRST_FIELD, second = SECOND_FIELD] = fields;
  const pair = useMemo(() => [first, second] as const, [first, second]);
  // A place the reel or the pin set stays in view a moment, each for its own time; then the search
  // fills the other field, or closes.
  const [landedHoldMs, setLandedHoldMs] = useState(REEL_HOLD_MS);
  const picks = usePickedFields(pair, {
    picked: places,
    onPickedChange: onPlacesChange,
    onPick: onPlaceChange,
    holdMs: landedHoldMs,
    onMoveOn: (next) => {
      setInspire("off");
      if (single || next === null) setOpen(false);
      else setField(next);
    },
  });
  const locating = useLateLocate(onLocate, {
    inFirstField: picks.filled[0].value,
    land: (name) => {
      setLandedHoldMs(PIN_HOLD_MS);
      picks.land(first.id, name);
    },
    fill: (name) => {
      picks.pick(first.id, name);
    },
  });
  const searchRef = useRef<HTMLDivElement>(null);
  // One shared token reaches every part of the flow, the screen drawn over the page included.
  const tokens: CSSVariables = { "--airflib-radius": `${String(radius)}px` };

  // The search does not change as the screen opens: with callbacks that keep one identity, it is
  // not drawn again in the frame that opens the screen (see SteadyMobileSearch).
  const openOn = useStableCallback((id: string) => {
    locating.movedOn();
    picks.cancelHold();
    setField(id);
    setInspire("off");
    setOpen(true);
  });
  const selectField = useStableCallback((id: string) => {
    onFieldSelect?.(id);
    openOn(id);
  });
  const pressSummary = useStableCallback(() => {
    openOn(first.id);
  });

  const screen = (
    <Screen
      fields={picks.filled}
      fieldCount={fieldCount}
      field={field}
      onFieldChange={(id) => {
        locating.movedOn();
        picks.cancelHold();
        setField(id);
        setInspire("off");
      }}
      open={open}
      // Closed mid-roll, the reel stops where it is: nothing lands in a screen that is gone.
      onOpenChange={(next) => {
        locating.movedOn();
        picks.cancelHold();
        setOpen(next);
        if (!next) setInspire("off");
      }}
      presentation={presentation}
      dismiss={dismiss}
      style={crossFadeIn("search-screen")}
      // The flow's own layer decides where the screen is drawn: it covers that layer.
      cover="container"
      tone={tone}
      waist={waist}
      from={searchRef}
      onSelect={(id, place) => {
        locating.movedOn();
        picks.pick(id, place.name);
      }}
      onFieldClear={(id) => {
        locating.movedOn();
        picks.clear(id);
      }}
      onInspire={() => {
        setInspire("rolling");
      }}
      onLocate={locating.locate}
      // Your own places and query, where given; the screen keeps its own defaults otherwise.
      {...given({ search, recent, suggested, query })}
      onQueryChange={(next) => {
        // Words typed while the location is looked up: the visitor is busy here.
        if (next) locating.movedOn();
        onQueryChange?.(next);
      }}
      {...given({ labels: single ? { search: first.label } : undefined })}
      {...given({
        inspire:
          inspire === "off" ? undefined : (
            <Inspire
              bare
              direction="up"
              {...given({ items: inspireWords })}
              rolling={inspire === "rolling"}
              onLand={(item) => {
                setLandedHoldMs(REEL_HOLD_MS);
                picks.land(second.id, item);
                setInspire("landed");
              }}
              sound={sound}
            />
          ),
      })}
      start={
        <Locate
          phase={locating.phase}
          onClick={locating.locate}
          tone={tone}
          sound={sound}
        />
      }
      sound={sound}
    />
  );

  return (
    <div
      {...rest}
      className={className ? `mobile-search-flow ${className}` : "mobile-search-flow"}
      data-flow="mobile-search-flow"
      style={{ ...style, ...tokens }}
    >
      <RestWhileCovered open={open}>
        {(rests) => (
          <Search
            {...(open && presentation === "fullscreen" ? { style: FADED_OUT } : {})}
            ref={searchRef}
            fields={picks.filled}
            fieldCount={single ? "one" : "two"}
            onFieldSelect={selectField}
            onSummaryPress={pressSummary}
            radius={radius}
            sound={sound}
            fold={fold}
            // The search shows through an opening or closing screen: its hints change only covered.
            dynamicText={dynamicText && !rests}
            tone={tone}
            physics={physics}
            foldOnScroll={foldOnScroll}
            waist={waist}
            // Options not given stay unset, so the search keeps its own defaults.
            {...given({ scrollTarget, summary, foldAt, onStateChange })}
          />
        )}
      </RestWhileCovered>
      <ScreenLayer root={screenRoot} flow="mobile-search-flow" style={tokens}>
        {screen}
      </ScreenLayer>
    </div>
  );
}
