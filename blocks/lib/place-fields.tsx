/**
 * placeFields: place inputs in one card, one or two of them (where from over where to). Where a search
 * bar keeps its search icon, the card shows a back chevron when that is the way out; a round close
 * button can sit beside the card instead: over words it empties the field first, and they roll away.
 * Every part is always in place and only shown or folded
 * away, so switching between these looks glides. Both inputs are real: each shows the place picked for
 * it as plain text, and the one with focus is searched as soon as you edit it. Each block passes its
 * own class prefix.
 * Docs: https://airflib.com/docs/lib#place-fields
 */
"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import { NO_PASSWORD_MANAGER } from "./no-password-manager";
import { PlaceClose } from "./place-close";
import { BackIcon, SearchIcon } from "./place-icons";
import type { PlaceLabels } from "./place-labels";
import type { DismissSounds } from "./place-sounds";
import { FieldRollOut, useFieldRolls } from "./field-roll";
import { shownSignature, textOf } from "./place-field-text";
import { useCardWaist } from "./use-card-waist";
import { WaistPlate } from "./waist-plate";

export interface PlaceFieldsField {
  id: string;
  /** The field's name, shown while it is empty. */
  label: string;
  /** The place picked so far. */
  value?: string;
}

/** The way out: a back chevron in the card, a round close button beside it (clears first), or none (a sheet's grabber does it). */
export type PlaceFieldsDismiss = "back" | "close" | null;

export interface PlaceFieldsProps {
  prefix: string;
  fields: readonly [PlaceFieldsField, PlaceFieldsField];
  /** Id of the one field in view; the other folds away. Left out, both are. */
  only: string | undefined;
  /** The notch between two fields, as on the bar they open from; one field has none. */
  waist: boolean;
  /**
   * How deep that bar's notch is cut while the card lands on it, 0–1, and whether the card takes
   * that depth at once. Left out, two fields have all of it.
   */
  landing: { waist: number; atOnce: boolean } | undefined;
  /** Id of the field being searched. */
  active: string;
  /** What the active field was edited to; `null` while untouched, so it still shows its place. */
  query: string | null;
  /** The active field was edited: what it now says (an empty string once its place is deleted). */
  onQueryChange: (query: string) => void;
  /** A field was focused or tapped: search it. */
  onFieldFocus: (id: string) => void;
  dismiss: PlaceFieldsDismiss;
  onDismiss: () => void;
  /** The searched field takes the keyboard (on open, and on every switch). */
  focused: boolean;
  /**
   * The bar is being carried away (a sheet going down): a field that changes now changes in place.
   * A roll going up on a sheet going down would read as a fault; one motion at a time. A screen
   * that dissolves where it stands carries nothing away, so its fields still roll.
   */
  leaving: boolean;
  /** Names of the buttons, for screen readers. */
  labels: Pick<PlaceLabels, "back" | "close" | "clear">;
  /** A field pressed: the block's sound for it. */
  onPress: (event: { type: string; button?: number; detail?: number }) => void;
  /** The ways out sound: the chevron a press, the cross as a drop. */
  dismissSounds: DismissSounds;
  /** Shown in place of the second input while something plays there. */
  inspire?: ReactNode;
}

