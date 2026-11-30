/**
 * CSS variables: lets a block pass custom properties through `style`
 * without type assertions.
 * Docs: https://airflib.com/docs/lib#css-variables
 */

import type { CSSProperties } from "react";

/** A `style` object that also accepts custom properties such as `--card-browse-radius`. */
export type CSSVariables = CSSProperties &
  Partial<Record<`--${string}`, string | number>>;

/**
 * A block's `style` prop: any React style, or one with the block's CSS tokens written straight in
 * (`style={{ "--card-browse-stack-height": "300px" }}`), with no cast either way.
 */
export type BlockStyle = CSSProperties | CSSVariables;

/** A CSS `url()` value for a custom property, safely quoted. */
export function cssUrl(value: string): string {
  return `url(${JSON.stringify(value)})`;
}
