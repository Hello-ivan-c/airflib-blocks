import { expectNoA11yViolations } from "@airflib/test-utils";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ImageBlend } from "./image-blend";

describe("ImageBlend", () => {
  it("draws a group as one sheet, its images as boxes on it", () => {
    const { container } = render(
      <ImageBlend group data-testid="group">
        <ImageBlend src="/a.webp" alt="A bird" />
        <ImageBlend src="/b.webp" />
      </ImageBlend>,
    );

    expect(screen.getByTestId("group")).toHaveClass("image-blend");
    expect(screen.getByTestId("group")).toHaveAttribute("data-kind", "group");
    expect(container.querySelectorAll(".image-blend__image")).toHaveLength(2);
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
  });

  it("names a picture with alt, and hides one without it", () => {
    render(
      <ImageBlend group>
        <ImageBlend src="/a.webp" alt="A bird" />
        <ImageBlend src="/b.webp" data-testid="plain" />
      </ImageBlend>,
    );

    expect(screen.getByRole("img", { name: "A bird" })).toHaveClass("image-blend__image");
    expect(screen.getByTestId("plain")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps each picture as its fallback background, and a radius it is given", () => {
    render(
      <ImageBlend group>
        <ImageBlend src="/a.webp" radius={12} data-testid="image" />
      </ImageBlend>,
    );
    const image = screen.getByTestId("image");

    expect(image.style.getPropertyValue("--image-blend-image")).toBe('url("/a.webp")');
    expect(image.style.getPropertyValue("--image-blend-radius")).toBe("12px");
  });

  it("merges className and forwards other props", () => {
    render(<ImageBlend group className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("image-blend", "custom");
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <ImageBlend group>
        <ImageBlend src="/a.webp" alt="A bird" />
      </ImageBlend>,
    );

    await expectNoA11yViolations(container);
  });
});
