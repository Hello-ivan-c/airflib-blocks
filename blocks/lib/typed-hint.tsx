/**
 * typedHint: words typed after a label ("Where to – Barcelona"). While `active` is false it
 * rests: the words stay as they were, for the block's CSS to fade out whole. Active again, it
 * types from the first letter (lib/use-typewriter). Each block styles `__hint` (`data-rest`) and
 * `__hint-text` under its own prefix.
 * Docs: https://airflib.com/docs/lib#typed-hint
 */
"use client";

import { useState } from "react";

import { useReducedMotion } from "./use-reduced-motion";
import { useTypewriter } from "./use-typewriter";

export function TypedHint({
  prefix,
  separator,
  lines,
  active,
}: {
  prefix: string;
  /** What stands between the label and the typed words. */
  separator: string;
  lines: readonly string[];
  active: boolean;
}) {
  const typed = useTypewriter({ lines, active, reducedMotion: useReducedMotion() });
  const [words, setWords] = useState(typed);
  if (active && typed !== words) setWords(typed);
  if (words === "") return null;
  return (
    <span
      className={`${prefix}__hint`}
      data-rest={active ? undefined : ""}
      aria-hidden="true"
    >
      <span className={`${prefix}__hint-text`}>
        {separator}
        {words}
      </span>
    </span>
  );
}
