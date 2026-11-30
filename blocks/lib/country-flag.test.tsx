import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
});
