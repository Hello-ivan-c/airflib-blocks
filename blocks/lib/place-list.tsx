/**
 * placeList: what a place search lists around its rows: before anything is typed (the lead row,
 * recents, suggestions, or their stand-ins), and as you type (stand-ins while it searches, the
 * places found, or a notice when there are none: lib/place-notice). The cell that swaps these lists
 * is lib/place-lists.
 * Each block passes its own class prefix.
 * Docs: https://airflib.com/docs/lib#place-list
 */
"use client";

import type { ReactNode } from "react";

import type { PlaceLabels } from "./place-labels";
import { type PlaceEmptyProps, PlaceEmpty, PlaceProblem } from "./place-notice";
import {
  LeadRow,
  type PlaceAction,
  PlaceRows,
  PlaceSection,
  type PlaceRowsProps,
  SkeletonRows,
} from "./place-row";
import type { Place, PlaceQueryStatus } from "./use-place-query";

interface PlaceStartListProps extends Omit<PlaceRowsProps, "places" | "firstIndex"> {
  /** A row of the app's own before everything else (such as a "use my location" row). */
  start?: ReactNode;
  /** The first row: where you are, or a pick made for you. */
  lead: PlaceAction | undefined;
  recent: readonly Place[];
  suggested: readonly Place[];
  recentTitle: string;
  suggestedTitle: string;
  /** Lists still on their way: every row is a stand-in, under the same titles. */
  loading: boolean;
  /** How many stand-ins to show for suggestions not known yet. */
  skeletonCount: number;
}

/**
 * What a place search shows before anything is typed: the lead row, recents, then suggestions. Each
 * row's place in the whole list staggers its entrance, so they come in one after another.
 */
export function PlaceStartList({
  start,
  lead,
  recent,
  suggested,
  recentTitle,
  suggestedTitle,
  loading,
  skeletonCount,
  ...row
}: PlaceStartListProps) {
  const { prefix } = row;
  const suggestedFirst = 1 + recent.length;
  return (
    <>
      {start ? <div className={`${prefix}__start`}>{start}</div> : null}
      {lead ? (
        loading ? (
          <SkeletonRows prefix={prefix} count={1} firstIndex={0} />
        ) : (
          <LeadRow prefix={prefix} action={lead} onPress={row.onPress ?? noPress} />
        )
      ) : null}
      {recent.length > 0 ? (
        <PlaceSection prefix={prefix} title={recentTitle}>
          {loading ? (
            <SkeletonRows prefix={prefix} count={recent.length} firstIndex={1} />
          ) : (
            <PlaceRows {...row} places={recent} firstIndex={1} />
          )}
        </PlaceSection>
      ) : null}
      <PlaceSection prefix={prefix} title={suggestedTitle}>
        {loading ? (
          <SkeletonRows
            prefix={prefix}
            count={suggested.length || skeletonCount}
            firstIndex={suggestedFirst}
          />
        ) : (
          <PlaceRows {...row} places={suggested} firstIndex={suggestedFirst} />
        )}
      </PlaceSection>
    </>
  );
}

interface PlaceResultsProps
  extends
    Omit<PlaceRowsProps, "places" | "firstIndex">,
    Omit<PlaceEmptyProps, "prefix" | "title" | "clearLabel" | "onPress"> {
  /** Where the search for what is typed stands. */
  status: Exclude<PlaceQueryStatus, "idle">;
  places: readonly Place[];
  skeletonCount: number;
  labels: Pick<
    PlaceLabels,
    "empty" | "clear" | "failed" | "failedNote" | "offline" | "offlineNote" | "retry"
  >;
  /** Ask again after a failed search. */
  onRetry: () => void;
}

/** What typing shows: stand-ins while it searches, the places found, a way on when none are, or what went wrong. */
export function PlaceResults({
  status,
  places,
  skeletonCount,
  labels,
  onRetry,
  sound,
  action,
  onClear,
  ...row
}: PlaceResultsProps) {
  const { prefix } = row;
  const onPress = row.onPress ?? noPress;
  if (status === "loading") {
    return <SkeletonRows prefix={prefix} count={skeletonCount} firstIndex={0} />;
  }
  if (status === "failed") {
    return (
      <PlaceProblem
        prefix={prefix}
        title={labels.failed}
        note={labels.failedNote}
        retryLabel={labels.retry}
        onRetry={onRetry}
        onPress={onPress}
      />
    );
  }
  if (status === "offline") {
    return (
      <PlaceProblem
        prefix={prefix}
        title={labels.offline}
        note={labels.offlineNote}
        retryLabel={labels.retry}
        onRetry={onRetry}
        onPress={onPress}
      />
    );
  }
  if (places.length > 0) return <PlaceRows {...row} places={places} firstIndex={0} />;
  return (
    <PlaceEmpty
      prefix={prefix}
      title={labels.empty}
      clearLabel={labels.clear}
      sound={sound ?? true}
      action={action}
      onClear={onClear}
      onPress={onPress}
    />
  );
}

function noPress(): void {
  // No press feedback was asked for.
}
