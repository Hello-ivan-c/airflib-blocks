/**
 * Input's strength line, on a sign-up password: the field's hint line, saying the score's word and
 * the one rule the password still falls short of. The two change together as one line, through a
 * blur like every hint under a field (the old line softens away as the new one comes up).
 * Docs: https://airflib.com/components/input
 */
"use client";

import { useState } from "react";

import type { PasswordStrength } from "../../../lib/password-strength";
import { ROLLING_NOTE_MS } from "../../../lib/rolling-note";
import { useLaggedValue } from "../../../lib/use-lagged-value";
import type { InputLabels } from "../input.types";

// ── Constants ─────────────────────────────

const PREFIX = "input-meter";

// ── Part ──────────────────────────────────

interface InputMeterLineProps {
  strength: PasswordStrength;
  /** Nothing typed yet: no verdict, only the length rule. */
  empty: boolean;
  /** Switched off, the line's words fade away (and come back the same way). */
  shown: boolean;
  minLength: number;
  text: InputLabels;
}

export function InputMeterLine({
  strength,
  empty,
  shown,
  minLength,
  text,
}: InputMeterLineProps) {
  const { score, unmetRule: rule } = strength;
  const words = [text.tooShort, text.weak, text.fair, text.good, text.strong];
  const rules = {
    length: text.ruleLength.replace("{min}", String(minLength)),
    pattern: text.rulePattern,
    variety: text.ruleVariety,
    longer: text.ruleLonger,
  };
  const line: Line = shown
    ? {
        score: empty ? null : score,
        word: empty ? "" : (words[score] ?? ""),
        rule: rule ? rules[rule] : "",
      }
    : { score: null, word: "", rule: "" };
  const key = lineKey(line);
  // The line it was, kept to roll out as the new one rolls in (React's "store what changed" pattern).
  const [held, setHeld] = useState<{ key: string; before: Line | null; line: Line }>({
    key,
    before: null,
    line,
  });
  if (held.key !== key) setHeld({ key, before: held.line, line });
  const [, rolling] = useLaggedValue(key, ROLLING_NOTE_MS);
  const leaving = rolling ? held.before : null;

  return (
    <span className="input__note-window">
      <Words key={key} line={line} label={text.strength} roll={rolling ? "in" : null} />
      {leaving ? (
        <Words key={lineKey(leaving)} line={leaving} label={text.strength} roll="out" />
      ) : null}
    </span>
  );
}

/** One line: the score it is for, its word and its rule. */
interface Line {
  score: number | null;
  word: string;
  rule: string;
}

function lineKey(line: Line): string {
  return `${String(line.score)}|${line.word}|${line.rule}`;
}

/** Standing, or rolling in or out, in the colour of the score it was for. */
function Words({
  line,
  label,
  roll,
}: {
  line: Line;
  label: string;
  roll: "in" | "out" | null;
}) {
  return (
    <span
      className={`input__note-line ${PREFIX}__line`}
      data-score={line.score ?? undefined}
      data-roll={roll ?? undefined}
      aria-hidden={roll === "out" ? "true" : undefined}
    >
      {line.word ? (
        <>
          <span className={`${PREFIX}__unseen`}>{label}</span>{" "}
          <span className={`${PREFIX}__word`}>{line.word}</span>{" "}
        </>
      ) : null}
      {line.rule ? <span className={`${PREFIX}__rule`}>{line.rule}</span> : null}
    </span>
  );
}
