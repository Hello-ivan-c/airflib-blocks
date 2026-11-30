import { describe, expect, it } from "vitest";

import { codeOf, editedCode, isCodeCharacter, pastedCode } from "./code-characters";

describe("code characters", () => {
  it("keeps digits only for a digit code", () => {
    expect(codeOf("12a-34", 6, "digits")).toBe("1234");
    expect(isCodeCharacter("a", "digits")).toBe(false);
  });

  it("takes letters in either case and keeps them as capitals", () => {
    expect(codeOf("ab12cd", 6, "alphanumeric")).toBe("AB12CD");
    expect(isCodeCharacter("q", "alphanumeric")).toBe(true);
    expect(isCodeCharacter("-", "alphanumeric")).toBe(false);
  });

  it("reads a digit code out of a sentence", () => {
    expect(pastedCode("Your code: 123-456", 6, "digits")).toBe("123456");
  });

  it("reads a grouped letter code whole", () => {
    expect(pastedCode(" ab12-cd34 ", 8, "alphanumeric")).toBe("AB12CD34");
  });

  it("finds a letter code inside a sentence, not the words around it", () => {
    expect(pastedCode("Your code is AB12CD. Do not share it.", 6, "alphanumeric")).toBe(
      "AB12CD",
    );
    expect(pastedCode("Use 4K7-Q2P to sign in", 6, "alphanumeric")).toBe("4K7Q2P");
  });

  it("gives nothing when a sentence holds no code of that length", () => {
    expect(pastedCode("Hi, you!", 4, "alphanumeric")).toBe("");
  });

  it("treats several characters at once as a whole new code", () => {
    expect(editedCode("ab", "abxy12zz", 6, "alphanumeric")).toBe("XY12ZZ");
    expect(editedCode("AB", "ABc", 6, "alphanumeric")).toBe("ABC");
  });
});
