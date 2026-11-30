/**
 * usePlaceQuery: a place search as you type. Waits for a short pause in typing, asks `search`
 * (sync or async), and reports where it is: `idle` below the minimum length, `loading` while an
 * answer is on its way, `done` with the results, `failed` when the search threw or rejected, and
 * `offline` when the device has no network, or the search rejected with an `OfflineError` (it
 * searches again by itself once the browser says the network is back).
 * `retry` asks again. A slower answer to an older query never overwrites a newer one.
 * Docs: https://airflib.com/docs/lib#use-place-query
 */
"use client";

import { useCallback, useEffect, useState } from "react";

import type { Place, SearchPlaces } from "./place";
import { useStableCallback } from "./use-stable-callback";

export type { Place, SearchPlaces } from "./place";

export type PlaceQueryStatus = "idle" | "loading" | "done" | "failed" | "offline";

/** What came back for one query, on one attempt. */
interface Answer {
  query: string;
  attempt: number;
  status: "done" | "failed" | "offline";
  results: readonly Place[];
}

export interface UsePlaceQueryOptions {
  query: string;
  search: SearchPlaces;
  /** Shorter queries are not searched. */
  minLength: number;
  /** Quiet time after the last keystroke before searching, in ms. */
  debounceMs: number;
}

export function usePlaceQuery({
  query,
  search,
  minLength,
  debounceMs,
}: UsePlaceQueryOptions): {
  status: PlaceQueryStatus;
  results: readonly Place[];
  retry: () => void;
} {
  const trimmed = query.trim();
  // The latest search, always: one passed inline searches again only when the query changes.
  const searchNow = useStableCallback(search);
  const [answer, setAnswer] = useState<Answer | null>(null);
  // Each retry is a new attempt: an answer to an earlier one counts as out of date.
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (trimmed.length < minLength) return;
    let current = true;
    const settle = (status: Answer["status"], results: readonly Place[] = []) => {
      if (current) setAnswer({ query: trimmed, attempt, status, results });
    };
    const timer = window.setTimeout(() => {
      // No network: say so instead of waiting on a request that cannot come back.
      if (!navigator.onLine) {
        settle("offline");
        return;
      }
      try {
        void Promise.resolve(searchNow(trimmed)).then(
          (results) => {
            settle("done", results);
          },
          (reason: unknown) => {
            settle(isOfflineError(reason) || !navigator.onLine ? "offline" : "failed");
          },
        );
      } catch {
        settle("failed");
      }
    }, debounceMs);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [trimmed, searchNow, minLength, debounceMs, attempt]);

  const status: PlaceQueryStatus =
    trimmed.length < minLength
      ? "idle"
      : answer?.query !== trimmed || answer.attempt !== attempt
        ? "loading"
        : answer.status;

  // Offline, it searches again as soon as the network is back.
  useEffect(() => {
    if (status !== "offline") return;
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("online", retry);
    };
  }, [status, retry]);

  return { status, results: status === "done" ? (answer?.results ?? []) : [], retry };
}

/** The part of `text` that matches `query`, as before / match / after, for highlighting. */
export function matchParts(
  text: string,
  query: string,
): { before: string; match: string; after: string } {
  const at =
    query.trim() === "" ? -1 : text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (at < 0) return { before: text, match: "", after: "" };
  const end = at + query.trim().length;
  return {
    before: text.slice(0, at),
    match: text.slice(at, end),
    after: text.slice(end),
  };
}

/** The search said it has no network (lib/place: an error named `OfflineError`). */
function isOfflineError(reason: unknown): boolean {
  return reason instanceof Error && reason.name === "OfflineError";
}
