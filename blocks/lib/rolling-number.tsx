/**
 * rollingNumber: a number that changes as an odometer does (lib/number-roll), every place on its
 * own drum, the way the number went. `useNumberRoll` turns the drums in the render the number
 * changes in; `RollingNumber` draws them. Each block styles `__column` (`data-kind`, `data-motion`,
 * `data-wide`), `__drum` and `__glyph` under its own prefix, reading `--<prefix>-at`, `-order` and
 * `-glyph`.
 * Docs: https://airflib.com/docs/lib#rolling-number
 */
"use client";

import { useState } from "react";

import type { CSSVariables } from "./css-variables";
import {
  drumDigit,
  nextRoll,
  type NumberRoll,
  type RollColumn,
  startRoll,
} from "./number-roll";
import { useLaggedValue } from "./use-lagged-value";

/** Glyphs drawn each side of the one shown: the longest turn one change makes. */
const DRUM_REACH = 9;

export interface RollState {
  roll: NumberRoll;
  /** Counts the changes. */
  turn: number;
  /** The last change has not landed yet. */
  rolling: boolean;
}

/** The drums of `value` as `text` writes it; `settlesMs` is how long the block's CSS takes to land. */
export function useNumberRoll(value: number, text: string, settlesMs: number): RollState {
  const [state, setState] = useState(() => ({ roll: startRoll(value, text), turn: 0 }));
  if (state.roll.text !== text || state.roll.value !== value) {
    setState({
      roll:
        value === state.roll.value
          ? startRoll(value, text)
          : nextRoll(state.roll, value, text),
      turn: state.turn + 1,
    });
  }
  const [settledTurn] = useLaggedValue(state.turn, settlesMs);
  return { ...state, rolling: settledTurn !== state.turn };
}

/** The places of a rolling number, those that left included until they have folded away. */
export function RollingNumber({
  prefix,
  state: { roll, turn, rolling },
  reach = DRUM_REACH,
}: {
  prefix: string;
  state: RollState;
  /** Glyphs each side of the one shown; more where changes outrun the roll (a slider dragged). @default 9 */
  reach?: number;
}) {
  return (
    <>
      {rolling
        ? roll.gone.map((column) => (
            <Column
              key={`gone-${String(turn)}-${column.key}`}
              prefix={prefix}
              column={column}
              reach={reach}
              motion="out"
            />
          ))
        : null}
      {roll.columns.map((column, order) => (
        <Column
          key={column.key}
          prefix={prefix}
          column={column}
          reach={reach}
          order={order}
          motion={rolling && roll.born.has(column.key) ? "in" : undefined}
        />
      ))}
    </>
  );
}

// ── Internals ─────────────────────────────

/** One place: a drum of the digits within reach of the one shown, or a sign as it is. */
function Column({
  prefix,
  column: { kind, position, text },
  reach,
  order = 0,
  motion,
}: {
  prefix: string;
  column: RollColumn;
  reach: number;
  order?: number;
  motion: "in" | "out" | undefined;
}) {
  const place: CSSVariables = {
    [`--${prefix}-at`]: position,
    [`--${prefix}-order`]: order,
  };
  return (
    <span
      className={`${prefix}__column`}
      style={place}
      data-kind={kind}
      data-motion={motion}
      data-wide={kind === "sign" && /\p{L}/u.test(text) ? "" : undefined}
    >
      {kind === "digit" ? (
        <span className={`${prefix}__drum`}>
          {Array.from({ length: reach * 2 + 1 }, (_, step) => {
            const at = position - reach + step;
            const glyph: CSSVariables = { [`--${prefix}-glyph`]: at };
            return (
              <span key={at} className={`${prefix}__glyph`} style={glyph}>
                {drumDigit(at)}
              </span>
            );
          })}
        </span>
      ) : (
        text
      )}
    </span>
  );
}
