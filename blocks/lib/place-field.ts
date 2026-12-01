/**
 * placeField: how a place field looks, in one place: its paint in each tone, its type, and its
 * geometry (the search icon, where the text starts, the rows, the hairline between them), and how
 * place rows line up under it. Every block that draws place fields or place rows (Mobile search,
 * Search screen, Locate button) writes these as its own custom properties, `--<prefix>-field-*`, so
 * they are the same to the pixel, and a change here changes all of them.
 * Docs: https://airflib.com/docs/lib#place-field
 */

import type { CSSVariables } from "./css-variables";

export type PlaceFieldTone = "light" | "dark";

/** The field's paint. Locked by tone: it never follows the page's theme. */
const PAINT: Record<PlaceFieldTone, Record<string, string>> = {
  light: {
    surface: "#fff",
    text: "#2c2c2e",
    muted: "#8a939e",
    // The search glyph and the folded summary: one ink, a touch darker than the prompts.
    glyph: "#5c646e",
    line: "#d9dee3",
  },
  dark: {
    surface: "#2c2c30",
    text: "#f5f5f7",
    muted: "#a8a8b0",
    glyph: "#c2c2ca",
    line: "#4a4a52",
  },
};

/** The field's geometry, in px. The icon sits ICON_INSET from the card's edge; the rows start ICON_GAP after it, their text TEXT_INSET further in. */
const ICON_PX = 22;
const ICON_INSET_PX = 16;
const ICON_GAP_PX = 8;
const TEXT_INSET_PX = 16;
/** The field's type. */
const TYPE_PX = 15;
/**
 * A text field typed in is drawn at least this large, or iOS zooms the whole page into it on focus.
 * It is then scaled down by INPUT_FIT, so it still looks TYPE_PX, the same as every row.
 */
const INPUT_TYPE_PX = 16;
const INPUT_FIT = TYPE_PX / INPUT_TYPE_PX;
/** Two rows of fields make the card this tall, so a row is half of it. */
const CARD_HEIGHT_PX = 113;
/** A place field card sits the iOS margin from the screen's edge. */
const CARD_MARGIN_PX = 16;
/**
 * Place rows under the card (a list of places, a "use my location" row) line up with it: their
 * mark (a 44px tile) is centred under the search icon, their text starts where the field's text does.
 */
const ROW_MARK_PX = 44;
const ROW_INSET_PX = CARD_MARGIN_PX + ICON_INSET_PX + ICON_PX / 2 - ROW_MARK_PX / 2;
const ROW_GAP_PX =
  CARD_MARGIN_PX +
  ICON_INSET_PX +
  ICON_PX +
  ICON_GAP_PX +
  TEXT_INSET_PX -
  ROW_INSET_PX -
  ROW_MARK_PX;

const px = (value: number) => `${String(value)}px`;

/** Type and geometry. The hairline between two rows starts `line-inset` into the rows. */
const SHAPE: Record<string, string> = {
  type: px(TYPE_PX),
  "input-type": px(INPUT_TYPE_PX),
  "input-fit": String(INPUT_FIT),
  icon: px(ICON_PX),
  "icon-stroke": "2",
  "icon-inset": px(ICON_INSET_PX),
  "icon-gap": px(ICON_GAP_PX),
  "text-inset": px(TEXT_INSET_PX),
  row: px(CARD_HEIGHT_PX / 2),
  "line-inset": "12px",
  "card-margin": px(CARD_MARGIN_PX),
  "row-mark": px(ROW_MARK_PX),
  "row-inset": px(ROW_INSET_PX),
  "row-gap": px(ROW_GAP_PX),
};

/** The `--<prefix>-field-*` custom properties for a block's root, in the given tone. */
export function placeFieldVars(prefix: string, tone: PlaceFieldTone): CSSVariables {
  const vars: CSSVariables = {};
  for (const [name, value] of Object.entries({ ...PAINT[tone], ...SHAPE })) {
    vars[`--${prefix}-field-${name}`] = value;
  }
  return vars;
}
