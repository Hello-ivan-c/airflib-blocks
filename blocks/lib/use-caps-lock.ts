/**
 * useCapsLock: whether Caps Lock is on while a field has focus, so the field can say so before a
 * password is typed wrong. Read from every key the field hears; it goes off as the field loses
 * focus, so the notice never lingers on a field you have left.
 * Docs: https://airflib.com/docs/lib#use-caps-lock
 */
"use client";

import { type KeyboardEvent, useState } from "react";

export interface CapsLock {
  /** Caps Lock is on, and the field has focus. */
  on: boolean;
  /** Spread onto the field. */
  handlers: {
    onKeyDown: (event: KeyboardEvent) => void;
    onKeyUp: (event: KeyboardEvent) => void;
    onBlur: () => void;
  };
}

export function useCapsLock(): CapsLock {
  const [on, setOn] = useState(false);
  const read = (event: KeyboardEvent) => {
    setOn(event.getModifierState("CapsLock"));
  };

  return {
    on,
    handlers: {
      onKeyDown: read,
      onKeyUp: read,
      onBlur: () => {
        setOn(false);
      },
    },
  };
}
