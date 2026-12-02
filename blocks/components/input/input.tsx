/**
 * Input: one labelled field for any kind of text a form asks for: plain text, an email, a
 * password with its eye and strength meter, a phone number with its country.
 * Tap it and type: the label rises out of the way, the line under it helps or says what is wrong.
 * It is long because the kinds are read together: each one (text, password, phone) only fills the
 * slots of the one shell below them, `Field`, so a kind and the shell are followed in one place.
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
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { PASSWORD_MIN_LENGTH_DEFAULT, ratePassword } from "../../lib/password-strength";
import { pickCountries, type PhoneCountry } from "../../lib/phone-countries";
import { formatNational } from "../../lib/phone-number";
import { placeFieldVars } from "../../lib/place-field";
import { RollingNote } from "../../lib/rolling-note";
import { setInputValue } from "../../lib/set-input-value";
import { useCapsLock } from "../../lib/use-caps-lock";
import { useControllable } from "../../lib/use-controllable";
import { useLaggedValue } from "../../lib/use-lagged-value";
import { useMergedRef } from "../../lib/use-merged-ref";
import { usePasswordReveal } from "../../lib/use-password-reveal";
import { usePhoneInput } from "../../lib/use-phone-input";
import { useReducedMotion } from "../../lib/use-reduced-motion";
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

// ── Constants ─────────────────────────────

const PREFIX = "input";
/** How long the cross wipes the text away before the field empties (input.css's `--input-erase`). */
const ERASE_MS = 380;
/** How long an icon taken away stays to fold out (input.css's 320ms `--input-footer`, and a frame or two). */
const LEADING_FOLD_MS = 360;
/** A press on these inside the field is theirs; anywhere else on the field types into it. */
const OWN_PRESS_TARGETS = "input, button, a, select, textarea, [tabindex]";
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
  const { erasing, erase } = useErase(inputRef);
  const clearShown = canClear && value !== "" && !erasing;

  return (
    <Field
      base={base}
      kind={type}
      text={text}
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
  // The field is focused while anything in it is: the input, or its own controls (a phone number's
  // country, open to a pick), so the label stays up through it.
  useFocusWithin(boxRef, setFocused);
  const slotRef = useRef<HTMLSpanElement>(null);
  useLabelShift(boxRef, slotRef, labelStyle === "float");
  // Dots and letters are not quite as wide: a password shown or hidden scrolls a little.
  useEdgeFade(inputRef, shown, control.type);

  const invalid = state === "invalid" || (error !== false && error !== "");
  const errorText = typeof error === "string" && error !== "" ? error : undefined;
  const message = errorText ?? hint;
  // The kind's own line takes the hint's place; an error takes its place in turn.
  const noted = errorText === undefined && note !== undefined;
  const counted = counter !== undefined;
  const leadingFold = useLeadingFold(leading);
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

/**
 * Text longer than the field fades out at the side it runs on past, never cut or ended in "…": the
 * input carries `data-more-start` / `data-more-end` while there is more text that way, and the CSS
 * fades that edge by a mask, so it works on any background. Measured on whatever scrolls the text,
 * and again whenever the text or its drawing (dots or letters) changes.
 */
function useEdgeFade(
  inputRef: RefObject<HTMLInputElement | null>,
  value: string,
  type: string | undefined,
) {
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return undefined;
    const measure = () => {
      measureEdges(input);
    };
    // The caret moving scrolls the text without changing it: arrows, a press, a selection.
    const events = ["scroll", "input", "keyup", "pointerup", "focus", "blur"] as const;
    for (const name of events) input.addEventListener(name, measure);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(input);
    return () => {
      for (const name of events) input.removeEventListener(name, measure);
      observer?.disconnect();
    };
  }, [inputRef]);

  // A value set from outside, or the other drawing, scrolls nothing and fires none of those.
  useLayoutEffect(() => {
    if (inputRef.current) measureEdges(inputRef.current);
  }, [inputRef, value, type]);
}

/** Marks the input's ends that have more text past them. */
function measureEdges(input: HTMLInputElement) {
  const hidden = input.scrollWidth - input.clientWidth;
  // `scrollLeft` is negative right to left; its size is how far from the start it is.
  const scrolled = Math.abs(input.scrollLeft);
  input.toggleAttribute("data-more-start", hidden > 1 && scrolled > 1);
  input.toggleAttribute("data-more-end", hidden > 1 && scrolled < hidden - 1);
}

/**
 * The cross first wipes the text away, end first, softening as it goes (CSS, `data-erasing`), then
 * empties the field. With reduced motion it empties at once; a second press mid-wipe waits for the
 * first.
 */
