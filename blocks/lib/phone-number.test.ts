import { describe, expect, it } from "vitest";

import { PHONE_COUNTRIES, type PhoneCountry, findCountry } from "./phone-countries";
import { hasCountryFlag } from "./country-flag";
import { caretAfterDigits, editPhone, pastePhone } from "./phone-edit";
import { formatNational, isComplete, readValue, toE164 } from "./phone-number";

function country(code: string): PhoneCountry {
  const found = findCountry(code, PHONE_COUNTRIES);
  if (!found) throw new Error(`no ${code}`);
  return found;
}

/** Types `text` into an empty field of `code`, one key at a time, the caret at the end. */
function typeInto(code: string | null, text: string) {
  let shown = "";
  let current = code === null ? null : country(code);
  for (const key of text) {
    const next = shown + key;
    const edit = editPhone({
      text: next,
      caret: next.length,
      previous: shown,
      country: current,
      countries: PHONE_COUNTRIES,
    });
    shown = edit.text;
    current = edit.country;
  }
  return { text: shown, country: current };
}

describe("phone countries", () => {
  it("lists each country once, with digits-only dial codes and a mask", () => {
    const codes = PHONE_COUNTRIES.map((entry) => entry.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const entry of PHONE_COUNTRIES) {
      expect(entry.dial).toMatch(/^\d{1,3}$/);
      expect(entry.mask).toContain("#");
      expect(entry.mask).not.toMatch(/\d/);
    }
  });

  it("has a flag for every country it shapes", () => {
    const missing = PHONE_COUNTRIES.filter((country) => !hasCountryFlag(country.code));
    expect(missing.map((country) => country.code)).toEqual([]);
  });
});

describe("formatNational", () => {
  it.each([
    ["US", "2125551234", "(212) 555-1234"],
    ["GB", "7911123456", "7911 123456"],
    ["DE", "15123456789", "151 23456789"],
    ["FR", "612345678", "6 12 34 56 78"],
    ["PT", "912345678", "912 345 678"],
    ["RU", "9161234567", "(916) 123-45-67"],
    ["BR", "11912345678", "(11) 91234-5678"],
    ["JP", "9012345678", "90-1234-5678"],
    ["SG", "81234567", "8123 4567"],
  ])("groups %s as it is written there", (code, digits, shaped) => {
    expect(formatNational(digits, country(code))).toBe(shaped);
  });

  it("puts a separator only between digits", () => {
    expect(formatNational("212", country("US"))).toBe("(212");
    expect(formatNational("2125", country("US"))).toBe("(212) 5");
  });

  it("writes a number whose code is not in the list as plain digits after +", () => {
    expect(formatNational("38164123456", null)).toBe("+38164123456");
  });
});

describe("typing", () => {
  it("shapes the number key by key", () => {
    expect(typeInto("US", "2125551234").text).toBe("(212) 555-1234");
    expect(typeInto("PT", "912345678").text).toBe("912 345 678");
  });

  it("takes no more digits than the country's longest number, and no letters", () => {
    expect(typeInto("PT", "9123456789").text).toBe("912 345 678");
    expect(typeInto("PT", "91a2").text).toBe("912");
  });

  it("drops the trunk 0 a number is written with at home", () => {
    expect(typeInto("GB", "07911123456").text).toBe("7911 123456");
  });

  it("switches the country from a typed +code", () => {
    const typed = typeInto("US", "+351912");
    expect(typed.country?.code).toBe("PT");
    expect(typed.text).toBe("912");
  });

  it("keeps a code not in the list as plain digits", () => {
    const typed = typeInto("US", "+38164123");
    expect(typed.country).toBeNull();
    expect(typed.text).toBe("+38164123");
  });
});

