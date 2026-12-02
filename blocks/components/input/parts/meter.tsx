/**
 * Input's strength meter, on a sign-up password: four segments laid into the outline's bottom line,
 * where the line parts for them as its top line parts for the label. They fill smoothly as the
 * password is typed, in the colour of its score. The verdict and the rule are the field's hint line
 * (parts/meter-line).
 * Docs: https://airflib.com/components/input
 */
"use client";

import type { CSSVariables } from "../../../lib/css-variables";
import type { PasswordStrength } from "../../../lib/password-strength";

// ── Constants ─────────────────────────────

const PREFIX = "input-meter";
/** One segment per score above "too short": 1 to 4. */
const SEGMENT_COUNT = 4;
const SEGMENTS = Array.from({ length: SEGMENT_COUNT }, (_, index) => index + 1);

// ── Part ──────────────────────────────────

interface InputMeterProps {
  strength: PasswordStrength;
  /** Nothing typed yet: nothing filled. */
  empty: boolean;
}

export function InputMeter({ strength, empty }: InputMeterProps) {
  // How many segments' worth is filled, 0 to 4: the CSS eases it on and runs it through each.
  const fill: CSSVariables = {
    "--input-meter-fill": empty ? 0 : strength.progress * SEGMENT_COUNT,
  };
  return (
    <span
      className={PREFIX}
      data-score={empty ? undefined : strength.score}
      style={fill}
      aria-hidden="true"
    >
      {SEGMENTS.map((segment) => (
        <span
          key={segment}
          className={`${PREFIX}__segment`}
          style={segmentStyle(segment)}
        />
      ))}
    </span>
  );
}

/** Where a segment starts along the fill: the first at 0, the last at 3. */
function segmentStyle(segment: number): CSSVariables {
  return { "--input-meter-segment": segment - 1 };
}
