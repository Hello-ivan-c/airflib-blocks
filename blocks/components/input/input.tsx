/**
 * Input: one labelled field for any kind of text a form asks for: plain text, an email, a
 * password with its eye and strength meter, a phone number with its country.
 * Tap it and type: the label rises out of the way, the line under it helps or says what is wrong.
 * Each kind (text, password, phone) is a short function that fills the slots of one shell, `Field`:
 * the label, the box and the line under it. What a slot holds is a part in `parts/`.
 * Docs: https://airflib.com/components/input
 */
"use client";

import {
  type ChangeEvent,
  type FocusEvent,
  type InputHTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { PASSWORD_MIN_LENGTH_DEFAULT, ratePassword } from "../../lib/password-strength";
import { pickCountries, type PhoneCountry } from "../../lib/phone-countries";
import { formatNational } from "../../lib/phone-number";
import { placeFieldVars } from "../../lib/place-field";
import { RollingNote } from "../../lib/rolling-note";
import { useCapsLock } from "../../lib/use-caps-lock";
import { useControllable } from "../../lib/use-controllable";
import { useEdgeFade } from "../../lib/use-edge-fade";
import { useFieldErase } from "../../lib/use-field-erase";
import { useFocusWithin } from "../../lib/use-focus-within";
import { useInputLabelShift } from "../../lib/use-input-label-shift";
import { useInputLeadingFold } from "../../lib/use-input-leading-fold";
import { useMergedRef } from "../../lib/use-merged-ref";
import { usePasswordReveal } from "../../lib/use-password-reveal";
import { usePhoneInput } from "../../lib/use-phone-input";
import { playPressSound, useSound } from "../../lib/use-sound";
import { useStableCallback } from "../../lib/use-stable-callback";
import type {
  InputBaseProps,
  InputLabels,
  InputPasswordProps,
  InputPasswordScore,
  InputPhoneProps,
  InputProps,
  InputTextProps,
  InputType,
} from "./input.types";
import { InputClear } from "./parts/clear";
import { InputCountry } from "./parts/country";
import { InputCounter } from "./parts/counter";
import { InputDial } from "./parts/dial";
import { InputEye } from "./parts/eye";
import { InputLeading } from "./parts/leading";
import { InputMeter } from "./parts/meter";
import { InputMeterLine } from "./parts/meter-line";
import { InputOutline } from "./parts/outline";
import { InputRevealGhost } from "./parts/reveal-ghost";
import "./input.css";
// Sections of input.css, in the order the cascade needs: the wipe takes over the fades set before it.
import "./input-outline.css";
import "./input-leading.css";
import "./input-control.css";
import "./input-dial.css";
import "./input-reveal.css";
import "./input-erase.css";
import "./input-label.css";
import "./input-actions.css";
import "./input-footer.css";
import "./input-counter.css";
import "./input-meter.css";

// ── Constants ─────────────────────────────

const PREFIX = "input";
/** How long the cross wipes the text away before the field empties: read from the stylesheet. */
const ERASE_DURATION_VAR = `--${PREFIX}-erase`;
/** Where the text slot starts past the box's padding, measured for the stylesheet. */
const LABEL_SHIFT_VAR = `--${PREFIX}-label-shift`;
/**
 * The field's own controls and yours (the cross, the eye, the country, a `trailing` action): each
 * makes its own sound or none, so a tap anywhere else is a tap into the field.
 */
const CONTROL_TARGETS = "button, a, select, [tabindex]";
/** A press on these inside the field is theirs; anywhere else on the field types into it. */
const OWN_PRESS_TARGETS = `input, textarea, ${CONTROL_TARGETS}`;
/** The tap that takes the field: a click, the same one the eye and the country play. */
const FIELD_TAP_SOUND = { on: true } as const;
/** A placeholder in the country's own grouping: these digits poured into its mask. */
const PLACEHOLDER_DIGITS = "123456789012345";

/** What the field is called when no `label` is given, by kind. */
const DEFAULT_LABEL: Record<InputType, string> = {
  text: "Name",
  email: "Email",
  url: "Website",
  search: "Search",
  number: "Number",
  password: "Password",
  tel: "Phone number",
};

const DEFAULT_LABELS: InputLabels = {
  clear: "Clear",
  counter: "{count} of {max} characters",
  show: "Show password",
  hide: "Hide password",
  capsLock: "Caps Lock is on",
  strength: "Strength:",
  tooShort: "Too short",
  weak: "Weak",
  fair: "Fair",
  good: "Good",
  strong: "Strong",
  ruleLength: "Use at least {min} characters",
  rulePattern: "Avoid predictable patterns",
  ruleVariety: "Add capitals, digits or symbols",
  ruleLonger: "Add a few more characters",
  country: "Country",
  otherCountry: "Other",
  phoneFormat: "Format: {format}",
};

// ── Types ─────────────────────────────────

type Handlers = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "onFocus" | "onBlur" | "onKeyDown" | "onKeyUp" | "onPaste"
>;

interface FieldProps {
  /**
   * What the kind left of the customer's props: the shell's own, and the input's. A `type` left in
   * gives way to the kind's.
   */
  base: Omit<InputBaseProps, "value" | "defaultValue" | "sound" | "labels"> & {
    type?: InputType;
    minLength?: number | undefined;
  };
  kind: InputType;
  text: InputLabels;
  /** Whether a tap into the field makes its sound. */
  sound: boolean;
  /** The text the input shows. */
  shown: string;
  /** The count, when it runs ahead of the text: none as the cross wipes it. */
  length?: number | undefined;
  inputRef: RefObject<HTMLInputElement | null>;
  /** The kind's say over the input; its handlers run before the customer's. */
  control: Handlers & { type: InputHTMLAttributes<HTMLInputElement>["type"] };
  /** The kind's defaults for the input, which the customer's own props override. */
  defaults?: InputHTMLAttributes<HTMLInputElement>;
  /** Before `trailing`: the clear button, the eye, the phone's country. */
  end?: ReactNode;
  /** Laid over the input's text: the password's dots or letters, leaving. */
  over?: ReactNode;
  /** Before the input's text, in line with it: a phone number's dial code. */
  before?: ReactNode;
  /** Laid into the outline's bottom line, which parts for it: the strength meter. */
  edge?: ReactNode;
  /** The line under the field in place of `hint`, when there is no error: the strength's words.
      Kept in the page while switched off, so its words can fade away as the line shuts. */
  note?: ReactNode;
  /** Whether `note` has words to show: the line opens for it. */
  noteShown?: boolean;
  /** Between the field and the line under it: the Caps Lock notice, a phone number's hidden input. */
  below?: ReactNode;
  /** Counts the characters against this maximum. */
  counter?: number | undefined;
  describedBy?: (string | false)[];
  rootData?: Record<`data-${string}`, string | undefined>;
}

// ── Component ─────────────────────────────

export function Input(props: InputProps) {
  // `state="disabled"` is `disabled`: every kind reads the one flag, its buttons with it.
  const field = {
    ...props,
    disabled: props.disabled === true || props.state === "disabled",
  };
  // Each kind is its own component: switching `type` starts the field afresh, its hooks with it.
  if (field.type === "password") return <PasswordInput {...field} />;
  if (field.type === "tel") return <PhoneInput {...field} />;
  return <TextInput {...field} />;
}

function TextInput({
  type = "text",
  value: valueProp,
  defaultValue = "",
  onValueChange,
  clearable = false,
  counter = false,
  sound = true,
  labels,
  ...base
}: InputTextProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useControllable({
    value: valueProp,
    defaultValue,
    onChange: onValueChange,
  });
  const canClear = clearable && !base.disabled && !base.readOnly;
  // Pressed, the cross dissolves at once, shrinking, while the text is wiped away.
  const { erasing, erase } = useFieldErase(inputRef, ERASE_DURATION_VAR);
  const clearShown = canClear && value !== "" && !erasing;

  return (
    <Field
      base={base}
      kind={type}
      text={text}
      sound={sound}
      shown={value}
      // The count runs to nothing as the cross is pressed, while the text still wipes away.
      length={erasing ? 0 : undefined}
      inputRef={inputRef}
      control={{
        type,
        onChange: (event) => {
          setValue(event.target.value);
        },
      }}
      counter={counter ? base.maxLength : undefined}
      end={
        // Kept in the page while the field can be cleared, so it can fade in and out of a blur;
        // hidden, it takes no presses and no focus.
        canClear ? (
          <InputClear shown={clearShown} erase={erase} sound={sound} text={text} />
        ) : null
      }
    />
  );
}

function PasswordInput({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  purpose = "sign-in",
  minLength: minLengthProp,
  onStrengthChange,
  strengthHint = true,
  sound = true,
  labels,
  ...base
}: InputPasswordProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const ownId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useControllable({
    value: valueProp,
    defaultValue,
    onChange: onValueChange,
  });
  const reveal = usePasswordReveal(inputRef);
  const capsLock = useCapsLock();
  const signUp = purpose === "sign-up";
  const minLength = minLengthProp ?? PASSWORD_MIN_LENGTH_DEFAULT;
  const strength = signUp ? ratePassword(value, minLength) : null;
  const score = strength?.score;
  const reportStrength = useStableCallback((next: InputPasswordScore) => {
    onStrengthChange?.(next);
  });

  useEffect(() => {
    if (score !== undefined) reportStrength(score);
  }, [score, reportStrength]);

  const inputId = base.id ?? `${ownId}-input`;
  const capsId = `${ownId}-caps`;

  return (
    <Field
      // A minimum passed is the input's own too; the default only rates, never stops a form.
      base={{ ...base, id: inputId, minLength: minLengthProp }}
      kind="password"
      text={text}
      sound={sound}
      shown={value}
      inputRef={inputRef}
      rootData={{ "data-shown": reveal.shown ? "" : undefined }}
      defaults={{
        autoComplete: signUp ? "new-password" : "current-password",
        autoCapitalize: "none",
        autoCorrect: "off",
        spellCheck: false,
      }}
      control={{
        type: reveal.shown ? "text" : "password",
        onChange: (event) => {
          setValue(event.target.value);
        },
        ...capsLock.handlers,
      }}
      over={<InputRevealGhost shown={reveal.shown} value={value} input={inputRef} />}
      describedBy={[capsLock.on && capsId]}
      end={
        <InputEye
          reveal={reveal}
          controls={inputId}
          disabled={base.disabled ?? false}
          sound={sound}
          text={text}
        />
      }
      edge={
        strength ? <InputMeter strength={strength} empty={value === ""} /> : undefined
      }
      // The strength's words are the password's hint: switched off, they fade away and the bar alone
      // tells it.
      note={
        strength ? (
          <InputMeterLine
            strength={strength}
            empty={value === ""}
            shown={strengthHint}
            minLength={minLength}
            text={text}
          />
        ) : undefined
      }
      noteShown={strengthHint}
      // Always in the page, so its words are read out as they come; empty, it takes no room.
      below={
        <p id={capsId} className={`${PREFIX}__notice`} role="status">
          {capsLock.on ? text.capsLock : null}
        </p>
      }
    />
  );
}

function PhoneInput({
  value,
  defaultValue,
  onValueChange,
  country: countryProp,
  defaultCountry,
  onCountryChange,
  countries: countriesProp,
  name,
  sound = true,
  labels,
  ...base
}: InputPhoneProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const ownId = useId();
  const countries = pickCountries(countriesProp);
  const inputRef = useRef<HTMLInputElement>(null);
  const phone = usePhoneInput({
    inputRef,
    value,
    defaultValue,
    onValueChange,
    country: countryProp,
    defaultCountry:
      defaultCountry === undefined ? (countries[0]?.code ?? null) : defaultCountry,
    onCountryChange,
    countries,
  });
  const { country } = phone;
  // The grouping the field shows as its placeholder, and says to a screen reader with the code.
  const grouping = country ? formatNational(PLACEHOLDER_DIGITS, country) : "+";
  const format = country ? `+${country.dial} ${grouping}` : undefined;
  const formatId = `${ownId}-format`;

  const pick = (next: PhoneCountry) => {
    phone.pick(next);
    // Focus goes on to the number, so typing carries on from the country just picked.
    inputRef.current?.focus();
  };

  return (
    <Field
      base={base}
      kind="tel"
      text={text}
      sound={sound}
      shown={phone.text}
      inputRef={inputRef}
      defaults={{
        inputMode: "tel",
        autoComplete: "tel",
      }}
      // The number's grouping, as a placeholder of the field's own that turns over with the country.
      over={
        <span className={`${PREFIX}__mask`} aria-hidden="true">
          <RollingNote prefix={PREFIX} text={grouping} />
        </span>
      }
      control={{
        type: "tel",
        onChange: phone.onChange,
        onPaste: phone.onPaste,
      }}
      // The code stands before the number as part of it, shown with the number's grouping once the
      // field is focused or filled; at rest the field says only its name.
      before={country ? <InputDial dial={country.dial} /> : undefined}
      describedBy={[format !== undefined && formatId]}
      // The country, last in the field: the number reads first.
      end={
        <InputCountry
          country={country}
          countries={countries}
          onPick={pick}
          disabled={base.disabled ?? false}
          readOnly={base.readOnly ?? false}
          sound={sound}
          text={text}
        />
      }
      // The form gets the number in E.164 under `name`, not the grouped text on screen: off while
      // the field is, and sent with the form the field names.
      below={
        <>
          {format === undefined ? null : (
            <span id={formatId} className={`${PREFIX}__unseen`}>
              {text.phoneFormat.replace("{format}", format)}
            </span>
          )}
          {name === undefined ? null : (
            <input
              type="hidden"
              name={name}
              value={phone.value}
              disabled={base.disabled}
              form={base.form}
            />
          )}
        </>
      }
    />
  );
}

/** The field every kind shares: label, box, icon and action, the line under it. */
function Field({
  base,
  kind,
  text,
  sound,
  shown,
  length = shown.length,
  inputRef,
  control,
  defaults,
  end,
  over,
  before,
  edge,
  note,
  noteShown = true,
  below,
  counter,
  describedBy: kindDescribedBy = [],
  rootData,
}: FieldProps) {
  const {
    label = DEFAULT_LABEL[kind],
    labelStyle = "float",
    hint,
    state = "default",
    error = false,
    leading,
    trailing,
    tone = "light",
    radius,
    size = "md",
    className,
    style,
    ref,
    id,
    maxLength,
    disabled = false,
    readOnly = false,
    required = false,
    "aria-describedby": describedByProp,
    onChange,
    onFocus,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPaste,
    ...native
  } = base;
  const ownId = useId();
  const inputId = id ?? `${ownId}-input`;
  const messageId = `${ownId}-message`;
  const counterId = `${ownId}-counter`;
  const mergedRef = useMergedRef(inputRef, ref);
  const [focused, setFocused] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playTap = useSound("switch", FIELD_TAP_SOUND);
  // The field is focused while anything in it is: the input, or its own controls (a phone number's
  // country, open to a pick), so the label stays up through it.
  useFocusWithin(boxRef, setFocused);
  const slotRef = useRef<HTMLSpanElement>(null);
  useInputLabelShift(boxRef, slotRef, LABEL_SHIFT_VAR, labelStyle === "float");
  // Dots and letters are not quite as wide: a password shown or hidden scrolls a little.
  useEdgeFade(inputRef, shown, control.type);

  const invalid = state === "invalid" || (error !== false && error !== "");
  const errorText = typeof error === "string" && error !== "" ? error : undefined;
  const message = errorText ?? hint;
  // The kind's own line takes the hint's place; an error takes its place in turn.
  const noted = errorText === undefined && note !== undefined;
  const counted = counter !== undefined;
  const leadingFold = useInputLeadingFold(leading, draws(leading));
  // Emptied, the room starts to shut at once and takes as long as the last words take to fade
  // (lib/rolling-note's 320ms, the CSS's --input-footer), so the two end together, with no jump.
  const footerOpen = counted || (noted ? noteShown : (message ?? "") !== "");
  const describedBy = [
    describedByProp,
    ...kindDescribedBy,
    (noted ? noteShown : message) ? messageId : undefined,
    counted ? counterId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  const rootStyle: CSSVariables = {
    ...placeFieldVars(PREFIX, tone),
    ...style,
    ...(radius === undefined ? {} : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
  };

  const star = required ? (
    <span className={`${PREFIX}__required`} aria-hidden="true">
      *
    </span>
  ) : null;
  const labelNode = (
    <label className={`${PREFIX}__label`} htmlFor={inputId}>
      {label}
      {star}
    </label>
  );

  return (
    <div
      {...rootData}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-type={kind}
      data-tone={tone}
      data-size={size}
      data-label-style={labelStyle}
      // Kept while a removed icon folds away, so the label and outline follow it there.
      data-leading={leadingFold.drawn ? "" : undefined}
      // While the icon folds open or shut, the label follows its room frame by frame.
      data-leading-folding={leadingFold.folding ? "" : undefined}
      data-filled={shown === "" ? undefined : ""}
      data-focused={focused ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      data-edge={edge === undefined ? undefined : ""}
      data-disabled={disabled ? "" : undefined}
      data-readonly={readOnly ? "" : undefined}
    >
      {labelStyle === "above" ? labelNode : null}
      <div
        ref={boxRef}
        className={`${PREFIX}__box`}
        onPointerDown={(event) => {
          // The tap that takes the field: one sound in, none for each caret move after.
          if (sound && !focused && !disabled && tapIntoField(event)) {
            playPressSound(playTap, event);
          }
          // Where the browser honours it, the input keeps focus through the press: no blur between.
          if (pressOnBox(event)) event.preventDefault();
        }}
        onPointerUp={(event) => {
          // Focused on release, after any blur the press caused, so the caret always lands.
          if (pressOnBox(event)) inputRef.current?.focus();
        }}
      >
        {leadingFold.drawn ? (
          <InputLeading
            icon={leadingFold.icon}
            leaving={leadingFold.leaving}
            arriving={leadingFold.arriving}
          />
        ) : null}
        <InputOutline>
          {label}
          {star}
        </InputOutline>
        {edge}
        <span ref={slotRef} className={`${PREFIX}__slot`}>
          {labelStyle === "float" ? labelNode : null}
          {before}
          <input
            {...defaults}
            {...native}
            ref={mergedRef}
            id={inputId}
            className={`${PREFIX}__control`}
            type={control.type}
            value={shown}
            maxLength={maxLength}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy || undefined}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              control.onChange?.(event);
              onChange?.(event);
            }}
            onFocus={(event: FocusEvent<HTMLInputElement>) => {
              control.onFocus?.(event);
              onFocus?.(event);
            }}
            onBlur={(event: FocusEvent<HTMLInputElement>) => {
              control.onBlur?.(event);
              onBlur?.(event);
            }}
            onKeyDown={(event) => {
              control.onKeyDown?.(event);
              onKeyDown?.(event);
            }}
            onKeyUp={(event) => {
              control.onKeyUp?.(event);
              onKeyUp?.(event);
            }}
            onPaste={(event) => {
              control.onPaste?.(event);
              onPaste?.(event);
            }}
          />
          {over}
        </span>
        {end}
        {draws(trailing) ? (
          <span className={`${PREFIX}__trailing`}>{trailing}</span>
        ) : null}
      </div>
      {below}
      {/* The line under the field eases its own room open and shut, so nothing below it jumps. */}
      <div className={`${PREFIX}__footer-room`} data-open={footerOpen ? "" : undefined}>
        <div className={`${PREFIX}__footer`}>
          {/* Always in the page, so a message that appears in it is read out. Changed, the old
              words fade away as the new ones come in (lib/rolling-note). */}
          <p id={messageId} className={`${PREFIX}__message`} aria-live="polite">
            {noted ? note : <RollingNote prefix={PREFIX} text={message ?? ""} />}
          </p>
          <InputCounter
            id={counterId}
            max={counter}
            length={length}
            input={inputRef}
            text={text}
          />
        </div>
      </div>
    </div>
  );
}

// ── Internals ─────────────────────────────

/** A press on the field's padding or its icon, which types into it as a tap anywhere on a native field does. */
function pressOnBox(event: PointerEvent<HTMLDivElement>): boolean {
  if (!event.isPrimary || event.button !== 0) return false;
  return !(event.target instanceof Element && event.target.closest(OWN_PRESS_TARGETS));
}

/** A press into the field itself, its text or padding, not on one of its controls. */
function tapIntoField(event: PointerEvent<HTMLDivElement>): boolean {
  if (!event.isPrimary) return false;
  return !(event.target instanceof Element && event.target.closest(CONTROL_TARGETS));
}

/** Whether a node draws anything: `false`, `null` and `""` (a `cond && icon` left off) do not. */
function draws(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== "" && typeof node !== "boolean";
}
