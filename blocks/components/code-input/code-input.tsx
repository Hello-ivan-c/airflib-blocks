/**
 * Code input: one box per character for a one-time code sent by SMS or email, or shown by an
 * authenticator, with its own "send again" countdown underneath.
 * Type, paste or take the code the phone suggests; a wrong code shakes its characters out.
 * Docs: https://airflib.com/components/code-input
 */
"use client";

import { useId, useRef } from "react";

import { type CodeCharacters, codeOf } from "../../lib/code-characters";
import { useCodeAnswer } from "../../lib/use-code-answer";
import type { CSSVariables } from "../../lib/css-variables";
import { useCodeFalls } from "../../lib/use-code-falls";
import { useCodeField } from "../../lib/use-code-field";
import { useCodeFocus } from "../../lib/use-code-focus";
import { mergeMs, partMs, useCodeMerge } from "../../lib/use-code-merge";
import { useLaggedValue } from "../../lib/use-lagged-value";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useControllable } from "../../lib/use-controllable";
import { useCodeSounds } from "../../lib/use-code-sounds";
import { playPressSound } from "../../lib/use-sound";
import type { CodeInputLabels, CodeInputProps } from "./code-input.types";
import { CodeInputCells } from "./parts/cells";
import { CodeInputConfirmed } from "./parts/confirmed";
import { CodeInputResend } from "./parts/resend";
import "./code-input.css";

// ── Constants ─────────────────────────────

/** `elasticity` is given in percent. */
const PERCENT = 100;

const PREFIX = "code-input";
const CODE_LENGTH_DEFAULT = 6;
const RESEND_IN_SECONDS_DEFAULT = 30;

const DEFAULT_LABELS: CodeInputLabels = {
  label: "Verification code",
  error: "That code didn't work",
  success: "Confirmed",
  successSaid: "Code confirmed",
  checking: "Checking the code",
  digitsOnly: "Digits only",
  lettersAndDigitsOnly: "Letters and digits only",
  resendIn: "Send again in",
  resend: "Send code again",
};

// ── Component ─────────────────────────────

