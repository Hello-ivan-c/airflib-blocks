/**
 * Locate button: "use where I am", as a row with an icon. Its arrow rocks like a balance while your
 * app looks for the place, swings down and turns into a pin once it is found, then drops back into
 * the arrow, ready again. If the place cannot be found, or the browser is refused the location, it
 * says so under the title for a while, and a press tries again.
 * Docs: https://airflib.com/components/locate-button
 */
"use client";

import { type ComponentPropsWithRef, useRef } from "react";

import type { BlockStyle, CSSVariables } from "../../lib/css-variables";
import { LocateGlyph } from "../../lib/locate-glyph";
import { placeFieldVars } from "../../lib/place-field";
import { RollingNote } from "../../lib/rolling-note";
import { type LocatePhase, useLocate } from "../../lib/use-locate";
import { playPressSound, useSound } from "../../lib/use-sound";
import "./locate-button.css";

// ── Constants ─────────────────────────────

const PREFIX = "locate-button";
/** The stand-in lookup of the default `onLocate` takes this long. */
const SAMPLE_LOOKUP_MS = 3200;
const TAP_SOUND = { muffle: 0.08, durationMs: 18, gain: 0.72 } as const;

// ── Types ─────────────────────────────────

export type LocateButtonTone = "light" | "dark";
/** Where the lookup is: at rest, looking (the arrow hunts), found (it points at you and becomes a pin), or failed or denied (the arrow rests, the line under the title says why; a press tries again). */
export type LocateButtonPhase = LocatePhase;
/** The icon drawn in outline, or solid. */
export type LocateButtonIcon = "outline" | "filled";

/** Every word the button shows; pass any of them to translate or reword. */
export interface LocateButtonLabels {
  title: string;
  /** Under the title, at rest. */
  note: string;
  /** Under the title while looking. */
  locating: string;
  /** Under the title for a moment once found. */
  located: string;
  /** Under the title for a while when the lookup failed. */
  failed: string;
  /** Under the title for a while when the browser was refused the location. */
  denied: string;
}

const DEFAULT_LABELS: LocateButtonLabels = {
  title: "Use current location",
  note: "Find places near you",
  locating: "Finding you…",
  located: "Found you",
  failed: "Couldn't find you. Try again",
  denied: "Location access is off",
};

export interface LocateButtonProps<T = unknown> extends Omit<
  ComponentPropsWithRef<"button">,
  "children"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /**
   * Drive it from your own events: `"locating"` when you start looking, `"found"` when you have the
   * place, `"failed"` or `"denied"` when it could not be had, `"idle"` once you are done showing it.
   * Set this and the button runs no lookup of its own;
   * handle the press with `onClick`. @default undefined (it runs `onLocate` itself)
   */
  phase?: LocateButtonPhase;
  /** Your lookup, sync or async: the device position, an IP guess, a saved place. A rejection shows why for a few seconds (`denied` or `failed`), then rests again. @default a stand-in that answers after a moment */
  onLocate?: () => T | Promise<T>;
  /** Fired with what `onLocate` answered, as soon as it answers: the pin lands a moment later. */
  onLocated?: (result: T) => void;
  /** Light or dark paint. It does not follow the page theme. @default "light" */
  tone?: LocateButtonTone;
  /** The arrow and the pin in outline, or solid. @default "outline" */
  icon?: LocateButtonIcon;
  /** Corner radius of the icon's tile, in pixels. @default 12 */
  radius?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) on press and, once found, as the arrow comes to point at you. @default true */
  sound?: boolean;
  /** Words to show instead of the English defaults, any subset. @default English */
  labels?: Partial<LocateButtonLabels>;
}

// ── Component ─────────────────────────────

export function LocateButton<T = unknown>({
  phase: phaseProp,
  onLocate,
  onLocated,
  tone = "light",
  icon = "outline",
  radius,
  sound = true,
  labels,
  className,
  style,
  onClick,
  ...rest
}: LocateButtonProps<T>) {
  const text = { ...DEFAULT_LABELS, ...labels };
  // The tile under the glyph: the glyph's physics turns and presses it.
  const markRef = useRef<HTMLSpanElement>(null);
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playTap = useSound("tap", TAP_SOUND);
  const playFound = useSound("found");
  const own = useLocate<T | undefined>(onLocate ?? sampleLocate, (result) => {
    // The stand-in answers nothing: only a real lookup's answer is handed on.
    if (result !== undefined) onLocated?.(result);
  });
  const phase = phaseProp ?? own.phase;
  // At rest, or after a failure: a press looks (again). Looking or just found, presses are ignored.
  const ready = phase !== "locating" && phase !== "found";

  const rootStyle: CSSVariables = {
    ...placeFieldVars(PREFIX, tone),
    ...style,
    ...(radius === undefined ? {} : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
  };

  return (
    <button
      type="button"
      {...rest}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-phase={phase}
      data-tone={tone}
      // Stays focusable while busy, so the keyboard is not thrown out mid-lookup; presses are ignored.
      aria-disabled={ready ? undefined : true}
      aria-busy={phase === "locating"}
      onPointerDown={(event) => {
        if (sound && ready) playPressSound(playTap, event);
      }}
      onClick={(event) => {
        if (!ready) return;
        if (sound) playPressSound(playTap, event);
        onClick?.(event);
        if (phaseProp === undefined) own.locate();
      }}
    >
      <span ref={markRef} className={`${PREFIX}__mark`}>
        <LocateGlyph
          prefix={PREFIX}
          phase={phase}
          filled={icon === "filled"}
          tile={markRef}
          // The motion says when: as the arrow first points at you, the pin a beat behind it.
          onArrive={() => {
            if (sound) playFound();
          }}
        />
      </span>
      <span className={`${PREFIX}__text`}>
        <span className={`${PREFIX}__title`}>{text.title}</span>
        <span className={`${PREFIX}__note`} aria-live="polite">
          <RollingNote
            runningDots
            prefix={PREFIX}
            text={
              {
                idle: text.note,
                locating: text.locating,
                found: text.located,
                failed: text.failed,
                denied: text.denied,
              }[phase]
            }
          />
        </span>
      </span>
    </button>
  );
}

// ── Internals ─────────────────────────────

function sampleLocate(): Promise<undefined> {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      resolve(undefined);
    }, SAMPLE_LOOKUP_MS);
  });
}
