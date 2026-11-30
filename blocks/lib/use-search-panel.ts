/**
 * useSearchPanel: how a search screen's panel comes and goes. It stands around the bar it belongs
 * to, follows a pull down as a sheet, closes on Escape handing focus back, and counts its openings,
 * so each finds a fresh list.
 * Docs: https://airflib.com/docs/lib#use-search-panel
 */
"use client";

import type { RefObject } from "react";

import { useOpenAround } from "./open-around";
import { useDialogReturn } from "./use-dialog-return";
import { useOpenings } from "./use-openings";
import { useSheetDrag } from "./use-sheet-drag";

/** The panel is this much wider than the search bar it belongs to, on each side. */
const FROM_GUTTER_PX = 16;
/** The longest closing: two drops run into one, the card unfolds, and the screen dissolves. */
const MOVING_MS = 520;

interface SearchPanelOptions {
  prefix: string;
  rootRef: RefObject<HTMLDivElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  /** The bar it belongs to. */
  from: RefObject<HTMLElement | null> | undefined;
  open: boolean;
  presentation: "fullscreen" | "sheet";
  onClose: () => void;
}

export function useSearchPanel({
  prefix,
  rootRef,
  panelRef,
  from,
  open,
  presentation,
  onClose,
}: SearchPanelOptions) {
  // Each opening finds a fresh list, mounted once the last closing played out; closing keeps it.
  const openings = useOpenings(open, MOVING_MS);
  const drag = useSheetDrag({
    prefix,
    rootRef,
    sheetRef: panelRef,
    enabled: open && presentation === "sheet",
    onDismiss: onClose,
  });
  useOpenAround(prefix, rootRef, from, FROM_GUTTER_PX, `${String(open)}:${presentation}`);
  // Escape puts it away; closed, focus goes back to the field that opened it.
  useDialogReturn({ open, rootRef, onEscape: onClose });
  return { openings, drag };
}
