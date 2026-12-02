import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useProviderSignIn } from "./use-provider-sign-in";

type Provider = "apple" | "google";

function setup(onProvider?: (provider: Provider) => unknown, blocked = false) {
  return renderHook(() =>
    useProviderSignIn<Provider>({ onProvider, failed: "Failed", blocked }),
  ).result;
}

/** Runs a press and lets its promise settle. */
async function press(run: () => void) {
  await act(async () => {
    run();
    await Promise.resolve();
  });
}

describe("useProviderSignIn", () => {
  it("opens nothing to wait for when your function returns no promise", () => {
    const onProvider = vi.fn();
    const result = setup(onProvider);

    act(() => {
      result.current.open("apple");
    });

    expect(onProvider).toHaveBeenCalledExactlyOnceWith("apple");
    expect(result.current.locked).toBe(false);
  });

  it("is opening while the promise is out, and opened for good once it resolves", async () => {
    let answer: (value?: unknown) => void = () => undefined;
    const onProvider = vi.fn(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const result = setup(onProvider);

    act(() => {
      result.current.open("google");
    });
    expect(result.current.opening).toBe("google");
    expect(result.current.locked).toBe(true);

    // A second press, on any provider, starts nothing beside the first.
    act(() => {
      result.current.open("apple");
    });
    expect(onProvider).toHaveBeenCalledOnce();

    await press(() => {
      answer();
    });
    expect(result.current.opening).toBeNull();
    expect(result.current.opened).toBe("google");
    expect(result.current.locked).toBe(true);
  });

  it("says a refusal's words, and takes the next press", async () => {
    const result = setup(() => Promise.resolve({ error: "Window closed" }));

    await press(() => {
      result.current.open("apple");
    });

    expect(result.current.error).toBe("Window closed");
    expect(result.current.locked).toBe(false);

    act(() => {
      result.current.open("apple");
    });
    expect(result.current.error).toBe(false);
  });

  it("says `failed` when the provider throws", async () => {
    const result = setup(() => Promise.reject(new Error("offline")));

    await press(() => {
      result.current.open("apple");
    });

    expect(result.current.error).toBe("Failed");
    expect(result.current.opening).toBeNull();
  });

  it("opens nothing while something else is under way", () => {
    const onProvider = vi.fn();
    const result = setup(onProvider, true);

    act(() => {
      result.current.open("apple");
    });

    expect(onProvider).not.toHaveBeenCalled();
  });
});
