/**
 * placeClose: the round cross beside place fields (lib/place-fields), a drop of the same liquid
 * (lib/use-cling): the field parts into the two, and under a finger the cross flattens and runs
 * back into it, with a soft cancel as it is pressed, the same as the back chevron's. Each
 * block styles `__close` (`data-shown`) and `__neck`, the fill under both that the join is cut
 * from, with its own prefix.
 * Docs: https://airflib.com/docs/lib#place-close
 */
"use client";

import { type RefObject, useRef } from "react";

import { CloseIcon } from "./place-icons";
import type { DismissSounds } from "./place-sounds";
import { useCling } from "./use-cling";
import { useHoldSound } from "./use-hold-sound";

const SILENT = () => undefined;

export function PlaceClose({
  prefix,
  label,
  shown,
  fieldRef,
  sound,
  onClick,
}: {
  prefix: string;
  label: string;
  shown: boolean;
  /** The card it clings to. */
  fieldRef: RefObject<HTMLElement | null>;
  /** Its sound as it is pressed; `null` with sound off. */
  sound: DismissSounds["close"];
  onClick: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const neck = useRef<HTMLSpanElement>(null);
  const cling = useCling({ field: fieldRef, button, neck }, shown);
  useHoldSound(button, sound !== null, { press: sound ?? SILENT, release: SILENT });
  return (
    <>
      <span ref={neck} className={`${prefix}__neck`} aria-hidden="true" />
      <button
        ref={button}
        type="button"
        className={`${prefix}__close`}
        aria-label={label}
        data-shown={shown ? "" : undefined}
        inert={!shown}
        onPointerDown={(event) => {
          if (event.button === 0) cling.press();
        }}
        onPointerUp={cling.release}
        onPointerCancel={cling.release}
        onPointerLeave={cling.release}
        onClick={(event) => {
          // By key there is no pointer to hold: the press and the letting go are one.
          if (event.detail === 0) {
            sound?.();
            cling.tap();
          }
          onClick();
        }}
      >
        <span className={`${prefix}__close-mark`}>
          <CloseIcon prefix={prefix} />
        </span>
      </button>
    </>
  );
}
