import { describe, expect, it } from "vitest";

import {
  authCodePurpose,
  type AuthMode,
  type AuthScreen,
  type AuthSteps,
  nextAuthScreen,
  previousAuthScreen,
} from "./auth-steps";

/** The steps a road has when nothing is switched. */
const AUTH_STEPS: AuthSteps = {
  password: true,
  confirm: true,
  twoFactor: false,
  reset: true,
};

/** Walks the road from the start to its end. */
function road(mode: AuthMode, steps: AuthSteps, secondCode = false): AuthScreen[] {
  const screens: AuthScreen[] = ["start"];
  for (let last: AuthScreen = "start"; last !== "done";) {
    last = nextAuthScreen(last, mode, steps, secondCode);
    screens.push(last);
  }
  return screens;
}

describe("authSteps", () => {
  it("signs in with a password, and a second code only when asked", () => {
    expect(road("sign-in", AUTH_STEPS)).toEqual(["start", "password", "done"]);
    expect(road("sign-in", AUTH_STEPS, true)).toEqual([
      "start",
      "password",
      "two-factor",
      "done",
    ]);
    expect(road("sign-in", { ...AUTH_STEPS, twoFactor: true })).toEqual([
      "start",
      "password",
      "two-factor",
      "done",
    ]);
  });

  it("signs up through every step that is on", () => {
    expect(road("sign-up", AUTH_STEPS)).toEqual(["start", "password", "code", "done"]);
    expect(road("sign-up", { ...AUTH_STEPS, confirm: false })).toEqual([
      "start",
      "password",
      "done",
    ]);
  });

  it("with no password, a code is the proof either way", () => {
    const steps = { ...AUTH_STEPS, password: false };
    expect(road("sign-in", steps)).toEqual(["start", "code", "done"]);
    expect(road("sign-up", steps)).toEqual(["start", "code", "done"]);
  });

  it("walks the forgotten password's road, and back", () => {
    expect(nextAuthScreen("reset", "sign-in", AUTH_STEPS)).toBe("reset-code");
    expect(nextAuthScreen("reset-code", "sign-in", AUTH_STEPS)).toBe("reset-password");
    expect(nextAuthScreen("reset-password", "sign-in", AUTH_STEPS)).toBe("done");
    expect(previousAuthScreen("reset-password", AUTH_STEPS)).toBe("reset-code");
    expect(previousAuthScreen("reset", AUTH_STEPS)).toBe("password");
  });

  it("has no way back from the start or the end", () => {
    expect(previousAuthScreen("start", AUTH_STEPS)).toBeNull();
    expect(previousAuthScreen("done", AUTH_STEPS)).toBeNull();
    expect(previousAuthScreen("code", { ...AUTH_STEPS, password: false })).toBe("start");
  });

  it("names what each code is for", () => {
    expect(authCodePurpose("code", "sign-up")).toBe("sign-up");
    expect(authCodePurpose("code", "sign-in")).toBe("sign-in");
    expect(authCodePurpose("two-factor", "sign-in")).toBe("two-factor");
    expect(authCodePurpose("reset-code", "sign-in")).toBe("reset");
  });
});
