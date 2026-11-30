/**
 * Mobile search: a search of one line, or of two that fold into a pill as the page scrolls.
 * Docs: https://airflib.com/components/mobile-search
 */
"use client";

import { useState } from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { placeFieldVars } from "../../lib/place-field";
import { SearchIcon } from "../../lib/place-icons";
import { RollingNote } from "../../lib/rolling-note";
import { TypedHint } from "../../lib/typed-hint";
import { useControllable } from "../../lib/use-controllable";
import { useEased } from "../../lib/use-eased";
import { useFoldScrub } from "../../lib/use-fold-scrub";
import { useMergedRef } from "../../lib/use-merged-ref";
import { playPressSound, useSound } from "../../lib/use-sound";
import { WaistPlate } from "../../lib/waist-plate";
import type {
  MobileSearchField,
  MobileSearchFields,
  MobileSearchProps,
} from "./mobile-search.types";
import "./mobile-search.css";

// ── Constants ─────────────────────────────

const DEFAULT_RADIUS_PX = 24;
const DEFAULT_EXPANDED_HEIGHT_PX = 113;
const DEFAULT_FOLDED_HEIGHT_PX = 56;
const DEFAULT_FOLD_AT_PX = DEFAULT_EXPANDED_HEIGHT_PX - DEFAULT_FOLDED_HEIGHT_PX;
/** One line or two, or a waist switched, takes as long as a fold does. */
const SWITCH_MS = 420;
const SUMMARY_SEPARATOR = " — ";
const HINT_SEPARATOR = " – ";
const NO_HINTS: readonly string[] = [];
/** A deep, dull tick, as through wool. */
const DEFAULT_SOUND_MUFFLE = 0.3;
const DEFAULT_SOUND_DURATION_MS = 10;
const DEFAULT_SOUND_GAIN = 0.15;
const SOUND_PLAYBACK_RATE = 1.48;
const DEFAULT_FIELD: MobileSearchField = {
  id: "search",
  label: "Search",
  hints: ["Barcelona", "Cape Town"],
};
const DEFAULT_LINE: MobileSearchFields = [DEFAULT_FIELD];
const DEFAULT_FIELDS: MobileSearchFields = [
  { id: "from", label: "Where from", value: "Amsterdam" },
  { id: "to", label: "Where to", hints: ["Barcelona", "Cape Town"] },
];

// ── Component ─────────────────────────────