function useErase(inputRef: RefObject<HTMLInputElement | null>) {
  const reducedMotion = useReducedMotion();
  const [erasing, setErasing] = useState(false);

  // The wipe runs as long as the CSS's, then the field empties; unmounted before, nothing is left
  // waiting.
  useEffect(() => {
    const input = inputRef.current;
    if (!erasing || !input) return undefined;
    const timer = window.setTimeout(() => {
      input.removeAttribute("data-erasing");
      setErasing(false);
      emptyField(input);
    }, ERASE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [erasing, inputRef]);

  const erase = () => {
    const input = inputRef.current;
    if (!input || erasing) return;
    if (reducedMotion) {
      emptyField(input);
      return;
    }
    input.setAttribute("data-erasing", "");
    setErasing(true);
  };

  return { erasing, erase };
}

/** Empties the field as typing would, so `onChange` and form libraries hear it, and keeps typing there. */
function emptyField(input: HTMLInputElement) {
  setInputValue(input, "");
  input.focus();
}

/**
 * What the leading icon's room shows as `leading` comes and goes: an icon taken away lingers to
 * fold out (the CSS's --input-footer), a new one folds in. Told by whether there is an icon, not
 * by the element, which is new on every render.
 */
function useLeadingFold(leading: ReactNode) {
  const present = draws(leading);
  const [wasPresent, folding] = useLaggedValue(present, LEADING_FOLD_MS);
  // The icon as it came in, kept to show while it folds out: taken when it comes (React's "store
  // what changed" pattern), not on every render, as the element is new each time.
  const [kept, setKept] = useState(leading);
  const [seen, setSeen] = useState(present);
  // Only an icon switched on folds in: one there from the first frame is simply there, or its
  // label would slide aside and back.
  const [arriving, setArriving] = useState(false);
  if (seen !== present) {
    setSeen(present);
    if (present) {
      setKept(leading);
      setArriving(true);
    }
  }
  return {
    /** Kept while a removed icon folds away, so the label and outline follow it there. */
    drawn: present || wasPresent,
    icon: present ? leading : kept,
    folding,
    leaving: !present,
    arriving,
  };
}

/**
 * How far the input's slot starts past the box's padding (past a `leading` icon), as
 * `--input-label-shift` on the box: the gap in the outline opens there, over the rising label.
 */
function useLabelShift(
  boxRef: RefObject<HTMLDivElement | null>,
  slotRef: RefObject<HTMLSpanElement | null>,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    const box = boxRef.current;
    const slot = slotRef.current;
    if (!enabled || !box || !slot) return undefined;
    const measure = () => {
      const padding = Number.parseFloat(getComputedStyle(box).paddingInlineStart) || 0;
      const rtl = getComputedStyle(box).direction === "rtl";
      const start = rtl
        ? box.clientWidth - slot.offsetLeft - slot.offsetWidth
        : slot.offsetLeft;
      box.style.setProperty(
        `--${PREFIX}-label-shift`,
        `${String(Math.max(0, start - padding))}px`,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    // The slot narrows as what stands before it widens (a longer dial code), so its size tells.
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    return () => {
      observer.disconnect();
    };
  }, [boxRef, slotRef, enabled]);
}

/** A press on the field's padding or its icon, which types into it as a tap anywhere on a native field does. */
function pressOnBox(event: PointerEvent<HTMLDivElement>): boolean {
  if (!event.isPrimary || event.button !== 0) return false;
  return !(event.target instanceof Element && event.target.closest(OWN_PRESS_TARGETS));
}

/** Whether a node draws anything: `false`, `null` and `""` (a `cond && icon` left off) do not. */
function draws(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== "" && typeof node !== "boolean";
}

/** Tells whether focus is anywhere inside `boxRef`, moving within it never counting as leaving. */
function useFocusWithin(
  boxRef: RefObject<HTMLDivElement | null>,
  onChange: (focused: boolean) => void,
) {
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    // Focused before it could listen (`autoFocus`), it is focused from the start.
    if (box.contains(document.activeElement)) onChange(true);
    const enter = () => {
      onChange(true);
    };
    const leave = (event: globalThis.FocusEvent) => {
      if (event.relatedTarget instanceof Node && box.contains(event.relatedTarget)) {
        return;
      }
      onChange(false);
    };
    box.addEventListener("focusin", enter);
    box.addEventListener("focusout", leave);
    return () => {
      box.removeEventListener("focusin", enter);
      box.removeEventListener("focusout", leave);
    };
  }, [boxRef, onChange]);
}
