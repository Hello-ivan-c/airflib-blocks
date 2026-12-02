/**
 * ratePassword: how hard a password is to guess, worked out on the device as it is typed. Nothing
 * leaves the function: no network, no storage. It counts what a guesser would have to try: the
 * characters that are not part of a pattern (a run like "abc" or "qwe", a character said three times,
 * a year, a common word even with "0" for "o"), each worth as many guesses as the kinds of
 * character in use allow. That count gives a score from 0 (too short) to 4 (strong), how far along
 * the way to strong it is, and the first thing that would make it better.
 * Docs: https://airflib.com/docs/lib#password-strength
 */

// ── Constants ─────────────────────────────

/** Passwords shorter than this are too short, whatever else they are. */
export const PASSWORD_MIN_LENGTH_DEFAULT = 8;

/** How many characters each kind adds to what a guesser must try at every position. */
const POOL_LOWER = 26;
const POOL_UPPER = 26;
const POOL_DIGIT = 10;
/** Symbols, spaces and anything else on a keyboard. */
const POOL_OTHER = 33;

/** Kinds of character below this ask for more variety. */
const VARIETY_KINDS_MIN = 3;

/** Bits of guessing it takes to reach each score: under the first is weak, past the last strong. */
const BITS_FAIR = 40;
const BITS_GOOD = 56;
const BITS_STRONG = 72;

/** Three characters in a row make a run (abc, 321, qwe) or a repeat (aaa). */
const PATTERN_RUN_LENGTH = 3;

/** Rows of a keyboard and the digits, for runs like "qwe" or "890". */
const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"] as const;

/** The words people reach for first. Matched in lower case, after undoing the usual swaps. */
const COMMON_WORDS = [
  "password",
  "passwort",
  "qwerty",
  "letmein",
  "welcome",
  "admin",
  "login",
  "iloveyou",
  "monkey",
  "dragon",
  "sunshine",
  "princess",
  "football",
  "baseball",
  "master",
  "shadow",
  "secret",
  "summer",
  "winter",
  "hello",
] as const;

/** "p@ssw0rd" is still "password". */
const LOOKALIKES = new Map([
  ["0", "o"],
  ["1", "i"],
  ["3", "e"],
  ["4", "a"],
  ["5", "s"],
  ["7", "t"],
  ["@", "a"],
  ["$", "s"],
  ["!", "i"],
]);

/** A year from 1900 to 2099: as easy to guess as one character. */
const YEAR = /^(?:19|20)\d\d$/u;
const YEAR_LENGTH = 4;

// ── Types ─────────────────────────────────

/** The scores, weakest first. */
const PASSWORD_SCORE = {
  tooShort: 0,
  weak: 1,
  fair: 2,
  good: 3,
  strong: 4,
} as const;

/** 0 too short, 1 weak, 2 fair, 3 good, 4 strong. */
export type PasswordScore = (typeof PASSWORD_SCORE)[keyof typeof PASSWORD_SCORE];

/**
 * What would make the password better, the first that applies: reach the minimum length, drop the
 * common word or pattern, mix in other kinds of character, or simply add a few more.
 */
export type PasswordRule = "length" | "pattern" | "variety" | "longer";

export interface PasswordStrength {
  score: PasswordScore;
  /**
   * How far along the way to strong, from 0 to 1, growing with every character that counts: each
   * score holds a quarter, the minimum length the first (a meter fills as it is typed, not in steps).
   */
  progress: number;
  /** The first rule it falls short of; `null` once it is good or strong. */
  unmetRule: PasswordRule | null;
}

// ── Rating ────────────────────────────────

/** Rates `password`; below `minLength` characters it is always 0, too short. */
export function ratePassword(
  password: string,
  minLength: number = PASSWORD_MIN_LENGTH_DEFAULT,
): PasswordStrength {
  const characters = Array.from(password);
  if (characters.length < minLength) {
    return {
      score: PASSWORD_SCORE.tooShort,
      progress: quarter(0, characters.length / minLength),
      unmetRule: "length",
    };
  }

  const guessable = findPatterns(characters);
  const counted = characters.length - guessable.size;
  const kinds = kindsOf(password);
  const bits = counted * Math.log2(kinds.pool);
  const score = scoreFor(bits);
  const progress = progressFor(score, bits);
  // Good or strong: nothing more is asked of it.
  if (score >= PASSWORD_SCORE.good) return { score, progress, unmetRule: null };

  if (guessable.size > 0) return { score, progress, unmetRule: "pattern" };
  if (kinds.count < VARIETY_KINDS_MIN) return { score, progress, unmetRule: "variety" };
  return { score, progress, unmetRule: "longer" };
}

