/**
 * useControllable: one piece of state that works both controlled
 * (`value` + `onChange`) and uncontrolled (`defaultValue`).
 * Docs: https://airflib.com/docs/lib#use-controllable
 */
"use client";

import { useCallback, useState } from "react";

export interface UseControllableOptions<Value> {
  /** Controlled value. When defined, the parent owns the state. */
  value?: Value | undefined;
  /** Starting value when uncontrolled. */
  defaultValue: Value;
  /** Called with every requested change, controlled or not. */
  onChange?: ((next: Value) => void) | undefined;
}

export function useControllable<Value>({
  value,
  defaultValue,
  onChange,
}: UseControllableOptions<Value>): [Value, (next: Value) => void] {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const isControlled = value !== undefined;

  const setValue = useCallback(
    (next: Value) => {
      if (!isControlled) setInternalValue(next);
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  return [isControlled ? value : internalValue, setValue];
}
