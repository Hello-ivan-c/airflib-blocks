import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CountryFlag, hasCountryFlag } from "./country-flag";

describe("CountryFlag", () => {
  it("holds the flag's place while it loads, then shows it", async () => {
    const { container } = render(<CountryFlag code="pt" className="flag" />);

    expect(container.querySelector(".flag[data-loading]")).not.toBeNull();
    await waitFor(() => {
      expect(container.querySelector("img.flag")?.getAttribute("src")).toMatch(
        /^data:image\/webp;base64,/,
      );
    });
  });

  it("shows the fallback for a code the set lacks, or no code", () => {
    const { container } = render(
      <>
        <CountryFlag code="ZZ" className="flag" fallback="LIS" />
        <CountryFlag code={undefined} className="flag" fallback="R" />
      </>,
    );

    expect(container.textContent).toBe("LISR");
    expect(hasCountryFlag("pt")).toBe(true);
  });

  it("keeps holding the place when its flags fail to load", async () => {
    vi.resetModules();
    const failing = vi.fn(() => Promise.reject(new Error("offline")));
    vi.doMock("./country-flags", () => ({
      COUNTRY_FLAG_CODES: new Set(["PT"]),
      FLAG_MODULES: new Map([["P", failing]]),
    }));
    const { CountryFlag: Isolated } = await import("./country-flag");

    const { container } = render(<Isolated code="PT" className="flag" />);

    await waitFor(() => {
      expect(failing).toHaveBeenCalledTimes(1);
    });
    expect(container.querySelector(".flag[data-loading]")).not.toBeNull();
    vi.doUnmock("./country-flags");
  });
});
