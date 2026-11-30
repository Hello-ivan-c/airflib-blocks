/**
 * numberRoll: a formatted number as the columns of an odometer. Every digit's place keeps a drum
 * position that only ever moves the way the number moved: up, a 9 becomes the next 0 from below;
 * down, the same road back. The position is unbounded, so a change in the middle of a roll just
 * retargets it and the drum turns round where it is. Columns are matched by place from the right,
 * so a new leading place comes in and the others stay themselves.
 * Docs: https://airflib.com/docs/lib#number-roll
 */

const DRUM = 10;
const DIGIT = /\d/;
/** A digit, a word kept whole (so "mil" and Arabic letters read and join), or one sign. */
const PIECE = /\d|[\p{L}\p{M}]+|./gu;

export interface RollColumn {
  /** Stable as the number changes: its place from the right, or the sign's place. */
  key: string;
  kind: "digit" | "sign";
  /** What it shows. */
  text: string;
  /** A digit's drum position: shows `position mod 10`. A sign's is 0. */
  position: number;
}

export interface NumberRoll {
  value: number;
  text: string;
  columns: readonly RollColumn[];
  /** Columns this change took away, to fold out; empty when none went. */
  gone: readonly RollColumn[];
  /** Keys of the columns this change brought in. */
  born: ReadonlySet<string>;
  /** Which way the last change went; 0 before any. */
  direction: -1 | 0 | 1;
}

/** The digit a drum position shows. */
export function drumDigit(position: number): number {
  return ((position % DRUM) + DRUM) % DRUM;
}

/** The roll at rest on a number: nothing born, nothing gone. */
export function startRoll(value: number, text: string): NumberRoll {
  return {
    value,
    text,
    columns: columnsOf(text),
    gone: [],
    born: new Set(),
    direction: 0,
  };
}

/** The roll after a change: each place turned the way the number went. */
export function nextRoll(roll: NumberRoll, value: number, text: string): NumberRoll {
  const direction = value < roll.value ? -1 : 1;
  const before = new Map(roll.columns.map((column) => [column.key, column]));
  const born = new Set<string>();
  const columns = columnsOf(text).map((column) => {
    const old = before.get(column.key);
    before.delete(column.key);
    if (!old) born.add(column.key);
    if (!old || column.kind === "sign") return column;
    return { ...column, position: turn(old.position, column.position, direction) };
  });
  return { value, text, columns, gone: [...before.values()], born, direction };
}

/** The nearest position in that direction that shows the digit. */
function turn(from: number, digit: number, direction: -1 | 1): number {
  const ahead = drumDigit((digit - drumDigit(from)) * direction);
  return from + ahead * direction;
}

function columnsOf(text: string): RollColumn[] {
  let place = 0;
  let signs = 0;
  return (text.match(PIECE) ?? [])
    .reverse()
    .map((char): RollColumn => {
      if (DIGIT.test(char)) {
        signs = 0;
        const key = `d${String(place++)}`;
        return { key, kind: "digit", text: char, position: Number(char) };
      }
      const key = `s${String(place)}.${String(signs++)}${char}`;
      return { key, kind: "sign", text: char, position: 0 };
    })
    .reverse();
}