export function MobileSearch({
  state: stateProp,
  defaultState = "expanded",
  onStateChange,
  fieldCount = "two",
  fields = fieldCount === "one" ? DEFAULT_LINE : DEFAULT_FIELDS,
  summary,
  onFieldSelect,
  onSummaryPress,
  scrollTarget,
  foldAt = DEFAULT_FOLD_AT_PX,
  radius,
  physics = true,
  foldOnScroll = true,
  waist: waistProp = true,
  fold = "left",
  dynamicText = true,
  tone = "light",
  sound = true,
  soundMuffle = DEFAULT_SOUND_MUFFLE,
  soundDuration = DEFAULT_SOUND_DURATION_MS,
  className,
  style,
  ref,
  ...rest
}: MobileSearchProps) {
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playTap = useSound("switch", {
    muffle: soundMuffle,
    durationMs: soundDuration,
    gain: DEFAULT_SOUND_GAIN,
    playbackRate: SOUND_PLAYBACK_RATE,
  });
  const single = fieldCount === "one" || fields[1] === undefined;
  // The fold's own road from two lines to one: height, waist, second row and pill on one number.
  const lineTo = single ? 1 : 0;
  const waistTo = waistProp && !single ? 1 : 0;
  const line = useEased(lineTo, SWITCH_MS);
  const waist = useEased(waistTo, SWITCH_MS);
  const switching = line !== lineTo || waist !== waistTo;
  const isLine = single && line === 1;
  // The second line keeps its words while it folds away, even where the next fields have only one.
  const [first = DEFAULT_FIELD, given] = fields;
  const [lastSecond, setLastSecond] = useState(given);
  if (given && given.id !== lastSecond?.id) setLastSecond(given);
  const second = given ?? (isLine ? undefined : lastSecond);
  const rows = second ? [first, second] : [first];
  const shown = single ? [first] : rows;
  const [foldState, setFoldState] = useControllable({
    value: stateProp,
    defaultValue: defaultState,
    onChange: onStateChange,
  });
  // One line is as small as it gets: it never folds. Two, fixed in place, are simply held open, as
  // if controlled, unless `state` says otherwise.
  const held = isLine
    ? "expanded"
    : (stateProp ?? (foldOnScroll ? undefined : "expanded"));
  const { rootRef, cutRef } = useFoldScrub({
    prefix: "--mobile-search",
    value: held,
    state: foldState,
    setState: setFoldState,
    initial: defaultState,
    scrollTarget,
    foldAt,
    radius,
    defaultRadius: DEFAULT_RADIUS_PX,
    physics,
    waist,
  });

  const mergedRef = useMergedRef(rootRef, ref);
  const isFolded = !single && (held ?? foldState) === "folded";
  const summaryText =
    summary ?? shown.map((field) => field.value ?? field.label).join(SUMMARY_SEPARATOR);
  const hinted = shown.find(
    (field) => field.value === undefined && field.hints !== undefined,
  );
  const typing = dynamicText && !isFolded && !switching;
  const rootStyle: CSSVariables = {
    ...placeFieldVars("mobile-search", tone),
    ...style,
    // Only a given prop writes the token: otherwise the stylesheet's, or the customer's, stands.
    ...(radius === undefined ? {} : { "--mobile-search-radius": px(radius) }),
    "--mobile-search-line-mix": line,
  };

  return (
    <div
      role="search"
      aria-label="Search"
      {...rest}
      ref={mergedRef}
      className={className ? `mobile-search ${className}` : "mobile-search"}
      style={rootStyle}
      data-state={isFolded ? "folded" : "expanded"}
      data-fold={fold}
      data-lines={single ? "one" : "two"}
      data-tone={tone}
      data-physics={physics ? "on" : "off"}
    >
      <WaistPlate prefix="mobile-search" cutRef={cutRef} />
      <SearchIcon prefix="mobile-search" />
      <ul className="mobile-search__rows" inert={isFolded}>
        {rows.map((field, position) => (
          <li
            // By place: one line and two may name their fields differently and are the same rows.
            key={position}
            className="mobile-search__item"
            inert={!shown.includes(field)}
          >
            <button
              type="button"
              className="mobile-search__row"
              aria-label={
                field.value === undefined ? field.label : `${field.label} ${field.value}`
              }
              onPointerDown={(event) => {
                pressTap(playTap, sound, event);
              }}
              onClick={(event) => {
                pressTap(playTap, sound, event);
                onFieldSelect?.(field.id);
              }}
            >
              <span className="mobile-search__text">
                <span
                  className={
                    field.value === undefined
                      ? "mobile-search__label"
                      : "mobile-search__value"
                  }
                >
                  <RollingNote
                    prefix="mobile-search"
                    text={field.value ?? field.label}
                    tail={(leaving) => (
                      <TypedHint
                        prefix="mobile-search"
                        separator={HINT_SEPARATOR}
                        lines={field.hints ?? NO_HINTS}
                        active={typing && !leaving && field === hinted}
                      />
                    )}
                  />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {isLine ? null : (
        <button
          type="button"
          className="mobile-search__summary"
          inert={!isFolded}
          onPointerDown={(event) => {
            pressTap(playTap, sound, event);
          }}
          onClick={(event) => {
            pressTap(playTap, sound, event);
            onSummaryPress?.();
          }}
        >
          <span className="mobile-search__summary-cluster">
            <SearchIcon prefix="mobile-search" className="mobile-search__summary-icon" />
            <span className="mobile-search__summary-words">{summaryText}</span>
          </span>
        </button>
      )}
    </div>
  );
}

// ── Internals ─────────────────────────────

function px(value: number): string {
  return `${String(value)}px`;
}
function pressTap(
  play: () => void,
  enabled: boolean,
  event: { type: string; button?: number; detail?: number },
) {
  if (enabled) playPressSound(play, event);
}