export function CodeInput({
  length = CODE_LENGTH_DEFAULT,
  letters = false,
  masked = false,
  value,
  defaultValue = "",
  onValueChange,
  onComplete,
  suggestedCode,
  error: answeredError = false,
  success: answeredSuccess = false,
  checking = false,
  disabled = false,
  autoFocus = false,
  name,
  resend = true,
  resendIn = RESEND_IN_SECONDS_DEFAULT,
  onResend,
  tone = "light",
  radius,
  elasticity,
  sound = true,
  labels,
  className,
  style,
  ...rest
}: CodeInputProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const characters: CodeCharacters = letters ? "alphanumeric" : "digits";
  // Your server's answer comes in as `checking`, then `success` or `error`. One that comes in the
  // middle of the wave waits for that pass to end, so nothing on screen is ever cut off.
  const { waving, error, success, shakes } = useCodeAnswer({
    checking,
    error: answeredError,
    success: answeredSuccess,
  });
  const fieldId = useId();
  const messageId = useId();
  const [stored, setStored] = useControllable({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const code = codeOf(stored, length, characters);

  // Your sound here: lib/use-code-sounds.
  const sounds = useCodeSounds(sound, shakes);

  const falls = useCodeFalls({
    shakes,
    filled: code.length > 0,
    onDropped: () => {
      setStored("");
    },
  });
  const take = (next: string) => {
    if (next.length > code.length) sounds.key(next.length === length);
    else if (next.length < code.length) sounds.remove();
    falls.noteCode(code, next);
    setStored(next);
    if (next.length === length) onComplete?.(next);
  };
  const cellsRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<HTMLSpanElement>(null);

  const right = success !== false && !error;
  const sheetRef = useRef<HTMLSpanElement>(null);
  // Let go, it stays one body while it parts: what stood on it leaves first, then the bridges go.
  // Still, nothing parts: the boxes are apart at once and take keys again.
  const still = useReducedMotion();
  const [, settling] = useLaggedValue(right, still ? 0 : partMs());
  const parting = !right && settling;
  // Its number of boxes changes the row's size, which it follows by itself.
  useCodeMerge(cellsRef, sheetRef, {
    merged: right,
    parting,
    shape: String(radius),
    ...(elasticity === undefined ? {} : { elasticity: elasticity / PERCENT }),
  });
  // Answered, or about to be: checked, right, parting again, or a wrong code falling out. It takes
  // no keys then, the caret is away and so is "send again" (which has nothing to send meanwhile).
  const answering = waving || right || parting;
  const busy = answering || falls.emptying;
  const { fieldProps, focused, activeBox, fill } = useCodeField({
    code,
    length,
    characters,
    autoFocus,
    takesKeys: !busy,
    onCode: take,
    onRefuse: (char, box) => {
      sounds.refuse();
      falls.slip(char, box);
    },
  });
  // A code the phone suggests is taken by a tap, as a button: no focus, no caret, no box picked.
  const suggests = suggestedCode !== undefined && code === "" && !disabled && !busy;
  const takeSuggested = () => {
    if (suggestedCode !== undefined) fill(codeOf(suggestedCode, length, characters));
  };
  // The caret comes back once the boxes have parted, never over them still joined, and after a
  // wrong code at the first box, once that is empty.
  const caretShown = focused && !busy && !(error !== false && code.length === length);
  const focus = useCodeFocus(cellsRef, focusRef, {
    index: activeBox,
    length,
    shown: caretShown,
  });

  const rootStyle: CSSVariables = {
    ...style,
    [`--${PREFIX}-length`]: length,
    ...(radius === undefined ? {} : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
  };
  const confirmedWords = success === true || success === false ? text.success : success;

  return (
    <div
      {...rest}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-tone={tone}
      data-error={error ? "" : undefined}
      data-success={right ? "" : undefined}
      data-checking={waving ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      data-suggests={suggests ? "" : undefined}
    >
      <label className={`${PREFIX}__label`} htmlFor={fieldId}>
        {text.label}
      </label>
      <div className={`${PREFIX}__boxes`}>
        <CodeInputCells
          code={code}
          length={length}
          masked={masked}
          falls={falls}
          shaking={shakes > 0 && error !== false}
          shakes={shakes}
          activeBox={activeBox}
          focusShown={caretShown}
          cellsRef={cellsRef}
          focusRef={focusRef}
          sheetRef={sheetRef}
          confirmed={
            right || parting ? (
              <CodeInputConfirmed
                words={confirmedWords}
                leaving={parting}
                comesInMs={still ? 0 : mergeMs()}
                sound={sound}
              />
            ) : null
          }
        />
        <input
          {...fieldProps}
          id={fieldId}
          className={`${PREFIX}__field`}
          type="text"
          {...(characters === "digits"
            ? { inputMode: "numeric", pattern: "[0-9]*" }
            : { inputMode: "text", autoCapitalize: "characters", autoCorrect: "off" })}
          autoComplete="one-time-code"
          // The boxes are one field, so LastPass would draw its icon over the last box. It alone
          // is turned away: 1Password and Bitwarden fill one-time codes, and keep their place.
          data-lpignore="true"
          spellCheck={false}
          name={name}
          disabled={disabled}
          readOnly={busy}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          onPointerDown={(event) => {
            if (!suggests) {
              // The tap that takes the field: one click in, none for the taps after it.
              if (!focused && !busy && !disabled) playPressSound(sounds.tap, event);
              focus.landNext();
              return;
            }
            event.preventDefault();
            takeSuggested();
          }}
          onFocus={() => {
            fieldProps.onFocus();
            // Reached by keyboard, it takes the suggestion at once, just as a tap does.
            if (suggests) takeSuggested();
          }}
        />
      </div>
      <Said
        id={messageId}
        labels={text}
        characters={characters}
        right={right ? (typeof success === "string" ? success : text.successSaid) : null}
        error={error}
        checking={waving}
        refused={falls.ghost?.id ?? null}
      />
      {resend ? (
        <CodeInputResend
          seconds={resendIn}
          labels={text}
          disabled={disabled}
          away={answering}
          onResend={onResend}
          onPress={sounds.resend}
        />
      ) : null}
    </div>
  );
}

// ── Internals ─────────────────────────────

/**
 * What is happening to the code, said to screen readers as it happens and never shown, as the boxes
 * show it themselves: checking, a character it cannot hold, a wrong code, a right one. A wrong code
 * interrupts; the rest wait their turn.
 */
function Said({
  id,
  labels,
  characters,
  right,
  error,
  checking,
  refused,
}: {
  /** The field points here for its description. */
  id: string;
  labels: CodeInputLabels;
  characters: CodeCharacters;
  /** A right code's words, or null. */
  right: string | null;
  error: boolean | string;
  checking: boolean;
  /** Counts the characters it could not hold while one is still slipping off; else null. */
  refused: number | null;
}) {
  const words =
    right ??
    (error !== false
      ? error === true
        ? labels.error
        : error
      : checking
        ? labels.checking
        : refused === null
          ? ""
          : characters === "digits"
            ? labels.digitsOnly
            : labels.lettersAndDigitsOnly);
  return (
    <p
      id={id}
      className="code-input__said"
      aria-live={error === false ? "polite" : "assertive"}
      aria-atomic="true"
    >
      {/* New for each refused key, so the same words are said again. */}
      <span key={refused ?? 0}>{words}</span>
    </p>
  );
}
