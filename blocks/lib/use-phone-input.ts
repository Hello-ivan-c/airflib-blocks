/**
 * usePhoneInput: the state of a phone field. It holds the number in E.164 and its country, both
 * controlled or not, shapes every edit and paste (lib/phone-number), and puts the caret back after
 * the digit it followed once React has written the new text.
 * Docs: https://airflib.com/docs/lib#use-phone-input
 */
"use client";

import {
  type ChangeEvent,
  type ClipboardEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { type PhoneCountry, findCountry } from "./phone-countries";
import { type PhoneEdit, editPhone, pastePhone } from "./phone-edit";
import {
  digitsOf,
  fitNational,
  formatNational,
  isComplete,
  readValue,
  toE164,
} from "./phone-number";
import { useControllable } from "./use-controllable";

// ── Types ─────────────────────────────────

/** What a phone field tells about its number with every change. */
export interface PhoneValueDetails {
  /** The country it is read in, or `null` when its code is not in the list. */
  country: PhoneCountry | null;
  /** The national digits, ungrouped; with no country, every digit after `+`. */
  national: string;
  /** Long enough to be a whole number in its country. */
  complete: boolean;
}

export interface UsePhoneInputOptions {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string, details: PhoneValueDetails) => void) | undefined;
  /** ISO code; `null` for a number whose code is not in the list. */
  country?: string | null | undefined;
  defaultCountry: string | null;
  onCountryChange?: ((code: string | null) => void) | undefined;
  countries: readonly PhoneCountry[];
  /** The number's input: the caret is put back in it after each edit. */
  inputRef: RefObject<HTMLInputElement | null>;
}

/** What the field shows, as last typed: kept only while the value and country still match it. */
interface Draft {
  value: string;
  code: string | null;
  text: string;
}

// ── Hook ──────────────────────────────────

export function usePhoneInput({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  country: countryProp,
  defaultCountry,
  onCountryChange,
  countries,
  inputRef,
}: UsePhoneInputOptions) {
  const [value, setValue] = useControllable({ value: valueProp, defaultValue });
  const [code, setCode] = useControllable({
    value: countryProp,
    defaultValue: defaultCountry,
    onChange: onCountryChange,
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const caretRef = useRef<number | null>(null);

  const selected = findCountry(code, countries);
  // A value set from outside is read back on its own: its code picks the country it shows.
  const inSync = draft !== null && draft.value === value && draft.code === code;
  const read = inSync ? null : readValue(value, countries, selected);
  const country = read ? read.country : selected;
  const text = read ? formatNational(read.digits, read.country) : (draft?.text ?? "");

  useLayoutEffect(() => {
    const caret = caretRef.current;
    const input = inputRef.current;
    caretRef.current = null;
    if (caret === null || !input || input !== document.activeElement) return;
    input.setSelectionRange(caret, caret);
  });

  const commit = (edit: PhoneEdit) => {
    const next = toE164(edit);
    const nextCode = edit.country?.code ?? null;
    caretRef.current = edit.caret;
    setDraft({ value: next, code: nextCode, text: edit.text });
    if (nextCode !== code) setCode(nextCode);
    if (next === value) return;
    setValue(next);
    onValueChange?.(next, {
      country: edit.country,
      national: edit.digits,
      complete: isComplete(edit),
    });
  };

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const native = event.nativeEvent;
    const forward =
      native instanceof InputEvent && native.inputType === "deleteContentForward";
    const shorter = input.value.length < text.length;
    commit(
      editPhone({
        text: input.value,
        caret: input.selectionStart ?? input.value.length,
        previous: text,
        deleting: shorter ? (forward ? "forward" : "backward") : undefined,
        country,
        countries,
      }),
    );
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    // The browser still tells a read-only field of a paste; it must not change the number.
    if (input.readOnly || input.disabled) return;
    event.preventDefault();
    commit(
      pastePhone({
        pasted: event.clipboardData.getData("text"),
        selectionStart: input.selectionStart ?? text.length,
        selectionEnd: input.selectionEnd ?? text.length,
        text,
        previous: text,
        country,
        countries,
      }),
    );
  };

  /** Switches the country, keeping the national digits typed so far. */
  const pick = (next: PhoneCountry) => {
    const digits = fitNational(country ? digitsOf(text) : "", next);
    const shaped = formatNational(digits, next);
    commit({ country: next, digits, text: shaped, caret: shaped.length });
  };

  return { value, text, country, onChange, onPaste, pick };
}
