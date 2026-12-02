import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthSteps } from "./auth-steps";
import {
  type AuthBackend,
  type AuthRoadOptions,
  refusalOf,
  useAuthRoad,
} from "./use-auth-road";

/** The steps a road has when nothing is switched. */
const AUTH_STEPS: AuthSteps = {
  password: true,
  confirm: true,
  twoFactor: false,
  reset: true,
};
/** Longer than a right code stays in view before the road moves on. */
const PAST_THE_HOLD_MS = 1200;

function backend(): { [Request in keyof AuthBackend]: ReturnType<typeof vi.fn> } {
  return {
    onSignIn: vi.fn(() => Promise.resolve(undefined)),
    onSignUp: vi.fn(() => Promise.resolve(undefined)),
    onSendCode: vi.fn(() => Promise.resolve(undefined)),
    onVerify: vi.fn(() => Promise.resolve(undefined)),
    onResetPassword: vi.fn(() => Promise.resolve(undefined)),
  };
}

function setup(options: Partial<AuthRoadOptions> = {}, steps: Partial<AuthSteps> = {}) {
  const requests = backend();
  const onDone = vi.fn();
  const onScreenChange = vi.fn();
  const { result } = renderHook(() =>
    useAuthRoad({
      mode: "sign-in",
      steps: { ...AUTH_STEPS, ...steps },
      kind: "email",
      failed: "Failed",
      ...requests,
      onDone,
      onScreenChange,
      ...options,
    }),
  );
  /** Runs a step, its request's answer, and the wait before the road moves on. */
  const step = async (run: () => void) => {
    await act(async () => {
      run();
      await vi.advanceTimersByTimeAsync(PAST_THE_HOLD_MS);
    });
  };
  return { result, requests, onDone, onScreenChange, step };
}

describe("useAuthRoad", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("signs in with a password and ends the road once", async () => {
    const { result, requests, onDone, onScreenChange, step } = setup();
    act(() => {
      result.current.setIdentifier(" ada@example.com ");
    });

    await step(result.current.next);
    expect(result.current.screen).toBe("password");
    expect(requests.onSendCode).not.toHaveBeenCalled();

    act(() => {
      result.current.setPassword("lovelace");
    });
    await step(result.current.next);

    expect(requests.onSignIn).toHaveBeenCalledWith({
      identifier: "ada@example.com",
      kind: "email",
      password: "lovelace",
    });
    expect(result.current.finished).toBe(true);
    expect(result.current.screen).toBe("password");
    expect(onDone).toHaveBeenCalledExactlyOnceWith({
      identifier: "ada@example.com",
      kind: "email",
      mode: "sign-in",
    });
    expect(onScreenChange.mock.calls).toEqual([["password"]]);

    await step(result.current.next);
    expect(requests.onSignIn).toHaveBeenCalledOnce();
  });

  it("stays on the screen with the backend's words when it refuses", async () => {
    const { result, step } = setup({
      onSignIn: () => Promise.resolve({ error: "Wrong password" }),
    });
    await step(result.current.next);
    await step(result.current.next);

    expect(result.current.screen).toBe("password");
    expect(result.current.error).toBe("Wrong password");
    expect(result.current.busy).toBe(false);

    act(() => {
      result.current.setPassword("again");
    });
    expect(result.current.error).toBe(false);
  });

  it("says `failed` when a request throws", async () => {
    const { result, step } = setup({
      onSignIn: () => Promise.reject<undefined>(new Error("offline")),
    });
    await step(result.current.next);
    await step(result.current.next);

    expect(result.current.error).toBe("Failed");
    expect(result.current.screen).toBe("password");
  });

  it("asks for a second code when the sign-in says so", async () => {
    const { result, requests, onDone, step } = setup({
      onSignIn: () => Promise.resolve<{ secondCode: true }>({ secondCode: true }),
    });
    await step(result.current.next);
    await step(result.current.next);
    expect(result.current.screen).toBe("two-factor");
    expect(result.current.last).toBe(true);

    await step(() => {
      result.current.check("482913");
    });

    expect(requests.onVerify).toHaveBeenCalledWith(
      expect.objectContaining({ code: "482913", purpose: "two-factor" }),
    );
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("holds a right code in view before it moves on", async () => {
    const { result } = setup({ mode: "sign-up" }, { password: false });
    await act(async () => {
      result.current.next();
      await vi.advanceTimersByTimeAsync(PAST_THE_HOLD_MS);
    });
    expect(result.current.screen).toBe("code");

    await act(async () => {
      result.current.check("482913");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.passed).toBe(true);
    expect(result.current.finished).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAST_THE_HOLD_MS);
    });
    expect(result.current.finished).toBe(true);
  });

  it("without a password, sends a code for the mode and signs in by it", async () => {
    const { result, requests, onDone, step } = setup({}, { password: false });
    await step(result.current.next);

    expect(requests.onSendCode).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: "sign-in" }),
    );
    expect(result.current.screen).toBe("code");

    await step(result.current.resend);
    expect(requests.onSendCode).toHaveBeenCalledTimes(2);

    await step(() => {
      result.current.check("482913");
    });
    expect(requests.onSignIn).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("resets a password with the code that proved the person", async () => {
    const { result, requests, step } = setup();
    await step(result.current.next);
    await step(result.current.forgot);
    expect(result.current.screen).toBe("reset");

    await step(result.current.next);
    expect(requests.onSendCode).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: "reset" }),
    );
    await step(() => {
      result.current.check("482913");
    });
    expect(result.current.screen).toBe("reset-password");

    act(() => {
      result.current.setPassword("analytical-engine");
    });
    await step(result.current.next);

    expect(requests.onResetPassword).toHaveBeenCalledWith(
      expect.objectContaining({ code: "482913", password: "analytical-engine" }),
    );
    expect(result.current.finished).toBe(true);
  });

  it("goes back a screen, and never while a request is out", async () => {
    let answer: (value: undefined) => void = () => undefined;
    const { result, step } = setup({
      onSignIn: () =>
        new Promise<undefined>((resolve) => {
          answer = resolve;
        }),
    });
    await step(result.current.next);
    expect(result.current.previous).toBe("start");

    act(() => {
      result.current.next();
    });
    expect(result.current.busy).toBe(true);
    act(() => {
      result.current.back();
      result.current.forgot();
    });
    expect(result.current.screen).toBe("password");

    await step(() => {
      answer(undefined);
    });
    expect(result.current.finished).toBe(true);
  });

  it("forgets the password on the way back to the start", async () => {
    const { result, step } = setup();
    await step(result.current.next);
    act(() => {
      result.current.setPassword("lovelace");
    });

    act(() => {
      result.current.back();
    });

    expect(result.current.screen).toBe("start");
    expect(result.current.password).toBe("");
  });
});

describe("refusalOf", () => {
  it("reads the words of a refusal, and nothing from any other answer", () => {
    expect(refusalOf({ error: "Wrong password" })).toBe("Wrong password");
    expect(refusalOf(undefined)).toBeNull();
    expect(refusalOf({ secondCode: true })).toBeNull();
    expect(refusalOf({ error: 404 })).toBeNull();
  });
});
