/**
 * Input's dial code, on a phone number: the country's code before the number, as part of it. Another
 * country's code comes in through a blur, and its room eases to the new code's width, so the number
 * after it slides over instead of jumping.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { useLayoutEffect, useRef } from "react";

import { RollingNote } from "../../../lib/rolling-note";

// ── Constants ─────────────────────────────

const PREFIX = "input";

// ── Part ──────────────────────────────────

export function InputDial({ dial }: { dial: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const text = `+${dial}`;

  // The room is the new code's own width, measured as it comes in (its line is as wide as its
  // words), and told to the field's text: the CSS eases the code's room there, and the number's
  // grouping, laid over the field, starts after it. Measured again if the line changes width with
  // the code still there: a web font that arrives late.
  useLayoutEffect(() => {
    const root = ref.current;
    const line = root?.querySelector<HTMLElement>(
      `.${PREFIX}__note-line:not([data-roll="out"])`,
    );
    const slot = root?.closest<HTMLElement>(`.${PREFIX}__slot`);
    if (!line || !slot) return undefined;
    const measure = () => {
      slot.style.setProperty(`--${PREFIX}-dial-width`, `${String(line.offsetWidth)}px`);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(line);
    return () => {
      observer.disconnect();
    };
  }, [text]);

  return (
    <span ref={ref} className={`${PREFIX}__dial`} aria-hidden="true">
      <RollingNote prefix={PREFIX} text={text} />
    </span>
  );
}
