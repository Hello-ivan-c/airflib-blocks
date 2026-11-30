import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useStableCallback } from "./use-stable-callback";

describe("useStableCallback", () => {
  it("keeps one identity across renders and runs the latest callback", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(
      ({ callback }) => useStableCallback(callback),
      {
        initialProps: { callback: first },
      },
    );
    const stable = result.current;

    rerender({ callback: second });
    result.current("hello");

    expect(result.current).toBe(stable);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith("hello");
  });
});
