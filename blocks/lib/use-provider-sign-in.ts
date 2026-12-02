/**
 * useProviderSignIn: a provider's own sign-in (Apple, Google, single sign-on), started by a press
 * and answered by your function. One opens at a time: it is `opening` while its promise is out,
 * `opened` for good once it resolved, and a refusal (`{ error }`, or a throw) is said in `error`.
 * Docs: https://airflib.com/docs/lib#use-provider-sign-in
 */
"use client";

import { useState } from "react";

import { refusalOf } from "./use-auth-road";

// ── Types ─────────────────────────────────

export interface ProviderSignInOptions<Provider> {
  /** Starts the provider's sign-in. A promise keeps it `opening` until it settles. */
  onProvider: ((provider: Provider) => unknown) | undefined;
  /** The words for a provider that threw. */
  failed: string;
  /** Something else is under way (a request of the form): a press opens nothing. */
  blocked: boolean;
}

export interface ProviderSignIn<Provider> {
  /** The provider whose sign-in is opening: its button waits, the others ignore presses. */
  opening: Provider | null;
  /** The provider that has opened: the person is signed in, and your app moves on from here. */
  opened: Provider | null;
  /** Why the last provider did not open (its window was closed, it refused). */
  error: string | false;
  /**
   * A provider is opening or has opened: nothing else takes a press meanwhile, so no second
   * sign-in starts beside the first.
   */
  locked: boolean;
  open: (provider: Provider) => void;
}

// ── Hook ──────────────────────────────────

export function useProviderSignIn<Provider extends string>({
  onProvider,
  failed,
  blocked,
}: ProviderSignInOptions<Provider>): ProviderSignIn<Provider> {
  const [opening, setOpening] = useState<Provider | null>(null);
  const [opened, setOpened] = useState<Provider | null>(null);
  const [error, setError] = useState<string | false>(false);
  const locked = opening !== null || opened !== null;

  const open = (provider: Provider) => {
    if (locked || blocked) return;
    setError(false);
    const result = onProvider?.(provider);
    if (!(result instanceof Promise)) return;
    setOpening(provider);
    result.then(
      (answer: unknown) => {
        setOpening(null);
        const refusal = refusalOf(answer);
        if (refusal === null) setOpened(provider);
        else setError(refusal);
      },
      // A provider that throws is answered like a backend that does: with `failed`.
      () => {
        setOpening(null);
        setError(failed);
      },
    );
  };

  return { opening, opened, error, locked, open };
}
