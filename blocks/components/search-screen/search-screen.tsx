/**
 * Search screen: two stacked search fields over a list of results, such as where from and where to.
 * Tap a field to search it; type to find a place, start from where you are, or let it pick for you.
 * Docs: https://airflib.com/components/search-screen
 */
"use client";

import { useRef } from "react";

import { placeFieldVars } from "../../lib/place-field";
import { PlaceFields } from "../../lib/place-fields";
import { PlaceResults, PlaceStartList } from "../../lib/place-list";
import { PlaceLists } from "../../lib/place-lists";
import { inspireAction, locateAction } from "../../lib/place-row";
import { usePlaceSounds } from "../../lib/place-sounds";
import { DEFAULT_PLACE_LABELS, routeFields } from "../../lib/place-labels";
import { SAMPLE_RECENT, SAMPLE_SUGGESTED, sampleSearch } from "../../lib/sample-places";
import { useBarShape } from "../../lib/use-bar-shape";
import { useFieldsInView } from "../../lib/use-fields-in-view";
import { useFieldSearch } from "../../lib/use-field-search";
import { useMergedRef } from "../../lib/use-merged-ref";
import { useSearchPanel } from "../../lib/use-search-panel";
import { type Place, usePlaceQuery } from "../../lib/use-place-query";
import type { SearchScreenProps } from "./search-screen.types";
import "./search-screen.css";

// ── Constants ─────────────────────────────

const PREFIX = "search-screen";
const QUERY_MIN_LENGTH = 2;
const QUERY_DEBOUNCE_MS = 250;
const SKELETON_ROW_COUNT = 6;
/** How long a field switch's old list takes to shrink away. */
const LIST_CROSSFADE_MS = 220;

// ── Component ─────────────────────────────

