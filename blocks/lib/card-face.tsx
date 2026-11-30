/**
 * cardFace: how one photo card looks: its photo, title and line, and the custom properties that
 * colour it. Shared by every block that draws such cards; each passes its own class prefix, so
 * the markup carries that block's names (`card-browse-stack__photo`, `card-browse-row__photo`).
 * Docs: https://airflib.com/docs/lib#card-face
 */

import type { ReactNode } from "react";

import type { CardFace } from "./card-deck";
import { cssUrl } from "./css-variables";

/**
 * Text on a card with no photo stands on its accent alone, so its ink follows the accent's
 * lightness (OKLCH L): near-black on a light colour, near-white on a dark one, from any CSS colour.
 * Past 0.65 white text loses legibility on the wash; the clamp keeps both inks off pure black and white.
 */
const INK_FROM_ACCENT = (accent: string, alpha: string) =>
  `oklch(from ${accent} clamp(0.2, (0.65 - l) * 1000, 0.97) 0 0 / ${alpha})`;
const TEXT_ALPHA = "100%";
const MUTED_ALPHA = "78%";

/**
 * The accent (given, or sampled and passed in `accents` by id) of a face, as the block's own
 * custom properties: `--<prefix>-accent`, and for a card with no photo the ink its text needs on
 * that accent, `--<prefix>-ink` and `--<prefix>-ink-muted`: a fallback only, so a
 * `--<prefix>-text` the customer sets always wins. The photo is not one of them (CardContent).
 */
export function faceStyle(
  prefix: string,
  face: CardFace & { id: string },
  accents: Readonly<Record<string, string>>,
): Record<`--${string}`, string> {
  const accent = face.accent ?? accents[face.id];
  return {
    ...(accent ? { [`--${prefix}-accent`]: accent } : {}),
    ...(accent && !face.image
      ? {
          [`--${prefix}-ink`]: INK_FROM_ACCENT(accent, TEXT_ALPHA),
          [`--${prefix}-ink-muted`]: INK_FROM_ACCENT(accent, MUTED_ALPHA),
        }
      : {}),
  };
}

interface CardContentProps {
  prefix: string;
  face: CardFace;
  /** Show the title and line. Without them, and without an action, the card is the photo alone. */
  text?: boolean;
  action?: ReactNode;
}

/** The inside of a card: photo, then title, line and an optional action over its foot. */
export function CardContent({ prefix, face, text = true, action }: CardContentProps) {
  return (
    <>
      {/* The photo as a plain url on its own element, never through a custom property: Safari
          rebuilds an image read through var() on every style change, and a row that moves writes
          one every frame, so the photo would be redrawn and decoded again each time. */}
      <div
        className={`${prefix}__photo`}
        style={face.image ? { backgroundImage: cssUrl(face.image) } : undefined}
      />
      {text || action ? (
        <div className={`${prefix}__body`}>
          {text ? <h3 className={`${prefix}__title`}>{face.title}</h3> : null}
          {text ? <p className={`${prefix}__description`}>{face.description}</p> : null}
          {action}
        </div>
      ) : null}
    </>
  );
}
