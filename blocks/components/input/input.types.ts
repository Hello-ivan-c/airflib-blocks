/**
 * The public types of Input: the props every kind shares, the ones each kind adds, and every word
 * it shows or says.
 * Docs: https://airflib.com/components/input
 */
import type { ComponentPropsWithRef, ReactNode } from "react";

import type { BlockStyle } from "../../lib/css-variables";
import type { PasswordScore } from "../../lib/password-strength";
import type { PhoneCountry } from "../../lib/phone-countries";
import type { PhoneValueDetails } from "../../lib/use-phone-input";

export type { PhoneCountry, PhoneValueDetails };

/** The kinds of plain text it takes; each brings its phone keyboard. */
export type InputTextType = "text" | "email" | "url" | "search" | "number";
/** Every kind: plain text, a password, or a phone number with its country. */
export type InputType = InputTextType | "password" | "tel";
/** The label inside the field, rising as you type, or always above it. */
export type InputLabelStyle = "float" | "above";
export type InputSize = "md" | "lg";
/** Own paint only: it does not follow the page theme. */
export type InputTone = "light" | "dark";

/** Where the field stands: as typed, checked and wrong, or turned off. */
export type InputState = "default" | "invalid" | "disabled";
/** Signing in fills a saved password; signing up offers a new one and rates it. */
export type InputPasswordPurpose = "sign-in" | "sign-up";
/** 0 too short, 1 weak, 2 fair, 3 good, 4 strong. */
export type InputPasswordScore = PasswordScore;

/** Every word the field shows or says; pass any of them to translate or reword. */
export interface InputLabels {
  /** Name of the clear button. */
  clear: string;
  /** What a screen reader hears for the counter; `{count}` and `{max}` are filled in. */
  counter: string;
  /** The eye's name while the password is hidden. */
  show: string;
  /** The eye's name while the password is shown. */
  hide: string;
  /** Under the field while it has focus and Caps Lock is on. */
  capsLock: string;
  /** Read out before the strength word, not shown. */
  strength: string;
  tooShort: string;
  weak: string;
  fair: string;
  good: string;
  strong: string;
  /** The minimum length rule; `{min}` is filled in. */
  ruleLength: string;
  /** Asked when it holds a common word, a year, a run like "abc" or a repeat like "aaa". */
  rulePattern: string;
  /** Asked when it mixes fewer than three kinds of character. */
  ruleVariety: string;
  /** Asked when nothing else is missing but length. */
  ruleLonger: string;
  /** Name of the country select at the end of a phone number. */
  country: string;
  /** In the country select when the number's code is not in the list. */
  otherCountry: string;
  /** Read out with a phone number, never shown: the grouping its placeholder shows; `{format}` is filled in. */
  phoneFormat: string;
}

/**
 * What every kind takes. `ref` and the native input props (`name`, `autoComplete`, `inputMode`,
 * `placeholder`, `maxLength`, `required`, `disabled`, `readOnly`, `onBlur`…) go to the `<input>`
 * itself; `className` and `style` go to the root around it.
 */
export interface InputBaseProps extends Omit<
  ComponentPropsWithRef<"input">,
  | "type"
  | "size"
  | "value"
  | "defaultValue"
  | "className"
  | "style"
  | "children"
  | "minLength"
