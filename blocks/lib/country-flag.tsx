/**
 * CountryFlag: a country's square flag, from the flag set in lib/country-flags. It looks the same
 * on every system, which flag emoji do not (Windows draws them as letters). A flag loads the first
 * time any block shows it and is kept for the page; until then its place is held, so nothing moves.
 * Docs: https://airflib.com/docs/lib#country-flag
 */
"use client";

import { type ReactNode, useEffect, useState } from "react";

import { COUNTRY_FLAG_CODES, FLAG_MODULES } from "./country-flags";

/** Flags already loaded, by code: shown at once the next time, with no wait. */
const loaded = new Map<string, string>();

/** Whether the set has a flag for this ISO 3166-1 alpha-2 code. */
export function hasCountryFlag(code: string | undefined): code is string {
  return code !== undefined && COUNTRY_FLAG_CODES.has(code.toUpperCase());
}

/** The flag's image, once loaded; `undefined` while it loads or when the set has none. */
export function useCountryFlag(code: string | undefined): string | undefined {
  const key = code?.toUpperCase();
  // Bumped when a flag arrives, so the render reads it from `loaded`.
  const [, setArrived] = useState(0);
  useEffect(() => {
    const load = key === undefined ? undefined : FLAG_MODULES.get(key.charAt(0));
    if (key === undefined || load === undefined || loaded.has(key)) return;
    let current = true;
    void load().then((module) => {
      for (const [code, flag] of Object.entries(module.FLAGS)) loaded.set(code, flag);
      if (current) setArrived((count) => count + 1);
    });
    return () => {
      current = false;
    };
  }, [key]);
  return key === undefined ? undefined : loaded.get(key);
}

export function CountryFlag({
  code,
  className,
  fallback = null,
}: {
  /** ISO 3166-1 alpha-2, either case: `"PT"`. */
  code: string | undefined;
  /** On the image, and on the empty box that holds its place while it loads. */
  className: string;
  /** Shown instead when there is no code or the set has no flag for it. */
  fallback?: ReactNode;
}) {
  const src = useCountryFlag(code);
  if (!hasCountryFlag(code)) return fallback;
  if (src === undefined) return <span className={className} data-loading="" />;
  return (
    <img className={className} src={src} alt="" draggable={false} decoding="async" />
  );
}
