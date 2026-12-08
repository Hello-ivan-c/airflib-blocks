/**
 * Search button: a compact round search button that grows into a field, then parts into the field
 * and a round button that closes it.
 * Press it to search; Escape or the round button puts it away, the same road back.
 * Docs: https://airflib.com/components/search-button
 */
"use client";

import { useEffect, useId, useRef, useState } from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { NO_PASSWORD_MANAGER } from "../../lib/no-password-manager";
import { useCling } from "../../lib/use-cling";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useControllable } from "../../lib/use-controllable";
import { playPressSound, useSound } from "../../lib/use-sound";
import type { SearchButtonProps } from "./search-button.types";
import "./search-button.css";

// ── Constants ─────────────────────────────

const PREFIX = "search-button";
/**
 * The field has grown most of its way by now, and the round button starts to part from it. The
 * stylesheet's `--search-button-part-after` is the same wait, for the field's own end.
 */
const PART_AFTER_MS = 190;
/** How long the typed text takes to dissolve as it is put away (the stylesheet's `--search-button-erase`). */
const ERASE_MS = 230;

// ── Component ─────────────────────────────

export function SearchButton({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  value,
  defaultValue = "",
  onValueChange,
  onSearch,
  placeholder = "Search",
  align = "center",
  tone = "light",
  radius,
  labels = {},
  sound = true,
  className,
  style,
  ...rest
}: SearchButtonProps) {
  const [open, setOpen] = useControllable({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [text, setText] = useControllable({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const leaving = useLeavingText(open, text);
  const inputId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const islandRef = useRef<HTMLDivElement>(null);
  const neckRef = useRef<HTMLSpanElement>(null);

  // With motion reduced the field stands open at once, so the round button is there with it.
  const reduced = useReducedMotion();
  const parted = useLater(open, reduced ? 0 : PART_AFTER_MS);
  const cling = useCling({ field: fieldRef, button: islandRef, neck: neckRef }, parted);

  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playOpen = useSound("drop-press");
  const playClose = useSound("drop-release");

  const show = () => {
    setOpen(true);
    // In the press itself: a phone brings its keyboard up only for a focus the finger made.
    inputRef.current?.focus({ preventScroll: true });
  };
  const putAway = () => {
    setOpen(false);
    if (text !== "") setText("");
    triggerRef.current?.focus({ preventScroll: true });
  };

  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
  };

  return (
    <div
      {...rest}
      role="search"
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-state={open ? "open" : "closed"}
      data-tone={tone}
      data-align={align}
      data-parted={parted ? "" : undefined}
    >
      <div className={`${PREFIX}__stage`}>
        <div className={`${PREFIX}__frame`}>
          <span ref={neckRef} className={`${PREFIX}__neck`} aria-hidden="true" />
          <div ref={fieldRef} className={`${PREFIX}__field`}>
            <button
              ref={triggerRef}
              type="button"
              className={`${PREFIX}__trigger`}
              aria-label={labels.open ?? "Search"}
              aria-expanded={open}
              aria-controls={inputId}
              tabIndex={open ? -1 : undefined}
              onPointerDown={(event) => {
                if (sound && !open) playPressSound(playOpen, event);
              }}
              onClick={(event) => {
                if (sound && !open) playPressSound(playOpen, event);
                show();
              }}
            >
              <svg className={`${PREFIX}__glyph`} viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4 4" />
              </svg>
            </button>
            <input
              ref={inputRef}
              id={inputId}
              className={`${PREFIX}__input`}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              {...NO_PASSWORD_MANAGER}
              aria-label={labels.field ?? "Search"}
              aria-hidden={open ? undefined : true}
              tabIndex={open ? undefined : -1}
              placeholder={placeholder}
              value={leaving ?? text}
              data-leaving={leaving === null ? undefined : ""}
              onChange={(event) => {
                setText(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") putAway();
                if (event.key === "Enter") onSearch?.(text);
              }}
            />
          </div>
          <div ref={islandRef} className={`${PREFIX}__island`}>
            <button
              type="button"
              className={`${PREFIX}__close`}
              aria-label={labels.close ?? "Close search"}
              inert={!open}
              onPointerDown={(event) => {
                if (event.button === 0) cling.press();
                if (sound) playPressSound(playClose, event);
              }}
              onPointerUp={cling.release}
              onPointerCancel={cling.release}
              onPointerLeave={cling.release}
              onClick={(event) => {
                // By key there is no pointer to hold: the press and the letting go are one.
                if (event.detail === 0) cling.tap();
                if (sound) playPressSound(playClose, event);
                putAway();
              }}
            >
              <svg className={`${PREFIX}__glyph`} viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Internals ─────────────────────────────

/**
 * The text that was in the field as it closed and emptied, for as long as it takes to dissolve:
 * the closing field goes on showing it, wiped away the way the field folds, rather than swapping
 * to the placeholder under the eye. Null the rest of the time, and the moment the field opens
 * again.
 */
function useLeavingText(open: boolean, text: string): string | null {
  const [seen, setSeen] = useState({ open, text });
  const [leaving, setLeaving] = useState<string | null>(null);
  if (seen.open !== open || seen.text !== text) {
    setSeen({ open, text });
    if (open) setLeaving(null);
    else if (seen.open && seen.text !== "" && text === "") setLeaving(seen.text);
  }
  useEffect(() => {
    if (leaving === null) return undefined;
    const timer = window.setTimeout(() => {
      setLeaving(null);
    }, ERASE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [leaving]);
  return leaving;
}

/** True once `on` has held for `afterMs` (at once for 0), and false the moment it ends. */
function useLater(on: boolean, afterMs: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on || afterMs === 0) return undefined;
    const timer = window.setTimeout(() => {
      setLate(true);
    }, afterMs);
    return () => {
      window.clearTimeout(timer);
      setLate(false);
    };
  }, [on, afterMs]);
  return on && (late || afterMs === 0);
}
