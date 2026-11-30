/**
 * placeRow: how one place looks in a list: its mark (the country's flag, or a short mark), its name with the typed part picked out,
 * its country, and an optional pill at the end; the lead row that starts a list (a pick made for
 * you) with its icon; and the shimmering stand-in shown while places load.
 * Each block passes its own class prefix, so the markup carries that block's names
 * (`search-screen__row`, `search-screen__skeleton`).
 * Docs: https://airflib.com/docs/lib#place-row
 */

"use client";

import { type ReactNode, useState } from "react";

import { CountryFlag } from "./country-flag";
import type { CSSVariables } from "./css-variables";
import { DiceGlyph } from "./dice-glyph";
import { LocateIcon } from "./locate-glyph";
import type { PlaceLabels } from "./place-labels";

import { matchParts, type Place } from "./use-place-query";

interface PlaceRowProps {
  prefix: string;
  place: Place;
  /** The text typed so far: the matching part of the name is shown in full ink. */
  query: string;
  /** Place in the list: rows rise in one after another. @default 0 */
  index?: number;
  /** The place's pill is shown. @default true */
  badged?: boolean;
  onPick: (place: Place) => void;
  onPress?: (event: { type: string; button?: number; detail?: number }) => void;
}

/** One pickable place: a full-width button. */
export function PlaceRow({
  prefix,
  place,
  query,
  index = 0,
  badged = true,
  onPick,
  onPress,
}: PlaceRowProps) {
  const { before, match, after } = matchParts(place.name, query);
  return (
    <button
      type="button"
      className={`${prefix}__row`}
      style={rowIndexStyle(prefix, index)}
      onPointerDown={onPress}
      onClick={(event) => {
        onPress?.(event);
        onPick(place);
      }}
    >
      <span className={`${prefix}__mark`} aria-hidden="true">
        <CountryFlag
          code={place.countryCode}
          className={`${prefix}__flag`}
          fallback={place.flag ?? place.name.charAt(0)}
        />
      </span>
      <span className={`${prefix}__text`}>
        <span className={`${prefix}__name`} data-matched={match === "" ? undefined : ""}>
          {before}
          {match === "" ? null : <mark className={`${prefix}__match`}>{match}</mark>}
          {after}
        </span>
        {place.country ? (
          <span className={`${prefix}__country`}>{place.country}</span>
        ) : null}
      </span>
      {badged && place.badge ? (
        <span className={`${prefix}__badge`}>{place.badge}</span>
      ) : null}
    </button>
  );
}

/** A row-shaped stand-in while places load: a mark and two lines, with light passing over. */
export function SkeletonRow({ prefix, index = 0 }: { prefix: string; index?: number }) {
  return (
    <div
      className={`${prefix}__skeleton`}
      style={rowIndexStyle(prefix, index)}
      aria-hidden="true"
    >
      <span className={`${prefix}__skeleton-mark`} />
      <span className={`${prefix}__skeleton-lines`}>
        <span className={`${prefix}__skeleton-line`} />
        <span className={`${prefix}__skeleton-line`} data-short="" />
      </span>
    </div>
  );
}

export interface PlaceRowsProps extends Omit<PlaceRowProps, "place" | "index"> {
  places: readonly Place[];
  /** The first row's place in the whole list, so entrances keep staggering across sections. */
  firstIndex: number;
}

/** A run of place rows. */
export function PlaceRows({ places, firstIndex, ...row }: PlaceRowsProps) {
  return places.map((place, index) => (
    <PlaceRow key={place.id} {...row} place={place} index={firstIndex + index} />
  ));
}

/** A run of stand-in rows while places load. */
export function SkeletonRows({
  prefix,
  count,
  firstIndex,
}: {
  prefix: string;
  count: number;
  firstIndex: number;
}) {
  return Array.from({ length: count }, (_, index) => (
    <SkeletonRow key={index} prefix={prefix} index={firstIndex + index} />
  ));
}

/** A titled group of rows. */
export function PlaceSection({
  prefix,
  title,
  children,
}: {
  prefix: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={`${prefix}__section`} aria-label={title}>
      <h3 className={`${prefix}__section-title`}>{title}</h3>
      {children}
    </section>
  );
}

/** Something to do instead of picking a row, such as letting a place be picked for you. */
export interface PlaceAction {
  /** Drawn with the number of times the row has been pressed, so the icon can answer a press. */
  icon: (presses: number) => ReactNode;
  title: string;
  /** The line under the title, where the action is a row. */
  note?: string;
  onClick: () => void;
}

/** "Inspire me": lets a place be picked for you. */
export function inspireAction(
  prefix: string,
  labels: PlaceLabels,
  onClick: () => void,
): PlaceAction {
  return {
    icon: (presses) => <DiceGlyph prefix={prefix} rolls={presses} />,
    title: labels.inspire,
    note: labels.inspireNote,
    onClick,
  };
}

/** "Current location": start from where you are. Offered as a button, so it has no note. */
export function locateAction(
  prefix: string,
  labels: PlaceLabels,
  onClick: () => void,
): PlaceAction {
  return { icon: () => <LocateIcon prefix={prefix} />, title: labels.locate, onClick };
}

interface LeadRowProps {
  prefix: string;
  action: PlaceAction;
  onPress: (event: { type: string; button?: number; detail?: number }) => void;
}

/** The first row of a list. */
export function LeadRow({ prefix, action, onPress }: LeadRowProps) {
  const [presses, setPresses] = useState(0);
  return (
    <button
      type="button"
      className={`${prefix}__lead`}
      style={rowIndexStyle(prefix, 0)}
      onPointerDown={onPress}
      onClick={(event) => {
        onPress(event);
        setPresses(presses + 1);
        action.onClick();
      }}
    >
      <span className={`${prefix}__lead-icon`} aria-hidden="true">
        {action.icon(presses)}
      </span>
      <span className={`${prefix}__text`}>
        <span className={`${prefix}__name`}>{action.title}</span>
        {action.note ? <span className={`${prefix}__country`}>{action.note}</span> : null}
      </span>
    </button>
  );
}

/** `--<prefix>-row-index` on a row, for CSS to delay its entrance by its place in the list. */
function rowIndexStyle(prefix: string, index: number): CSSVariables {
  return { [`--${prefix}-row-index`]: String(index) };
}
