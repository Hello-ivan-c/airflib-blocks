/**
 * phoneNumber: reads and shapes a phone number. Pure functions over a curated country list
 * (lib/phone-countries): the country a +code names, the national digits grouped as that country
 * writes them, and the number in E.164. Editing as you type is lib/phone-edit.
 * Docs: https://airflib.com/docs/lib#phone-number
 */

import { type PhoneCountry, maskLength } from "./phone-countries";

// ── Constants ─────────────────────────────

/** E.164 caps a whole number, code included, at fifteen digits. */
const E164_DIGITS_MAX = 15;
/** The shortest number worth calling whole when its country is not in the list. */
const UNLISTED_DIGITS_MIN = 8;
/** `00` stands for `+` when dialled from most of the world. */
const INTERNATIONAL_PREFIX = "00";

// ── Types ─────────────────────────────────

/** A number as the field holds it. */
export interface PhoneReading {
  /** Its country, or `null` when its code is not in the list. */
  country: PhoneCountry | null;
  /** The national digits; with no country, every digit after `+`. */
  digits: string;
}

// ── Reading ───────────────────────────────

export function digitsOf(text: string): string {
  return text.replace(/\D/g, "");
}

/** The digits after `+`, or after `00`, when the text is written as an international number. */
export function internationalDigits(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.startsWith("+")) return digitsOf(trimmed);
  if (trimmed.startsWith(INTERNATIONAL_PREFIX)) {
    return digitsOf(trimmed).slice(INTERNATIONAL_PREFIX.length);
  }
  return null;
}

/**
 * The country whose code leads these digits, the longest code winning. Where codes are shared
 * (`+1` for the US and Canada), the `preferred` country keeps its place.
 */
function countryOfDigits(
  digits: string,
  countries: readonly PhoneCountry[],
  preferred: PhoneCountry | null,
): PhoneCountry | null {
  if (preferred && digits.startsWith(preferred.dial)) return preferred;
  let found: PhoneCountry | null = null;
  for (const country of countries) {
    if (!digits.startsWith(country.dial)) continue;
    if (!found || country.dial.length > found.dial.length) found = country;
  }
  return found;
}

/** Reads international digits: the country from its code, the rest as its national number. */
function readInternational(
  digits: string,
  countries: readonly PhoneCountry[],
  preferred: PhoneCountry | null,
): PhoneReading {
  const { country, digits: national } = readCoded(digits, countries, preferred, false);
  return { country, digits: national };
}

/** Reads an E.164 value (or any written number) back, for a field that is given one. */
export function readValue(
  value: string,
  countries: readonly PhoneCountry[],
  preferred: PhoneCountry | null,
): PhoneReading {
  const international = internationalDigits(value);
  if (international !== null) {
    return readInternational(international, countries, preferred);
  }
  if (!preferred) return { country: null, digits: digitsOf(value) };
  return { country: preferred, digits: fitNational(digitsOf(value), preferred) };
}

// ── Shaping ───────────────────────────────

/** National digits as the country groups them; separators only between digits. */
export function formatNational(digits: string, country: PhoneCountry | null): string {
  if (!country) return digits === "" ? "" : `+${digits}`;
  let text = "";
  let next = 0;
  for (const character of country.mask) {
    if (next >= digits.length) break;
    if (character === "#") {
      text += digits.charAt(next);
      next += 1;
    } else {
      text += character;
    }
  }
  return text;
}

/** Drops a leading trunk digit and anything past the country's longest number. */
export function fitNational(digits: string, country: PhoneCountry): string {
  return readNational(digits, country, false).digits;
}

export function toE164({ country, digits }: PhoneReading): string {
  if (digits === "") return "";
  return `+${country?.dial ?? ""}${digits}`;
}

/** Long enough to call: the country's whole length, or any plausible length for one not listed. */
export function isComplete({ country, digits }: PhoneReading): boolean {
  if (!country) return digits.length >= UNLISTED_DIGITS_MIN;
  return digits.length >= (country.min ?? maskLength(country.mask));
}

// ── Reading, with what it took ────────────

/** A reading, and how many digits it took from the front: a code, a trunk 0. */
export interface LeadReading extends PhoneReading {
  lead: number;
}

/** National digits: a leading trunk digit dropped (unless kept), cut to the longest number. */
export function readNational(
  digits: string,
  country: PhoneCountry,
  keepTrunk: boolean,
): LeadReading {
  const trunk = country.trunk;
  const lead = !keepTrunk && trunk && digits.startsWith(trunk) ? trunk.length : 0;
  return {
    country,
    digits: digits.slice(lead, lead + maskLength(country.mask)),
    lead,
  };
}

/** Digits led by a dial code: the country it names, then its national number. */
export function readCoded(
  digits: string,
  countries: readonly PhoneCountry[],
  preferred: PhoneCountry | null,
  keepTrunk: boolean,
): LeadReading {
  const country = countryOfDigits(digits, countries, preferred);
  if (!country) {
    return { country: null, digits: digits.slice(0, E164_DIGITS_MAX), lead: 0 };
  }
  const national = readNational(digits.slice(country.dial.length), country, keepTrunk);
  return { ...national, lead: national.lead + country.dial.length };
}
