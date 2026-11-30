/**
 * placeNotice: what a place search says when it has no places to show: nothing matched (with a way
 * on instead of a dead end), or the search could not answer (with a way to ask again). Each says so
 * to screen readers. Each block passes its own class prefix.
 * Docs: https://airflib.com/docs/lib#place-notice
 */
"use client";

import type { PlaceAction } from "./place-row";
import { playPressSound, useSound } from "./use-sound";

interface PlaceProblemProps {
  prefix: string;
  title: string;
  note: string;
  retryLabel: string;
  onRetry: () => void;
  onPress: (event: { type: string; button?: number; detail?: number }) => void;
}

/** The search could not answer: say what happened plainly, never "nothing found", and offer to ask again. */
export function PlaceProblem({
  prefix,
  title,
  note,
  retryLabel,
  onRetry,
  onPress,
}: PlaceProblemProps) {
  return (
    <div className={`${prefix}__empty`} role="status">
      <p className={`${prefix}__empty-title`}>{title}</p>
      <p className={`${prefix}__empty-note`}>{note}</p>
      <div className={`${prefix}__empty-actions`}>
        <button
          type="button"
          className={`${prefix}__action`}
          data-primary=""
          onPointerDown={onPress}
          onClick={(event) => {
            onPress(event);
            onRetry();
          }}
        >
          {retryLabel}
        </button>
      </div>
    </div>
  );
}

/** Clearing is a "never mind": the cancel family's tick, not a tap. */
const CLEAR_SOUND = { cancel: 0.72, durationMs: 10, gain: 0.64 } as const;

export interface PlaceEmptyProps {
  prefix: string;
  title: string;
  clearLabel: string;
  /** The clear button's cancel tick. */
  sound?: boolean;
  /** The way on besides clearing; pressing it clears the search first. */
  action?: PlaceAction | undefined;
  onClear: () => void;
  onPress: (event: { type: string; button?: number; detail?: number }) => void;
}

/** Nothing matched: say so, and offer a way on instead of a dead end. */
export function PlaceEmpty({
  prefix,
  title,
  clearLabel,
  sound = true,
  action,
  onClear,
  onPress,
}: PlaceEmptyProps) {
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playClear = useSound("tap-cancel", CLEAR_SOUND);
  const clearPress = (event: { type: string; button?: number; detail?: number }) => {
    if (sound) playPressSound(playClear, event);
  };
  return (
    <div className={`${prefix}__empty`} role="status">
      <p className={`${prefix}__empty-title`}>{title}</p>
      <div className={`${prefix}__empty-actions`}>
        {action ? (
          <button
            type="button"
            className={`${prefix}__action`}
            onPointerDown={onPress}
            onClick={(event) => {
              onPress(event);
              onClear();
              action.onClick();
            }}
          >
            {/* Pressing it clears the search, and this list with it: the icon never gets to answer. */}
            {action.icon(0)}
            <span className={`${prefix}__action-label`}>{action.title}</span>
          </button>
        ) : null}
        <button
          type="button"
          className={`${prefix}__action`}
          data-primary=""
          onPointerDown={clearPress}
          onClick={(event) => {
            clearPress(event);
            onClear();
          }}
        >
          {clearLabel}
        </button>
      </div>
    </div>
  );
}
