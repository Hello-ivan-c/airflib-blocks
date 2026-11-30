import { describe, expect, it } from "vitest";

import { given } from "./given";

describe("given", () => {
  it("keeps the values that were given and leaves the rest out", () => {
    const result = given({ search: "x", recent: undefined, sound: false, count: 0 });

    expect(result).toEqual({ search: "x", sound: false, count: 0 });
    expect("recent" in result).toBe(false);
  });
});