export function SearchScreen({
  fields,
  field,
  defaultField,
  onFieldChange,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  presentation = "sheet",
  cover = "viewport",
  from,
  tone = "light",
  search = sampleSearch,
  recent = SAMPLE_RECENT,
  suggested = SAMPLE_SUGGESTED,
  loading = false,
  onSelect,
  onFieldClear,
  query: queryProp,
  onQueryChange,
  onInspire,
  onLocate,
  inspire,
  radius,
  start,
  sound = true,
  fieldCount = "two",
  waist = false,
  dismiss = "close",
  labels,
  className,
  style,
  ref,
  ...rest
}: SearchScreenProps) {
  const route = routeFields(fields);
  const [first, second] = route;
  const single = fieldCount === "one";
  // Which field is searched, what it is edited to, and whether it is up (lib/use-field-search).
  const { active, onFirst, edit, setEdit, type, open, close, switchTo, pick } =
    useFieldSearch<Place>({
      fields: route,
      single,
      field,
      defaultField,
      onFieldChange,
      query: queryProp,
      onQueryChange,
      open: openProp,
      defaultOpen,
      onOpenChange,
      onSelect,
      onClear: onFieldClear,
    });
  const lands = presentation === "fullscreen";
  const rootRef = useRef<HTMLDivElement>(null);
  const bar = useBarShape({ prefix: PREFIX, rootRef, from, open });
  const parts = dismiss === "close";
  const view = useFieldsInView({ fieldCount, lands, open, active, bar, parts });
  const { oneLine, only, alone, landing } = view;
  const line = landing?.linePx;
  const asked = oneLine ? dismiss : "back";
  // The cross comes once the card is one line: first it folds, then it makes room beside itself.
  const wayOut = lands && open && (asked === "back" || alone) ? asked : null;
  const query = edit ?? "";
  const panelRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRef(rootRef, ref);
  const sounds = usePlaceSounds(sound);
  const { status, results, retry } = usePlaceQuery({
    query,
    search,
    minLength: QUERY_MIN_LENGTH,
    debounceMs: QUERY_DEBOUNCE_MS,
  });
  const text = { ...DEFAULT_PLACE_LABELS, ...labels };
  const { openings, drag } = useSearchPanel({
    prefix: PREFIX,
    rootRef,
    panelRef,
    from,
    open,
    presentation,
    onClose: close,
  });

  // What a place offers (its pill) matters where you are going, not where you leave from.
  const rowProps = {
    prefix: PREFIX,
    query,
    badged: !onFirst,
    onPick: pick,
    onPress: sounds.pick,
  };
  // Where you are going may start with a pick made for you, offered again when nothing is found.
  const leadFor = (firstField: boolean) =>
    !firstField && onInspire ? inspireAction(PREFIX, text, onInspire) : undefined;
  // What a field shows before typing: your own first row on the first field, recents, suggestions.
  const startList = (firstField: boolean) => (
    <PlaceStartList
      {...rowProps}
      start={firstField ? start : undefined}
      badged={!firstField}
      lead={leadFor(firstField)}
      recent={recent}
      suggested={suggested}
      recentTitle={text.recent}
      suggestedTitle={firstField ? text.suggestedFrom : text.suggestedTo}
      loading={loading}
      skeletonCount={SKELETON_ROW_COUNT}
    />
  );

  return (
    <div
      {...rest}
      // The fields card's paint and geometry, the same as the bar it opens from (lib/place-field).
      style={{
        ...style,
        ...placeFieldVars(PREFIX, tone),
        ...(line && { [`--${PREFIX}-landing-line`]: `${String(line)}px` }),
        ...(radius === undefined
          ? {}
          : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
      }}
      ref={mergedRef}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      data-open={open ? "" : undefined}
      data-moving={openings.moving ?? undefined}
      data-landing={landing ? "" : undefined}
      data-rejoins={view.rejoins ? "" : undefined}
      data-presentation={presentation}
      data-cover={cover}
      data-tone={tone}
      data-fields={fieldCount}
      inert={!open}
    >
      {/* A sheet leaves the page above it in view; a tap there puts the sheet away, as on a phone. */}
      {presentation === "sheet" ? (
        <button
          type="button"
          className={`${PREFIX}__dismiss`}
          aria-hidden="true"
          tabIndex={-1}
          onClick={close}
        />
      ) : null}
      <div
        ref={panelRef}
        className={`${PREFIX}__panel`}
        role="dialog"
        aria-label={text.dialog}
      >
        {/* One scroller: the fields stay on top as rows slide under them. */}
        <div className={`${PREFIX}__scroller`}>
          <div className={`${PREFIX}__head`} {...drag}>
            <span className={`${PREFIX}__grabber`} aria-hidden="true" />
            <PlaceFields
              prefix={PREFIX}
              fields={single ? [{ ...first, label: text.search }, second] : route}
              only={only}
              waist={waist}
              landing={landing && { waist: landing.waist, atOnce: open }}
              active={active}
              query={edit}
              onQueryChange={type}
              onFieldFocus={switchTo}
              dismiss={wayOut}
              onDismiss={close}
              focused={open && !inspire}
              leaving={!open && presentation === "sheet"}
              labels={text}
              onPress={sounds.field}
              dismissSounds={sounds.dismiss}
              inspire={inspire}
            />
          </div>
          <PlaceLists
            prefix={PREFIX}
            field={active}
            crossfadeMs={LIST_CROSSFADE_MS}
            status={status}
            open={open}
            openings={openings}
            busy={status === "loading" || loading}
            startList={(id) => startList(id === first.id)}
            results={
              status === "idle" ? null : (
                <PlaceResults
                  {...rowProps}
                  status={status}
                  places={results}
                  skeletonCount={SKELETON_ROW_COUNT}
                  labels={text}
                  onRetry={retry}
                  action={
                    onFirst
                      ? onLocate && locateAction(PREFIX, text, onLocate)
                      : leadFor(false)
                  }
                  sound={sound}
                  onClear={() => {
                    setEdit(null);
                  }}
                />
              )
            }
          />
        </div>
      </div>
    </div>
  );
}
