/**
 * Code characters: a one-time code read out of whatever arrives in its field: a key, a paste, an
 * SMS autofill. A code is digits only, or digits and capital letters; letters are taken in either
 * case and kept as capitals, the way such codes are printed.
 * Docs: https://airflib.com/docs/lib#code-characters
 */

/** `digits`: 0–9 only, as an SMS code. `alphanumeric`: digits and the letters A–Z, as a voucher or a backup code. */
export type CodeCharacters = "digits" | "alphanumeric";

const NOT_IN_CODE: Record<CodeCharacters, RegExp> = {
  digits: /[^0-9]/g,
  alphanumeric: /[^0-9A-Z]/g,
};
const IN_CODE: Record<CodeCharacters, RegExp> = {
  digits: /^[0-9]$/,
  alphanumeric: /^[0-9a-z]$/i,
};
/** Spaces and dashes that only group a code: "123 456", "AB12-CD34". */
const GROUPING = /^[0-9a-z\s-]*$/i;
const HAS_DIGIT = /[0-9]/;

/** Whether one typed character belongs in a code. */
export function isCodeCharacter(char: string, characters: CodeCharacters): boolean {
  return IN_CODE[characters].test(char);
}

/** The code characters of `text`, as capitals, at most `length` of them, from the start. */
export function codeOf(text: string, length: number, characters: CodeCharacters): string {
  return text.toUpperCase().replace(NOT_IN_CODE[characters], "").slice(0, length);
}

/**
 * The code in a paste or a message. Digits ignore everything else, so "Your code: 123-456" reads
 * 123456. Letters cannot: the words around a code are letters too. So a paste that is only the
 * code (no longer than it, perhaps grouped by spaces or dashes) is read whole. In a sentence spaces part words, so it
 * gives the last word of `length` code characters (dashes may group it) that holds a digit ("Your code is AB12CD" reads AB12CD), or the last
 * run at all.
 */
export function pastedCode(
  text: string,
  length: number,
  characters: CodeCharacters,
): string {
  const whole = codeOf(text, Infinity, characters);
  if (characters === "digits" || (GROUPING.test(text) && whole.length <= length)) {
    return whole.slice(0, length);
  }
  const run = new RegExp(
    `(?<![0-9A-Z])[0-9A-Z](?:-?[0-9A-Z]){${String(length - 1)}}(?![0-9A-Z])`,
    "g",
  );
  const runs = text.toUpperCase().match(run) ?? [];
  const withDigit = runs.filter((candidate) => HAS_DIGIT.test(candidate));
  const found = withDigit[withDigit.length - 1] ?? runs[runs.length - 1];
  return found === undefined ? "" : codeOf(found, length, characters);
}

/**
 * The code after the browser edited its field. A character typed or deleted is an edit in place, as
 * the browser made it. Several arriving at once (an SMS autofill dropped in beside what was typed)
 * are a whole new code, so the last `length` of them win over what was there.
 */
export function editedCode(
  previous: string,
  raw: string,
  length: number,
  characters: CodeCharacters,
): string {
  const kept = raw.toUpperCase().replace(NOT_IN_CODE[characters], "");
  const arrivedWhole = kept.length > previous.length + 1;
  return arrivedWhole ? kept.slice(-length) : kept.slice(0, length);
}
