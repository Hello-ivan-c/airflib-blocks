import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PixelImage } from ".";

const PHOTO = "/photo.jpg";
/** Longer than the block keeps an image it was told to let go, in ms. */
const PAST_KEPT_MS = 1100;
/** Long enough for the percent to count to a new progress, in ms. */
const COUNTED_MS = 3000;

afterEach(() => {
  vi.useRealTimers();
});

describe("PixelImage", () => {
  it("renders the real image, its alt and your content, with the canvas hidden from screen readers", () => {
    const { container } = render(
      <PixelImage src={PHOTO} alt="A harbour at dusk">
        <span>Caption</span>
      </PixelImage>,
    );
    const root = container.firstElementChild;

    expect(root).toHaveClass("pixel-image");
    expect(screen.getByRole("img", { name: "A harbour at dusk" })).toHaveAttribute(
      "src",
      PHOTO,
    );
    expect(root?.querySelector(".pixel-image__canvas")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByText("Caption")).toBeInTheDocument();
  });

  it("passes the image attributes on to the <img>, lazy by default", () => {
    render(
      <PixelImage
        src={PHOTO}
        alt="Photo"
        srcSet="/photo-2x.jpg 2x"
        sizes="50vw"
        crossOrigin="anonymous"
        width={1200}
        height={800}
      />,
    );
    const image = screen.getByRole("img", { name: "Photo" });

    expect(image).toHaveAttribute("srcset", "/photo-2x.jpg 2x");
    expect(image).toHaveAttribute("sizes", "50vw");
    expect(image).toHaveAttribute("crossorigin", "anonymous");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("width", "1200");
  });

  it("merges className, forwards props and the ref, and sets the radius and the shape it is given", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <PixelImage
        ref={ref}
        className="custom"
        data-testid="root"
        radius={24}
        width={1200}
        height={800}
      />,
    );
    const root = screen.getByTestId("root");

    expect(ref.current).toBe(root);
    expect(root).toHaveClass("pixel-image", "custom");
    expect(root.style.getPropertyValue("--pixel-image-radius")).toBe("24px");
    expect(root.style.getPropertyValue("--pixel-image-ratio")).toBe("1200 / 800");
  });

  it("keeps its own props off the div", () => {
    render(
      <PixelImage data-testid="root" instant cell={8} direction="up" sound={false} />,
    );
    const root = screen.getByTestId("root");

    for (const name of ["instant", "cell", "direction", "sound"]) {
      expect(root).not.toHaveAttribute(name);
    }
  });

  it("leaves the radius and shape to the stylesheet when they are not given", () => {
    render(<PixelImage data-testid="root" />);
    const root = screen.getByTestId("root");

    expect(root.style.getPropertyValue("--pixel-image-radius")).toBe("");
    expect(root.style.getPropertyValue("--pixel-image-ratio")).toBe("");
  });

  it("takes tokens through style, and lets a named prop win over the same token", () => {
    render(
      <PixelImage
        data-testid="root"
        radius={8}
        style={{ "--pixel-image-radius": "40px", "--pixel-image-shimmer": "0.5" }}
      />,
    );
    const root = screen.getByTestId("root");

    expect(root.style.getPropertyValue("--pixel-image-radius")).toBe("8px");
    expect(root.style.getPropertyValue("--pixel-image-shimmer")).toBe("0.5");
  });

  it("waits as dots, then, where WebGL is missing, shows the image plainly once it loads", () => {
    render(<PixelImage src={PHOTO} alt="Photo" data-testid="root" />);
    const root = screen.getByTestId("root");

    expect(root).toHaveAttribute("data-state", "loading");
    expect(root).toHaveAttribute("data-plain");
    fireEvent.load(screen.getByRole("img", { name: "Photo" }));
    expect(root).toHaveAttribute("data-state", "rest");
  });

  it("shows the image (and its alt) when it fails to load, rather than dots forever", () => {
    render(<PixelImage src="/missing.jpg" alt="Photo" data-testid="root" />);

    fireEvent.error(screen.getByRole("img", { name: "Photo" }));
    expect(screen.getByTestId("root")).toHaveAttribute("data-state", "rest");
  });

  it("is an empty plate until it is given an image or a progress", () => {
    const { rerender } = render(<PixelImage data-testid="root" />);
    const root = screen.getByTestId("root");

    expect(root).toHaveAttribute("data-state", "idle");
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    rerender(<PixelImage data-testid="root" progress={0} />);
    expect(root).toHaveAttribute("data-state", "loading");
  });

  it("taken back, is an empty plate again, keeping the image only while it fades", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <PixelImage src={PHOTO} alt="Photo" data-testid="root" />,
    );
    const root = screen.getByTestId("root");
    const image = screen.getByRole("img", { name: "Photo" });
    fireEvent.load(image);

    rerender(<PixelImage alt="Photo" data-testid="root" />);
    expect(root).toHaveAttribute("data-state", "idle");
    expect(image).toHaveAttribute("src", PHOTO);

    // A load that lands after the image was taken back does not bring it up again.
    fireEvent.load(image);
    expect(root).toHaveAttribute("data-state", "idle");

    act(() => {
      vi.advanceTimersByTime(PAST_KEPT_MS);
    });
    expect(image).not.toHaveAttribute("src");
  });

  it("goes back to loading when the image is taken away for a new generation", () => {
    const { rerender } = render(
      <PixelImage src={PHOTO} alt="Photo" progress={1} data-testid="root" />,
    );
    const root = screen.getByTestId("root");
    fireEvent.load(screen.getByRole("img", { name: "Photo" }));
    expect(root).toHaveAttribute("data-state", "rest");

    rerender(<PixelImage alt="Photo" progress={0.1} data-testid="root" />);
    expect(root).toHaveAttribute("data-state", "loading");
  });

  it("shows the progress in percent in the corner, named for screen readers", () => {
    render(<PixelImage progress={0.874} progressLabel="Generating image" />);
    const badge = screen.getByRole("progressbar", { name: "Generating image" });

    expect(badge).toHaveTextContent("87%");
    expect(badge).toHaveAttribute("aria-valuenow", "87");
    expect(badge).toHaveAttribute("aria-valuemin", "0");
    expect(badge).toHaveAttribute("aria-valuemax", "100");
  });

  it("keeps the percent within 0–100, whatever progress it is told", () => {
    const { rerender } = render(<PixelImage progress={1.4} />);

    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    rerender(<PixelImage progress={-2} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("tells screen readers a new progress at once, and counts the number shown up to it", () => {
    vi.useFakeTimers();
    const { rerender } = render(<PixelImage progress={0.1} />);
    const badge = screen.getByRole("progressbar");

    rerender(<PixelImage progress={0.9} />);
    expect(badge).toHaveAttribute("aria-valuenow", "90");
    expect(badge).toHaveTextContent("10%");

    act(() => {
      vi.advanceTimersByTime(COUNTED_MS);
    });
    expect(badge).toHaveTextContent("90%");
  });

  it("lets go of its marks on the root when it unmounts mid-way", () => {
    const { unmount } = render(<PixelImage src={PHOTO} alt="Photo" data-testid="root" />);
    const root = screen.getByTestId("root");
    const image = screen.getByRole("img", { name: "Photo" });
    unmount();

    expect(root).not.toHaveAttribute("data-plain");
    fireEvent.load(image);
    expect(root).toHaveAttribute("data-state", "loading");
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <PixelImage src={PHOTO} alt="A harbour at dusk" progress={0.5}>
        <span>Caption</span>
      </PixelImage>,
    );

    await expectNoA11yViolations(container);
  });
});