> {
  /** Class for the root, the frame around label, field and message. @default undefined */
  className?: string;
  /** Inline style for the root; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** The field's name, shown and read out. @default by kind: "Name", "Email", "Password", "Phone number"… */
  label?: string;
  /** `"float"`: the label sits inside the field and rises when it is focused or filled. `"above"`: it stays above. @default "float" */
  labelStyle?: InputLabelStyle;
  /** Controlled value. With it, the field shows only what you pass back from `onValueChange`. */
  value?: string;
  /** Starting value when uncontrolled. @default "" */
  defaultValue?: string;
  /** A line under the field that helps fill it in. @default undefined */
  hint?: string;
  /** Where the field stands. `"invalid"` marks it wrong (as `error` does), `"disabled"` turns it off (as `disabled` does). @default "default" */
  state?: InputState;
  /** Marks the field wrong. A string is shown under it in place of the hint, and read out. @default false */
  error?: string | boolean;
  /** An icon at the start of the field, on every kind. @default undefined */
  leading?: ReactNode;
  /** An action of your own at the end of the field: a button to send a code. @default undefined */
  trailing?: ReactNode;
  /** Greys the field out: it takes no input, and its buttons are off. @default false */
  disabled?: boolean;
  /** Light or dark paint. It does not follow the page theme. @default "light" */
  tone?: InputTone;
  /** Corner radius of the field, in pixels. Left out, the shared `--airflib-radius` applies wherever your page or a flow sets it, and 20 where nothing does. @default 20 */
  radius?: number;
  /** Height of the field: `"md"` 56px, `"lg"` 64px. @default "md" */
  size?: InputSize;
  /** Your own sounds (`lib/use-sound`, silent as shipped): the tap into the field, clear, eye, country picker. @default true */
  sound?: boolean;
  /** Words to say instead of the English defaults, any subset. @default English */
  labels?: Partial<InputLabels>;
}

/** Plain text: a name, an email, an address, a search, a number. Its `minLength` is the native one. */
export interface InputTextProps
  extends InputBaseProps, Pick<ComponentPropsWithRef<"input">, "minLength"> {
  /** The kind of text, which picks the phone keyboard. @default "text" */
  type?: InputTextType;
  /** Fired with the new text on every change, typed or cleared. */
  onValueChange?: (value: string) => void;
  /** A button that empties the field, shown while it holds text. @default false */
  clearable?: boolean;
  /** Counts the characters under the field against `maxLength`; needs `maxLength`. @default false */
  counter?: boolean;
}

/** A password, shown or hidden by the eye, rated as you type on sign-up. */
export interface InputPasswordProps extends InputBaseProps {
  /** A password: the eye, and the strength meter on sign-up. */
  type: "password";
  /** Fired with the password on every change. */
  onValueChange?: (value: string) => void;
  /** `"sign-in"` asks for the saved password; `"sign-up"` asks for a new one and shows the meter. @default "sign-in" */
  purpose?: InputPasswordPurpose;
  /**
   * Characters a new password needs at least: the meter rates against it on sign-up. Passed, it is
   * also the input's native `minLength`, so a form will not submit a shorter one; left out, the
   * meter only rates. @default 8
   */
  minLength?: number;
  /** On sign-up: fired with the score at first, then whenever it changes. */
  onStrengthChange?: (score: InputPasswordScore) => void;
  /** On sign-up, the line under the field gives the strength: its word and the first rule still unmet ("Fair", then "Add a few more characters"), as the password's hint; `false` leaves the bar in the outline to tell it. @default true */
  strengthHint?: boolean;
}

/**
 * A phone number with its country, shaped as that country writes it; the value is E.164. It takes
 * no `placeholder`: the country's grouping, shown after its code, is the field's placeholder.
 */
export interface InputPhoneProps extends Omit<InputBaseProps, "placeholder"> {
  /** A phone number: the country button, and the value in E.164. */
  type: "tel";
  /** The number in E.164 (`"+351912345678"`), or `""` when empty. Set it to control the field. */
  value?: string;
  /** The number to start with: E.164, or any written form with its +code. @default "" */
  defaultValue?: string;
  /** Fired with every change: the E.164 number (`""` when empty), its country, digits and whether it is whole. */
  onValueChange?: (value: string, details: PhoneValueDetails) => void;
  /** ISO code of the chosen country (`"PT"`), or `null` for a code not in the list. Set it to control the country. @default undefined */
  country?: string | null;
  /** ISO code of the country to start with. @default the first of `countries` ("US") */
  defaultCountry?: string | null;
  /** Fired when the country changes: picked, or switched by a typed or pasted +code. */
  onCountryChange?: (code: string | null) => void;
  /**
   * The countries the picker offers, in this order: ISO codes from the built-in list, or
   * countries of your own (`{ code, name, dial, mask }`). @default every country in PHONE_COUNTRIES
   */
  countries?: readonly (string | PhoneCountry)[];
}

/** A labelled input of any kind; `type` picks the kind and the props it adds. */
export type InputProps = InputTextProps | InputPasswordProps | InputPhoneProps;