// ── Internals ─────────────────────────────

function scoreFor(bits: number): PasswordScore {
  if (bits >= BITS_STRONG) return PASSWORD_SCORE.strong;
  if (bits >= BITS_GOOD) return PASSWORD_SCORE.good;
  if (bits >= BITS_FAIR) return PASSWORD_SCORE.fair;
  return PASSWORD_SCORE.weak;
}

/** Long enough, the first quarter is full; each score fills the next as its bits near the one after. */
function progressFor(score: PasswordScore, bits: number): number {
  if (score === PASSWORD_SCORE.strong) return 1;
  const from = [0, BITS_FAIR, BITS_GOOD][score - 1] ?? 0;
  const to = [BITS_FAIR, BITS_GOOD, BITS_STRONG][score - 1] ?? BITS_STRONG;
  return quarter(score, (bits - from) / (to - from));
}

/** `part` of the quarter after the first `filled` (0 to 1, held there). */
function quarter(filled: number, part: number): number {
  return (filled + Math.min(Math.max(part, 0), 1)) / PASSWORD_SCORE.strong;
}

/** How many kinds of character the password mixes, and how many characters those kinds hold. */
function kindsOf(password: string): { count: number; pool: number } {
  const kinds = [
    { present: /\p{Ll}/u.test(password), pool: POOL_LOWER },
    { present: /\p{Lu}/u.test(password), pool: POOL_UPPER },
    { present: /\p{Nd}/u.test(password), pool: POOL_DIGIT },
    { present: /[^\p{Ll}\p{Lu}\p{Nd}]/u.test(password), pool: POOL_OTHER },
  ].filter((kind) => kind.present);
  return {
    count: kinds.length,
    pool: kinds.reduce((sum, kind) => sum + kind.pool, 0),
  };
}

/**
 * The positions a guesser gets for free: in a common word, a year, a run or a repeat, every
 * character after the first that gives the pattern away.
 */
function findPatterns(characters: readonly string[]): Set<number> {
  const free = new Set<number>();
  const plain = characters.map((character) => character.toLowerCase());
  const unswapped = plain.map((character) => LOOKALIKES.get(character) ?? character);

  for (const word of COMMON_WORDS) markWord(unswapped, Array.from(word), free);
  for (let start = 0; start + YEAR_LENGTH <= plain.length; start += 1) {
    if (YEAR.test(plain.slice(start, start + YEAR_LENGTH).join(""))) {
      markAfterFirst(start, YEAR_LENGTH, free);
    }
  }
  for (let index = PATTERN_RUN_LENGTH - 1; index < plain.length; index += 1) {
    const triple = plain.slice(index - PATTERN_RUN_LENGTH + 1, index + 1);
    if (isRepeat(triple) || isRun(triple)) free.add(index);
  }
  return free;
}

function markWord(
  text: readonly string[],
  word: readonly string[],
  free: Set<number>,
): void {
  for (let start = 0; start + word.length <= text.length; start += 1) {
    if (word.every((character, offset) => text[start + offset] === character)) {
      markAfterFirst(start, word.length, free);
    }
  }
}

function markAfterFirst(start: number, length: number, free: Set<number>): void {
  for (let offset = 1; offset < length; offset += 1) free.add(start + offset);
}

function isRepeat(triple: readonly string[]): boolean {
  return triple.every((character) => character === triple[0]);
}

/** Next to each other in the alphabet, the digits or a keyboard row, either way: abc, 321, qwe. */
function isRun(triple: readonly string[]): boolean {
  const text = triple.join("");
  const reversed = [...triple].reverse().join("");
  const onKeyboard = KEYBOARD_ROWS.some(
    (row) => row.includes(text) || row.includes(reversed),
  );
  if (onKeyboard) return true;
  const codes = triple.map((character) => character.codePointAt(0) ?? 0);
  const [first = 0, second = 0, third = 0] = codes;
  const step = second - first;
  return Math.abs(step) === 1 && third - second === step;
}
