import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useFieldSearch } from "./use-field-search";

type Fields = readonly [{ id: string; value?: string }, { id: string; value?: string }];

function search(fields: Fields) {
  return useFieldSearch<string>({
    fields,
    single: false,
    defaultField: "to",
    defaultOpen: true,
  });
}

describe("useFieldSearch", () => {
  it("drops an edit once the field's place is handed in from outside", () => {
    const start: Fields = [{ id: "from", value: "Rome" }, { id: "to" }];
    const { result, rerender } = renderHook(({ fields }) => search(fields), {
      initialProps: { fields: start },
    });
    act(() => {
      result.current.setEdit("");
    });
    expect(result.current.edit).toBe("");

    // A reel lands on the field being searched: the field shows that place, not the old edit.
    rerender({
      fields: [
        { id: "from", value: "Rome" },
        { id: "to", value: "Lisbon" },
      ],
    });
    expect(result.current.edit).toBeNull();
  });

  it("keeps an edit while the field's place stays the same", () => {
    const fields: Fields = [{ id: "from", value: "Rome" }, { id: "to" }];
    const { result, rerender } = renderHook(({ fields: current }) => search(current), {
      initialProps: { fields },
    });
    act(() => {
      result.current.setEdit("Lis");
    });
    rerender({ fields: [{ id: "from", value: "Rome" }, { id: "to" }] });
    expect(result.current.edit).toBe("Lis");
  });
});
