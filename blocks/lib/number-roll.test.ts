import { describe, expect, it } from "vitest";

import { drumDigit, nextRoll, type NumberRoll, startRoll } from "./number-roll";

const at = (value: number) => startRoll(value, value.toLocaleString("en"));
const to = (roll: NumberRoll, value: number) =>
  nextRoll(roll, value, value.toLocaleString("en"));
const shown = (roll: NumberRoll) =>
  roll.columns
    .map((column) =>
      column.kind === "digit" ? String(drumDigit(column.position)) : column.text,
    )
    .join("");
const positions = (roll: NumberRoll) =>
  roll.columns
    .filter((column) => column.kind === "digit")
    .map((column) => column.position);

describe("numberRoll", () => {
  it("carries 999 into 1,000 one step up in every place, with the new ones born", () => {
    const roll = to(at(999), 1000);

    expect(shown(roll)).toBe("1,000");
    expect(positions(roll)).toEqual([1, 10, 10, 10]);
    expect([...roll.born]).toEqual(["d3", "s3.0,"]);
    expect(roll.direction).toBe(1);
  });

  it("keeps a word whole, so it reads and joins", () => {
    const words = startRoll(1200, "1,2 ألف").columns.map((column) => column.text);

    expect(words).toEqual(["1", ",", "2", " ", "ألف"]);
  });

  it("goes back down the same road, folding the new places out", () => {
    const roll = to(to(at(999), 1000), 999);

    expect(shown(roll)).toBe("999");
    expect(positions(roll)).toEqual([9, 9, 9]);
    expect(roll.gone.map((column) => column.text)).toEqual(["1", ","]);
    expect(roll.direction).toBe(-1);
  });

  it("only ever moves the way the number moved", () => {
    expect(positions(to(at(19), 21))).toEqual([2, 11]);
    expect(positions(to(at(21), 19))).toEqual([1, -1]);
    expect(shown(to(at(21), 19))).toBe("19");
  });

  it("returns to the same position however often it is turned round", () => {
    let roll = at(999);
    for (let tap = 0; tap < 8; tap += 1) roll = to(roll, tap % 2 === 0 ? 1000 : 999);

    expect(positions(roll)).toEqual([9, 9, 9]);
  });

  it("keeps signs of a short form beside their digits", () => {
    const roll = nextRoll(startRoll(1200, "1.2K"), 1300, "1.3K");

    expect(shown(roll)).toBe("1.3K");
    expect(roll.born.size).toBe(0);
    expect(roll.gone).toEqual([]);
  });
});
