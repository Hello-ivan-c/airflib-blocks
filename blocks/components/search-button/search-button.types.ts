/**
 * The public types of Search button.
 * Docs: https://airflib.com/components/search-button
 */
import type { ComponentPropsWithRef } from "react";

import type { BlockStyle } from "../../lib/css-variables";

/** Ink and fill for a light or a dark page. */
export type SearchButtonTone = "light" | "dark";

/** The words a screen reader hears. */
export interface SearchButtonLabels {
  /** The round button, closed. @default "Search" */
  open?: string;
  /** The field. @default "Search" */
  field?: string;
  /** The round button beside the open field. @default "Close search" */
  close?: string;
}

/**
 * Where the button stands in the room the open field takes: in its middle (it grows both ways),
 * at its start, or at its end (it grows towards the start, as at the end of a header).
 */
export type SearchButtonAlign = "start" | "center" | "end";

export interface SearchButtonProps extends Omit<
  ComponentPropsWithRef<"div">,
  "style" | "defaultValue" | "onChange"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Whether the field is open, when you hold that state. @default undefined */
  open?: boolean;
  /** Whether it starts open, when it holds the state itself. @default false */
  defaultOpen?: boolean;
  /** Called when a press, Escape or the round button opens or closes it. @default undefined */
  onOpenChange?: (open: boolean) => void;
  /** The text in the field, when you hold it. @default undefined */
  value?: string;
  /** The text it starts with, when it holds the text itself. @default "" */
  defaultValue?: string;
  /** Called with the text as it is typed, and with "" as the field closes. @default undefined */
  onValueChange?: (value: string) => void;
  /** Called with the text when Enter is pressed. @default undefined */
  onSearch?: (value: string) => void;
  /** Shown in the empty field. @default "Search" */
  placeholder?: string;
  /** Where the button stands in the room the open field takes (see `SearchButtonAlign`). @default "center" */
  align?: SearchButtonAlign;
  /** Ink and fill for a light or a dark page. @default "light" */
  tone?: SearchButtonTone;
  /**
   * Corner radius in pixels; at half the height or more the field is a pill and the button a
   * circle. Inside a flow, the flow's radius applies until this is set.
   * @default 24
   */
  radius?: number;
  /** The words a screen reader hears. @default {} */
  labels?: SearchButtonLabels;
  /** Your own sound (`lib/use-sound`, silent as shipped) as it opens and as it closes. @default true */
  sound?: boolean;
}
