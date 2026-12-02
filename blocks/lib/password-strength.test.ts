import { describe, expect, it } from "vitest";

import { ratePassword } from "./password-strength";

describe("ratePassword", () => {
  it("calls anything under the minimum too short, and asks for the length", () => {
    expect(ratePassword("")).toMatchObject({ score: 0, unmetRule: "length" });
    expect(ratePassword("Xy7#")).toMatchObject({ score: 0, unmetRule: "length" });
    expect(ratePassword("Lisbon-42", 12)).toMatchObject({
      score: 0,
      unmetRule: "length",
    });
  });

  it.each([
    "password",
    "P@ssw0rd",
    "Password123!",
    "aaaaaaaaaaaa",
    "abcdefgh",
    "qwertyui",
    "87654321",
    "Summer2024!",
  ])("sees through the pattern in %s", (password) => {
    expect(ratePassword(password)).toMatchObject({ score: 1, unmetRule: "pattern" });
  });

  it("asks for variety when few kinds of character are mixed", () => {
    expect(ratePassword("lisbonbeach")).toMatchObject({ score: 2, unmetRule: "variety" });
  });

  it("asks for a few more characters when only length is missing", () => {
    expect(ratePassword("kT9#mQ2x")).toMatchObject({ score: 2, unmetRule: "longer" });
  });

  it("asks nothing more of a good or strong password", () => {
    expect(ratePassword("kT9#mQ2xLp")).toMatchObject({ score: 3, unmetRule: null });
    expect(ratePassword("Lisbon-beach-42")).toMatchObject({ score: 4, unmetRule: null });
    expect(ratePassword("correct horse battery staple")).toMatchObject({
      score: 4,
      unmetRule: null,
    });
  });

  it("grows along the way with every character, a quarter for each score", () => {
    expect(ratePassword("").progress).toBe(0);
    expect(ratePassword("Xy7#").progress).toBe(0.125);
    expect(ratePassword("Lisbon-beach-42").progress).toBe(1);
    const steps = ["kT9#mQ2", "kT9#mQ2x", "kT9#mQ2xL", "kT9#mQ2xLp"].map(
      (password) => ratePassword(password).progress,
    );
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps).size).toBe(steps.length);
  });

  it("counts characters, not UTF-16 units", () => {
    expect(ratePassword("🔑🔑🔑🔑🔑🔑🔑").score).toBe(0);
  });
});
