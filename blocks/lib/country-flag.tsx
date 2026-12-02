/**
 * CountryFlag: a country's square flag, from the flag set in lib/country-flags. It looks the same
 * on every system, which flag emoji do not (Windows draws them as letters). A flag loads the first
 * time any block shows it and is kept for the page; until then its place is held, so nothing moves.
 * Docs: https://airflib.com/docs/lib#country-flag
 */
"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";

import { COUNTRY_FLAG_CODES, FLAG_MODULES } from "./country-flags";

/** Flags already loaded, by code: shown at once the next time, with no wait. */
const loaded = new Map<string, string>();
/** The first letters whose chunk is on its way, so two flags of one letter load it once. */
const loading = new Set<string>();
/** Told whenever flags arrive. */
const listeners = new Set<() => void>();

/** Whether the set has a flag for this ISO 3166-1 alpha-2 code. */
export function hasCountryFlag(code: string | undefined): code is string {
  return code !== undefined && COUNTRY_FLAG_CODES.has(code.toUpperCase());
}

/**
 * The flag's image, once loaded; `undefined` while it loads, when the set has none, or when its
 * chunk failed to load (the place stays held). The server and the first render of a hydrating page
 * see no flag, so the two always agree; a flag already loaded shows at once everywhere else.
 */
function useCountryFlag(code: string | undefined): string | undefined {
  const key = code?.toUpperCase();
  const flag = useSyncExternalStore(
    subscribe,
    () => (key === undefined ? undefined : loaded.get(key)),
    () => undefined,
  );
  useEffect(() => {
    if (key !== undefined) load(key);
  }, [key]);
  return flag;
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

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Loads the chunk of flags this code's first letter is in, unless it is loaded or on its way. */
function load(key: string) {
  const letter = key.charAt(0);
  const chunk = FLAG_MODULES.get(letter);
  if (chunk === undefined || loaded.has(key) || loading.has(letter)) return;
  loading.add(letter);
  void chunk()
    .then((module) => {
      for (const [code, flag] of Object.entries(module.FLAGS)) loaded.set(code, flag);
      for (const listener of listeners) listener();
    })
    .catch(() => {
      // Offline or a deploy that moved the chunk: the place stays held, and the next flag of this
      // letter to show tries again.
    })
    .finally(() => {
      loading.delete(letter);
    });
}
