import { expectNoA11yViolations } from "@airflib/test-utils";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LiquidMaterial } from "./liquid-material";

describe("LiquidMaterial", () => {
  it("renders with no props: a pane of glass with its surface under the content", () => {
    const { container } = render(<LiquidMaterial>Hello</LiquidMaterial>);
    const root = container.firstElementChild;

    expect(root).toHaveClass("liquid-material");
    expect(root).toHaveAttribute("data-kind", "pane");
    expect(root?.querySelector(".liquid-material__surface")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByText("Hello")).toBeInTheDocument();
  });

  it("merges className, forwards other props and sets the radius", () => {
    render(<LiquidMaterial className="custom" data-testid="root" radius={12} />);
    const root = screen.getByTestId("root");

    expect(root).toHaveClass("liquid-material", "custom");
    expect(root.style.getPropertyValue("--liquid-material-radius")).toBe("12px");
  });

  it("frosts where the page behind cannot be bent, as in this test browser", () => {
    const { container } = render(<LiquidMaterial />);

    expect(container.querySelector(".liquid-material__surface")).toHaveAttribute(
      "data-tier",
      "frost",
    );
  });

  it("draws one sheet for a group, its panes only shapes", () => {
    const { container } = render(
      <LiquidMaterial group data-testid="group">
        <LiquidMaterial data-testid="first">One</LiquidMaterial>
        <div>
          <LiquidMaterial data-testid="second">Two</LiquidMaterial>
        </div>
      </LiquidMaterial>,
    );

    expect(screen.getByTestId("group")).toHaveAttribute("data-kind", "group");
    expect(screen.getByTestId("first")).toHaveClass("liquid-material__pane");
    expect(screen.getByTestId("second")).toHaveClass("liquid-material__pane");
    expect(container.querySelectorAll(".liquid-material__surface")).toHaveLength(1);
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<LiquidMaterial>Glass</LiquidMaterial>);
    await expectNoA11yViolations(container);
  });
});
