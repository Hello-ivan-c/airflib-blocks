/**
 * Input's country button, on a phone number: a chevron and the flag, last in the field. The flag is
 * the country's square flag from lib/country-flag, the same on every system (flag emoji are not:
 * Windows draws them as two letters).
 * A press opens the device's own list of countries, the native select laid unseen over the flag, so
 * a phone shows its wheel or sheet and a keyboard types to find a country. A pick sends focus on to
 * the number. On a disabled or read-only field the country cannot change.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { CountryFlag } from "../../../lib/country-flag";
import type { PhoneCountry } from "../../../lib/phone-countries";
import { useLaggedValue } from "../../../lib/use-lagged-value";
import { playPressSound, useSound } from "../../../lib/use-sound";
import type { InputLabels } from "../input.types";
import "./country.css";

// ── Constants ─────────────────────────────

const PREFIX = "input-country";
/** A press on the country and a pick: the click the field's own tap and its eye play. */
const SWITCH_SOUND = { on: true } as const;
/** The select's value while the number's code is not in the list. */
const OTHER = "";
/** As long as one flag takes to fade into the next (input.css's `--input-flag-fade`). */
const FLAG_FADE_MS = 280;

// ── Part ──────────────────────────────────

interface InputCountryProps {
  /** The country the number is read in, or `null` for a code not in the list. */
  country: PhoneCountry | null;
  countries: readonly PhoneCountry[];
  onPick: (country: PhoneCountry) => void;
  disabled: boolean;
  /** A read-only number keeps its country too: the select is off, as on a disabled field. */
  readOnly: boolean;
  sound: boolean;
  text: InputLabels;
}

export function InputCountry({
  country,
  countries,
  onPick,
  disabled,
  readOnly,
  sound,
  text,
}: InputCountryProps) {
  const off = disabled || readOnly;
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playSwitch = useSound("switch", SWITCH_SOUND);
  // Picked, the old flag fades out over the new one as it fades in, in the same place.
  const code = country?.code ?? OTHER;
  const [before, fading] = useLaggedValue(code, FLAG_FADE_MS);

  return (
    <span className={PREFIX} data-disabled={off ? "" : undefined}>
      {/* The chevron first, the flag last, at the field's end. */}
      <ChevronGlyph />
      <span className={`${PREFIX}__flag`} aria-hidden="true">
        <span
          key={code}
          className={`${PREFIX}__flag-face`}
          data-fade={fading ? "in" : undefined}
        >
          <Flag code={country?.code} />
        </span>
        {fading ? (
          <span key={`${before}-out`} className={`${PREFIX}__flag-face`} data-fade="out">
            <Flag code={before === OTHER ? undefined : before} />
          </span>
        ) : null}
      </span>
      <select
        className={`${PREFIX}__select`}
        aria-label={text.country}
        value={country?.code ?? OTHER}
        disabled={off}
        onPointerDown={(event) => {
          if (sound) playPressSound(playSwitch, event);
        }}
        onChange={(event) => {
          const next = countries.find((each) => each.code === event.target.value);
          if (!next) return;
          if (sound) playSwitch();
          onPick(next);
        }}
      >
        {/* A pasted number's code may be in no country of the list: it shows as "Other". */}
        {country ? null : (
          <option value={OTHER} disabled>
            {text.otherCountry}
          </option>
        )}
        {countries.map((each) => (
          <option key={each.code} value={each.code}>
            {`${each.name} +${each.dial}`}
          </option>
        ))}
      </select>
    </span>
  );
}

// ── Internals ─────────────────────────────

function ChevronGlyph() {
  return (
    <svg className={`${PREFIX}__chevron`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 10l5 5 5-5" />
    </svg>
  );
}

/** A country's flag; a globe when the code is in no country of the set. */
function Flag({ code }: { code: string | undefined }) {
  return (
    <CountryFlag
      code={code}
      className={`${PREFIX}__flag-image`}
      fallback={<GlobeGlyph />}
    />
  );
}

/** Stands in for a flag when the number's code is not in the list. */
function GlobeGlyph() {
  return (
    <svg className={`${PREFIX}__globe`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
    </svg>
  );
}