describe("the caret", () => {
  it("stays after the digit typed in the middle of the number", () => {
    // "912 345 678" with 0 typed after "912 3": the browser shows "912 3045 678", caret after 0.
    const edit = editPhone({
      text: "912 3045 67",
      caret: 6,
      previous: "912 345 67",
      country: country("PT"),
      countries: PHONE_COUNTRIES,
    });
    expect(edit.text).toBe("912 304 567");
    expect(edit.caret).toBe(6);
  });

  it("stays after the typed digit when the number is full and its last digit falls off", () => {
    const edit = editPhone({
      text: "912 3045 678",
      caret: 6,
      previous: "912 345 678",
      country: country("PT"),
      countries: PHONE_COUNTRIES,
    });
    expect(edit.text).toBe("912 304 567");
    expect(edit.caret).toBe(6);
  });

  it("stays after the digit it followed when a code or a trunk 0 is taken away", () => {
    const coded = editPhone({
      text: "+44 7911",
      caret: 8,
      previous: "",
      country: country("US"),
      countries: PHONE_COUNTRIES,
    });
    expect(coded.text).toBe("7911");
    expect(coded.caret).toBe(4);
  });

  it("stays where a digit was deleted mid-number", () => {
    // Backspace after the 5 of "(212) 555-1234".
    const edit = editPhone({
      text: "(212) 55-1234",
      caret: 8,
      previous: "(212) 555-1234",
      deleting: "backward",
      country: country("US"),
      countries: PHONE_COUNTRIES,
    });
    expect(edit.text).toBe("(212) 551-234");
    expect(edit.caret).toBe(8);
  });

  it("takes the digit before a separator when backspace hits the separator", () => {
    // Backspace right after "912 ": the space goes, so the 2 goes with it.
    const edit = editPhone({
      text: "912345 678",
      caret: 3,
      previous: "912 345 678",
      deleting: "backward",
      country: country("PT"),
      countries: PHONE_COUNTRIES,
    });
    expect(edit.text).toBe("913 456 78");
    expect(edit.caret).toBe(2);
  });

  it("sits right after a given digit, skipping separators before it", () => {
    expect(caretAfterDigits("(212) 555", 0)).toBe(1);
    expect(caretAfterDigits("(212) 555", 4)).toBe(7);
  });
});

describe("pasting", () => {
  const paste = (code: string | null, pasted: string, text = "") =>
    pastePhone({
      pasted,
      text,
      previous: text,
      selectionStart: text.length,
      selectionEnd: text.length,
      country: code === null ? null : country(code),
      countries: PHONE_COUNTRIES,
    });

  it.each([
    ["+351 912 345 678"],
    ["00351 912 345 678"],
    ["+351-912-345-678"],
    ["+351.912.345.678"],
    ["+351 (912) 345 678"],
  ])("reads %s and switches to its country", (pasted) => {
    const edit = paste("US", pasted);
    expect(edit.country?.code).toBe("PT");
    expect(edit.text).toBe("912 345 678");
    expect(toE164(edit)).toBe("+351912345678");
  });

  it("reads a national number in the current country", () => {
    expect(paste("PT", "(912) 345-678").text).toBe("912 345 678");
    expect(paste("GB", "07911 123456").text).toBe("7911 123456");
  });

  it("drops a code pasted without its plus", () => {
    expect(paste("PT", "351912345678").text).toBe("912 345 678");
  });

  it("keeps the US and Canada apart on their shared +1", () => {
    expect(paste("CA", "+1 416 555 0123").country?.code).toBe("CA");
    expect(paste("DE", "+1 212 555 1234").country?.code).toBe("US");
  });

  it("inserts digits at the caret, mid-number", () => {
    const edit = pastePhone({
      pasted: "45",
      text: "912 678",
      previous: "912 678",
      selectionStart: 4,
      selectionEnd: 4,
      country: country("PT"),
      countries: PHONE_COUNTRIES,
    });
    expect(edit.text).toBe("912 456 78");
    expect(edit.caret).toBe(6);
  });
});

describe("E.164", () => {
  it("is + code national, or empty", () => {
    expect(toE164({ country: country("PT"), digits: "912345678" })).toBe("+351912345678");
    expect(toE164({ country: country("PT"), digits: "" })).toBe("");
    expect(toE164({ country: null, digits: "38164123456" })).toBe("+38164123456");
  });

  it("reads back into its country", () => {
    const reading = readValue("+447911123456", PHONE_COUNTRIES, country("US"));
    expect(reading.country?.code).toBe("GB");
    expect(reading.digits).toBe("7911123456");
  });

  it("knows a whole number from a part of one", () => {
    expect(isComplete({ country: country("PT"), digits: "91234567" })).toBe(false);
    expect(isComplete({ country: country("PT"), digits: "912345678" })).toBe(true);
    expect(isComplete({ country: country("DE"), digits: "1512345678" })).toBe(true);
  });
});
