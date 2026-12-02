/**
 * phoneCountries: a short, curated list of the countries a phone field shapes, each with its dial
 * code and the grouping of a national number. Not a numbering plan: it shapes and reads a number,
 * it does not validate one. A country missing here still works as plain digits after its code.
 * Docs: https://airflib.com/docs/lib#phone-countries
 */

/** One country a phone field knows how to shape. */
export interface PhoneCountry {
  /** ISO 3166-1 alpha-2, upper case: `"PT"`. */
  code: string;
  /** English name, as the picker lists it. */
  name: string;
  /** Dial code, digits only: `"351"`. */
  dial: string;
  /**
   * The national number's grouping: `#` is a digit, anything else is shown between digits. Its
   * digits are the longest number the country takes: `"### ### ###"`.
   */
  mask: string;
  /** Fewest national digits that make a whole number, when it can be shorter than the mask. @default the mask's digits */
  min?: number;
  /**
   * The digit written before a national number at home and never after the code (`0` in
   * `07911 123456`): dropped when it leads what is typed or pasted. @default none
   */
  trunk?: string;
}

/**
 * Mobile groupings as people write them at home. Where a country's numbers vary in length, the
 * mask is its longest mobile number and `min` its shortest whole one.
 */
export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  { code: "US", name: "United States", dial: "1", mask: "(###) ###-####" },
  { code: "CA", name: "Canada", dial: "1", mask: "(###) ###-####" },
  { code: "GB", name: "United Kingdom", dial: "44", mask: "#### ######", trunk: "0" },
  { code: "DE", name: "Germany", dial: "49", mask: "### ########", min: 10, trunk: "0" },
  { code: "FR", name: "France", dial: "33", mask: "# ## ## ## ##", trunk: "0" },
  { code: "ES", name: "Spain", dial: "34", mask: "### ## ## ##" },
  { code: "IT", name: "Italy", dial: "39", mask: "### ### ####", min: 9 },
  { code: "PT", name: "Portugal", dial: "351", mask: "### ### ###" },
  { code: "NL", name: "Netherlands", dial: "31", mask: "# ########", trunk: "0" },
  { code: "BE", name: "Belgium", dial: "32", mask: "### ## ## ##", min: 8, trunk: "0" },
  { code: "CH", name: "Switzerland", dial: "41", mask: "## ### ## ##", trunk: "0" },
  { code: "AT", name: "Austria", dial: "43", mask: "### ########", min: 8, trunk: "0" },
  { code: "PL", name: "Poland", dial: "48", mask: "### ### ###" },
  { code: "SE", name: "Sweden", dial: "46", mask: "## ### ## ##", min: 7, trunk: "0" },
  { code: "NO", name: "Norway", dial: "47", mask: "### ## ###" },
  { code: "DK", name: "Denmark", dial: "45", mask: "## ## ## ##" },
  { code: "FI", name: "Finland", dial: "358", mask: "## ### ####", min: 6, trunk: "0" },
  { code: "IE", name: "Ireland", dial: "353", mask: "## ### ####", min: 7, trunk: "0" },
  { code: "RU", name: "Russia", dial: "7", mask: "(###) ###-##-##", trunk: "8" },
  { code: "UA", name: "Ukraine", dial: "380", mask: "## ### ## ##", trunk: "0" },
  { code: "TR", name: "Türkiye", dial: "90", mask: "(###) ### ## ##", trunk: "0" },
  { code: "IL", name: "Israel", dial: "972", mask: "##-###-####", min: 8, trunk: "0" },
  {
    code: "AE",
    name: "United Arab Emirates",
    dial: "971",
    mask: "## ### ####",
    min: 8,
    trunk: "0",
  },
  { code: "IN", name: "India", dial: "91", mask: "##### #####", trunk: "0" },
  { code: "CN", name: "China", dial: "86", mask: "### #### ####", min: 10, trunk: "0" },
  { code: "JP", name: "Japan", dial: "81", mask: "##-####-####", min: 9, trunk: "0" },
  {
    code: "KR",
    name: "South Korea",
    dial: "82",
    mask: "##-####-####",
    min: 9,
    trunk: "0",
  },
  {
    code: "BR",
    name: "Brazil",
    dial: "55",
    mask: "(##) #####-####",
    min: 10,
    trunk: "0",
  },
  { code: "MX", name: "Mexico", dial: "52", mask: "## #### ####" },
  { code: "AR", name: "Argentina", dial: "54", mask: "## ####-####", trunk: "0" },
  { code: "AU", name: "Australia", dial: "61", mask: "### ### ###", trunk: "0" },
  {
    code: "NZ",
    name: "New Zealand",
    dial: "64",
    mask: "## ### #####",
    min: 8,
    trunk: "0",
  },
  { code: "SG", name: "Singapore", dial: "65", mask: "#### ####" },
];

/** How many digits a mask holds: the longest national number. */
export function maskLength(mask: string): number {
  return mask.split("").filter((character) => character === "#").length;
}

/**
 * The countries a field offers, in the order given: ISO codes from the list above, or countries
 * of your own with their own mask. Codes the list does not know are left out.
 */
export function pickCountries(
  wanted: readonly (string | PhoneCountry)[] | undefined,
): readonly PhoneCountry[] {
  if (!wanted) return PHONE_COUNTRIES;
  return wanted.flatMap((entry) => {
    if (typeof entry !== "string") return [entry];
    const code = entry.toUpperCase();
    return PHONE_COUNTRIES.filter((country) => country.code === code);
  });
}

/** The country with this ISO code among `countries`, or `null`. */
export function findCountry(
  code: string | null,
  countries: readonly PhoneCountry[],
): PhoneCountry | null {
  if (code === null) return null;
  const upper = code.toUpperCase();
  return countries.find((country) => country.code === upper) ?? null;
}
