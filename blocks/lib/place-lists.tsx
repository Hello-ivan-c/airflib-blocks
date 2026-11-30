/**
 * placeLists: the lists of a place search in one cell: a new list for each field, each answer and
 * each opening, each with the entrance it mounted with. On a field switch, and when an answer gives way to
 * the list before typing (nothing found, cleared), the old list shrinks away over the new one.
 * Each block passes its own class prefix.
 * Docs: https://airflib.com/docs/lib#place-lists
 */
"use client";

import { type ReactNode, useState } from "react";

import { useLaggedValue } from "./use-lagged-value";
import type { PlaceQueryStatus } from "./use-place-query";

/**
 * How a list comes in, fixed when it mounts: `rise` (results), `fade` (the list before typing),
 * `open` (with the screen), or `swap` (a field switch: it comes in as the old list shrinks away
 * over it). What each looks like is the block's CSS: Search screen grows the rows of an `open`
 * list in one after another when fullscreen, and fades the whole list in as a sheet lands.
 */
export type PlaceListEntrance = "rise" | "fade" | "open" | "swap";

interface PlaceListPaneProps {
  prefix: string;
  entrance: PlaceListEntrance;
  /** The list being switched away from: it shrinks away on top and takes no input. */
  leaving?: boolean;
  busy?: boolean;
  children: ReactNode;
}

/** One list of a place search. Its entrance never changes after mount, so rows never play it twice. */
export function PlaceListPane({
  prefix,
  entrance,
  leaving = false,
  busy = false,
  children,
}: PlaceListPaneProps) {
  const [mountedWith] = useState(entrance);
  return (
    <div
      className={`${prefix}__list`}
      data-entrance={mountedWith}
      data-leaving={leaving ? "" : undefined}
      aria-busy={busy}
      aria-hidden={leaving ? true : undefined}
      inert={leaving}
    >
      {children}
    </div>
  );
}

interface PlaceListsProps {
  prefix: string;
  /** The field being searched. */
  field: string;
  /** How long a switch takes, for the list switched away from to shrink away. */
  crossfadeMs: number;
  status: PlaceQueryStatus;
  /** Shown now. */
  open: boolean;
  /** Opening or closing now, and how many closings have played out (see useOpenings). */
  openings: { count: number; moving: "in" | "out" | null };
  busy: boolean;
  /** What a field shows before anything is typed. */
  startList: (field: string) => ReactNode;
  /** What typing shows. */
  results: ReactNode;
}

/**
 * A place search's lists, in one cell: a new list for each field, each answer and each opening, so
 * each comes in with its own entrance. On a field switch the old list shrinks away over the new
 * one, so nothing shifts and nothing blinks.
 */
export function PlaceLists({
  prefix,
  field,
  crossfadeMs,
  status,
  open,
  openings,
  busy,
  startList,
  results,
}: PlaceListsProps) {
  const [leavingField, switching] = useLaggedValue(field, crossfadeMs);
  const [leavingStatus, answering] = useLaggedValue(status, crossfadeMs);
  // The last answer as it stood, kept to leave: erased, the search has none left to draw it from.
  const [last, setLast] = useState({ now: status, shown: status, answer: results });
  if (last.now !== status) {
    setLast(
      status === "idle"
        ? { ...last, now: status }
        : { now: status, shown: status, answer: results },
    );
  }
  const answerLeaves = answering && status === "idle" && leavingStatus !== "idle" && open;
  // A list mounted while closed waits to open: it comes in as the screen does (paused until then, in CSS).
  const entrance: PlaceListEntrance =
    switching || answerLeaves
      ? "swap"
      : status !== "idle"
        ? "rise"
        : !open || openings.moving === "in"
          ? "open"
          : "fade";
  return (
    <div className={`${prefix}__lists`}>
      {answerLeaves ? (
        <PlaceListPane
          key={`${leavingField}:${last.shown}:${String(openings.count)}`}
          prefix={prefix}
          entrance="rise"
          leaving
        >
          {last.answer}
        </PlaceListPane>
      ) : switching && status === "idle" ? (
        <PlaceListPane
          key={`${leavingField}:${status}:${String(openings.count)}`}
          prefix={prefix}
          entrance="fade"
          leaving
        >
          {startList(leavingField)}
        </PlaceListPane>
      ) : null}
      <PlaceListPane
        key={`${field}:${status}:${String(openings.count)}`}
        prefix={prefix}
        entrance={entrance}
        busy={busy}
      >
        {status === "idle" ? startList(field) : results}
      </PlaceListPane>
    </div>
  );
}
