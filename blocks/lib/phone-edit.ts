/**
 * phoneEdit: shapes a phone field after each edit, typing, deleting, pasting or autofill, and
 * keeps the caret after the digit it followed, so an edit mid-number never throws it to the end.
 * Built on lib/phone-number.
 * Docs: https://airflib.com/docs/lib#phone-edit
 */

import { type PhoneCountry, maskLength } from "./phone-countries";
import {
  type PhoneReading,
  digitsOf,
  formatNational,
  internationalDigits,
  readCoded,
  readNational,
} from "./phone-number";

// ── Types ─────────────────────────────────

/** What the field shows after an edit, and where the caret goes. */
export interface PhoneEdit extends PhoneReading {
  text: string;
  caret: number;
}

export interface PhoneEditInput {
  /** The field's text after the browser applied the edit. */
  text: string;
  /** The caret in that text. */
  caret: number;
  /** The text before the edit: a delete that took only a space or a dash takes a digit instead. */
  previous: string;
  /** Which way a delete went, when the edit was one. */
  deleting?: "backward" | "forward" | undefined;
  country: PhoneCountry | null;
  countries: readonly PhoneCountry[];
}

// ── Editing ───────────────────────────────

/**
 * Shapes the field after any edit: typing, deleting, autofill. The caret stays after the same
 * digit it followed, so an edit mid-number never throws it to the end.
 */
export function editPhone({
  text,
  caret,
  previous,
  deleting,
  country,
  countries,
}: PhoneEditInput): PhoneEdit {
  let digits = digitsOf(text);
  let before = digitsOf(text.slice(0, caret)).length;

  // Backspace over a space or a dash would change nothing: it takes the digit beside it instead.
  if (deleting && digits === digitsOf(previous)) {
    const gone = deleting === "backward" ? before - 1 : before;
    if (gone >= 0 && gone < digits.length) {
      digits = digits.slice(0, gone) + digits.slice(gone + 1);
      before = gone;
    }
  }

  // With a `+`, or no country to read it in, the number is international: its code comes first.
  // A delete never drops a trunk digit it uncovers: the person is still at work on the number.
  const plus = text.trimStart().startsWith("+");
  const keepTrunk = deleting !== undefined;
  const { lead, ...reading } =
    plus || !country
      ? readCoded(digits, countries, country, keepTrunk)
      : readNational(digits, country, keepTrunk);

  // Digits the reading took from the front (a code, a trunk 0) no longer stand before the caret.
  const caretDigits = Math.min(Math.max(before - lead, 0), reading.digits.length);
  const shaped = formatNational(reading.digits, reading.country);
  // A lone `+` stays, waiting for its code; once the code is found, it moves to the button.
  const shown = shaped === "" && plus && !reading.country ? "+" : shaped;
  return { ...reading, text: shown, caret: caretAfterDigits(shown, caretDigits) };
}

/**
 * Shapes a paste. A number written internationally (`+351…`, `00351…`) replaces the field and
 * may switch its country; anything else is read as digits at the caret.
 */
export function pastePhone(
  input: Omit<PhoneEditInput, "caret" | "deleting"> & {
    pasted: string;
    selectionStart: number;
    selectionEnd: number;
  },
): PhoneEdit {
  const { pasted, selectionStart, selectionEnd, text, country } = input;
  const international = internationalDigits(pasted);
  if (international !== null) {
    const whole = `+${international}`;
    return editPhone({ ...input, text: whole, caret: whole.length });
  }
  const pastedDigits = digitsOf(pasted);
  // A national number pasted with its code but no plus (`351 912…`) loses the code.
  const bare =
    country &&
    pastedDigits.length > maskLength(country.mask) &&
    pastedDigits.startsWith(country.dial)
      ? pastedDigits.slice(country.dial.length)
      : pastedDigits;
  const next = text.slice(0, selectionStart) + bare + text.slice(selectionEnd);
  return editPhone({ ...input, text: next, caret: selectionStart + bare.length });
}

/** Where the caret goes in shaped text to sit right after its `digitCount`-th digit. */
export function caretAfterDigits(text: string, digitCount: number): number {
  if (digitCount <= 0) {
    const first = text.search(/\d/);
    return first === -1 ? text.length : first;
  }
  let seen = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (/\d/.test(text.charAt(index))) seen += 1;
    if (seen === digitCount) return index + 1;
  }
  return text.length;
}
