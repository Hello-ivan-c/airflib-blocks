/**
 * countryFlags: where each country's square flag loads from, by ISO 3166-1 alpha-2 code. The
 * flags come in one small module per first letter, loaded the first time one of them is shown,
 * so a page carries only the flags it draws. Generated; do not edit.
 * Docs: https://airflib.com/docs/lib#country-flags
 */

type FlagModule = Promise<{ FLAGS: Readonly<Record<string, string>> }>;

/** Every code the set has a flag for. */
export const COUNTRY_FLAG_CODES: ReadonlySet<string> = new Set(
  "AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(
    " ",
  ),
);

/** First letter of a code → the module holding the flags that start with it. */
export const FLAG_MODULES: ReadonlyMap<string, () => FlagModule> = new Map([
  ["A", () => import("./country-flags/a")],
  ["B", () => import("./country-flags/b")],
  ["C", () => import("./country-flags/c")],
  ["D", () => import("./country-flags/d")],
  ["E", () => import("./country-flags/e")],
  ["F", () => import("./country-flags/f")],
  ["G", () => import("./country-flags/g")],
  ["H", () => import("./country-flags/h")],
  ["I", () => import("./country-flags/i")],
  ["J", () => import("./country-flags/j")],
  ["K", () => import("./country-flags/k")],
  ["L", () => import("./country-flags/l")],
  ["M", () => import("./country-flags/m")],
  ["N", () => import("./country-flags/n")],
  ["O", () => import("./country-flags/o")],
  ["P", () => import("./country-flags/p")],
  ["Q", () => import("./country-flags/q")],
  ["R", () => import("./country-flags/r")],
  ["S", () => import("./country-flags/s")],
  ["T", () => import("./country-flags/t")],
  ["U", () => import("./country-flags/u")],
  ["V", () => import("./country-flags/v")],
  ["W", () => import("./country-flags/w")],
  ["X", () => import("./country-flags/x")],
  ["Y", () => import("./country-flags/y")],
  ["Z", () => import("./country-flags/z")],
]);