/** The bar: the card (a lead icon, then the inputs with a hairline between them) and a close button beside it. */
export function PlaceFields(props: PlaceFieldsProps) {
  const {
    prefix,
    fields,
    only,
    waist,
    landing,
    active,
    query,
    onQueryChange,
    onFieldFocus,
    dismiss,
    onDismiss,
    focused,
    leaving,
    labels,
    onPress,
    dismissSounds,
    inspire,
  } = props;
  const [first, second] = fields;
  const single = only !== undefined;
  const cutTo = waist ? (landing?.waist ?? (single ? 0 : 1)) : 0;
  const { cardRef, cutRef } = useCardWaist(prefix, cutTo, landing?.atOnce === true);
  const inputsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Emptied by the cross, the words roll away; emptied by typing, they are the typist's own doing.
  const [crossed, setCrossed] = useState(false);
  // A place that arrives unseen (picked, cleared) rolls in (lib/field-roll). Typing over a place is
  // the typist's own doing, a place the reel landed on is already on show, and a bar carried away
  // moves already: none of these rolls.
  const { rolls, endRoll } = useFieldRolls(
    inputsRef,
    fields.map((field) => {
      const isActive = field.id === active;
      const signature =
        crossed && isActive && query === ""
          ? "cleared"
          : shownSignature(field, isActive, query);
      const landedByInspire = inspire !== undefined && field.id === second.id;
      return {
        id: field.id,
        label: field.label,
        text: textOf(field, isActive, query),
        signature,
        still: signature === "typing" || landedByInspire || leaving,
      };
    }),
  );
  // Every button is always in place and only shown or hidden, so a change of look fades instead of jumping.
  const button = (
    part: string,
    label: string,
    shown: boolean,
    icon: ReactNode,
    action: () => void,
  ) => (
    <button
      type="button"
      className={`${prefix}__${part}`}
      aria-label={label}
      data-shown={shown ? "" : undefined}
      inert={!shown}
      onPointerDown={dismissSounds.back}
      onClick={(event) => {
        dismissSounds.back(event);
        action();
      }}
    >
      {icon}
    </button>
  );

  const searched = active === second.id ? second : first;
  const clears = dismiss === "close" && textOf(searched, true, query) !== "";
  const cross = () => {
    if (!clears) {
      onDismiss();
      return;
    }
    setCrossed(true);
    onQueryChange("");
    inputRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (focused) inputRef.current?.focus({ preventScroll: true });
  }, [focused, active]);

  return (
    <div
      className={`${prefix}__bar`}
      data-dismiss={dismiss ?? undefined}
      data-single={single ? "" : undefined}
    >
      <div ref={cardRef} className={`${prefix}__fields`}>
        <WaistPlate prefix={prefix} cutRef={cutRef} />
        {/* The search icon and the back chevron share one place and cross-fade. */}
        <span className={`${prefix}__lead-slot`}>
          <span
            className={`${prefix}__search-mark`}
            data-shown={dismiss === "back" ? undefined : ""}
            aria-hidden="true"
          >
            <SearchIcon prefix={prefix} />
          </span>
          {button(
            "back",
            labels.back,
            dismiss === "back",
            <BackIcon prefix={prefix} />,
            onDismiss,
          )}
        </span>
        <div ref={inputsRef} className={`${prefix}__inputs`}>
          {[first, second].map((field) => {
            const isActive = field.id === active;
            const collapsed = single && field.id !== only ? "" : undefined;
            return (
              <div
                key={field.id}
                className={`${prefix}__field-row`}
                data-collapsed={collapsed}
                inert={collapsed !== undefined}
              >
                {inspire && field.id === second.id ? (
                  <div className={`${prefix}__field`}>{inspire}</div>
                ) : (
                  <input
                    ref={isActive ? inputRef : undefined}
                    className={`${prefix}__field ${prefix}__field-input`}
                    data-active={isActive ? "" : undefined}
                    aria-label={field.label}
                    // Its place is plain text: select it and type over it, or delete it. Once edited, it shows the edit.
                    value={textOf(field, isActive, query)}
                    placeholder={field.label}
                    enterKeyHint="search"
                    autoComplete="off"
                    {...NO_PASSWORD_MANAGER}
                    onPointerDown={onPress}
                    onFocus={() => {
                      onFieldFocus(field.id);
                    }}
                    onChange={(event) => {
                      setCrossed(false);
                      if (isActive) onQueryChange(event.target.value);
                    }}
                  />
                )}
                {rolls[field.id] && (
                  <FieldRollOut
                    key={rolls[field.id]?.turn}
                    className={`${prefix}__field ${prefix}__field-out`}
                    roll={rolls[field.id]}
                    onDone={(turn) => {
                      endRoll(field.id, turn);
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <PlaceClose
        prefix={prefix}
        label={clears ? labels.clear : labels.close}
        shown={dismiss === "close"}
        fieldRef={cardRef}
        sound={dismissSounds.close}
        onClick={cross}
      />
    </div>
  );
}
