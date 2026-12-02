import { describe, expect, it } from "vitest";

import { AUTH_LABELS, fillLabel } from "./auth-labels";

describe("fillLabel", () => {
  it("swaps each open place for its value and keeps the words around it", () => {
    expect(
      fillLabel("Agree to {terms} and {privacy}.", { terms: 1, privacy: 2 }),
    ).toEqual(["Agree to ", 1, " and ", 2, "."]);
  });

  it("leaves a place it has no value for as it was written", () => {
    expect(fillLabel("See {terms}", {})).toEqual(["See ", "{terms}"]);
  });

  it("returns words with no places whole", () => {
    expect(fillLabel("Continue", { terms: "x" })).toEqual(["Continue"]);
  });

  it("fills the shipped sign-up line", () => {
    const pieces = fillLabel(AUTH_LABELS.agree, { terms: "T", privacy: "P" });

    expect(pieces.join("")).toBe("By signing up you agree to our T and P.");
  });
});
