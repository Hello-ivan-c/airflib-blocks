import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type RollingField, useFieldRolls } from "./field-roll";

/** Rows as the bar lays them out: one input per row, under one element. */
function rows(count: number): { current: HTMLElement } {
  const root = document.createElement("div");
  for (let index = 0; index < count; index += 1) {
    root.append(document.createElement("div"));
    root.children[index]?.append(document.createElement("input"));
  }
  return { current: root };
}

function field(text: string, overrides: Partial<RollingField> = {}): RollingField {
  return {
    id: "to",
    label: "Where to",
    text,
    signature: `place:${text}`,
    still: false,
    ...overrides,
  };
}

describe("useFieldRolls", () => {
  const animate = vi.fn();
  beforeEach(() => {
    // Test DOMs have no Web Animations; the hook only rolls where an engine can play it.
    HTMLElement.prototype.animate = animate;
  });
  afterEach(() => {
    animate.mockReset();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("rolls a field whose words changed, with the old words leaving", () => {
    const ref = rows(1);
    const { result, rerender } = renderHook(({ fields }) => useFieldRolls(ref, fields), {
      initialProps: { fields: [field("Rom", { signature: "typing", still: true })] },
    });
    rerender({ fields: [field("Rome")] });
    expect(result.current.rolls.to).toEqual({ text: "Rom", placeholder: false, turn: 1 });
    expect(animate).toHaveBeenCalledOnce();

    act(() => {
      result.current.endRoll("to", 1);
    });
    expect(result.current.rolls.to).toBeUndefined();
  });

  it("never rolls words that read the same, as a cleared field showing its name again", () => {
    const ref = rows(1);
    const { result, rerender } = renderHook(({ fields }) => useFieldRolls(ref, fields), {
      initialProps: { fields: [field("", { signature: "typing", still: true })] },
    });
    rerender({ fields: [field("")] });
    expect(result.current.rolls.to).toBeUndefined();
    expect(animate).not.toHaveBeenCalled();
  });

  it("holds still while the bar is carried away", () => {
    const ref = rows(1);
    const { result, rerender } = renderHook(({ fields }) => useFieldRolls(ref, fields), {
      initialProps: { fields: [field("")] },
    });
    rerender({ fields: [field("Lisbon", { still: true })] });
    expect(result.current.rolls.to).toBeUndefined();
    expect(animate).not.toHaveBeenCalled();
  });
});
