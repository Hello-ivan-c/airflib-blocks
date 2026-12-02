import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SAMPLE_AUTH } from "./sample-auth";

const ACCOUNT = { identifier: "ada@example.com", kind: "email" } as const;
/** Longer than the sample pretends to wait for a server. */
const PAST_THE_WAIT_MS = 1000;

describe("sampleAuth", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("answers after a wait, not at once", async () => {
    const settled = vi.fn();
    void SAMPLE_AUTH.onSignIn({ ...ACCOUNT, password: "anything" }).then(settled);

    await vi.advanceTimersByTimeAsync(0);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(PAST_THE_WAIT_MS);
    expect(settled).toHaveBeenCalledWith(undefined);
  });

  it("accepts any code but zeros", async () => {
    const right = SAMPLE_AUTH.onVerify({
      ...ACCOUNT,
      code: "482913",
      purpose: "sign-in",
    });
    const wrong = SAMPLE_AUTH.onVerify({
      ...ACCOUNT,
      code: "000000",
      purpose: "sign-in",
    });
    await vi.advanceTimersByTimeAsync(PAST_THE_WAIT_MS);

    await expect(right).resolves.toBeUndefined();
    await expect(wrong).resolves.toEqual({ error: "That code is not right" });
  });
});
