import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCardPose } from "./card-pose";
import { useCardDeparture } from "./use-card-departure";

/** Longer than any exit: a lift, or a throw's fade back in. */
const ALL_DONE_MS = 1000;
/** A moment into the first card's exit, when a second flick comes. */
const SOON_MS = 80;

/** The deck's own glide, as its stylesheet says it. */
const GLIDE_VAR = "--deck-glide";
const GLIDE_MS = 480;
/** A theme that made every glide four times as long. */
const SLOW_GLIDE_MS = 1920;

/** The hook on a deck whose CSS glides for `glideMs`. */
function departures(
  options: { loop: boolean; reducedMotion: boolean },
  glideMs = GLIDE_MS,
) {
  const deck = document.createElement("div");
  deck.style.setProperty(GLIDE_VAR, `${String(glideMs)}ms`);
  document.body.append(deck);
  const root = { current: deck };
  return renderHook(() => useCardDeparture({ ...options, root, liftVar: GLIDE_VAR }));
}

/** A card's way out that ends when the test says so. */
function flight() {
  let land: () => void = () => undefined;
  const settled = new Promise<void>((resolve) => {
    land = resolve;
  });
  return { pose: createCardPose(() => false), settled, land };
}

describe("useCardDeparture", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it("walks a thrown card through leave and enter, then rests fully opaque", async () => {
    const { result } = departures({ loop: false, reducedMotion: false });
    const a = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    expect(result.current.of("a")?.phase).toBe("leave");

    await act(async () => {
      a.land();
      await a.settled;
    });
    expect(result.current.of("a")?.phase).toBe("enter");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALL_DONE_MS);
    });
    expect(result.current.of("a")).toBeUndefined();
  });

  it("keeps two cards on their way at once, each on its own pose and fade", async () => {
    const { result } = departures({ loop: false, reducedMotion: false });
    const a = flight();
    const b = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SOON_MS);
      result.current.start("b", b.pose, b.settled);
    });

    expect(result.current.of("a")?.pose).toBe(a.pose);
    expect(result.current.of("b")?.pose).toBe(b.pose);
    expect(result.current.of("a")?.fade).not.toBe(result.current.of("b")?.fade);

    await act(async () => {
      a.land();
      b.land();
      await Promise.all([a.settled, b.settled]);
      await vi.advanceTimersByTimeAsync(ALL_DONE_MS);
    });
    expect(result.current.of("a")).toBeUndefined();
    expect(result.current.of("b")).toBeUndefined();
  });

  it("lifts a looped card until it has both landed and reached the back", async () => {
    const { result } = departures({ loop: true, reducedMotion: false });
    const a = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALL_DONE_MS);
    });
    // Still springing home: still lifted.
    expect(result.current.of("a")?.phase).toBe("lift");

    await act(async () => {
      a.land();
      await a.settled;
    });
    expect(result.current.of("a")).toBeUndefined();
  });

  it("keeps a looped card lifted for as long as the deck's own glide, however long", async () => {
    const { result } = departures({ loop: true, reducedMotion: false }, SLOW_GLIDE_MS);
    const a = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    await act(async () => {
      a.land();
      await a.settled;
      await vi.advanceTimersByTimeAsync(ALL_DONE_MS);
    });
    // Landed, and past our own default: the page's glide is still running.
    expect(result.current.of("a")?.phase).toBe("lift");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SLOW_GLIDE_MS - ALL_DONE_MS);
    });
    expect(result.current.of("a")).toBeUndefined();
  });

  it("lets go of a card that is in front again before it has landed", async () => {
    const { result } = departures({ loop: true, reducedMotion: false });
    const a = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    act(() => {
      result.current.cancel("a");
    });
    expect(result.current.of("a")).toBeUndefined();

    // Its old way out ending later changes nothing.
    await act(async () => {
      a.land();
      await a.settled;
      await vi.advanceTimersByTimeAsync(ALL_DONE_MS);
    });
    expect(result.current.of("a")).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("sent again while it is still on its way, a card starts over on its new pose", async () => {
    const { result } = departures({ loop: false, reducedMotion: false });
    const first = flight();
    const second = flight();

    act(() => {
      result.current.start("a", first.pose, first.settled);
    });
    act(() => {
      result.current.start("a", second.pose, second.settled);
    });
    // The first way out landing does not bring the card back in: it is flying on the second.
    await act(async () => {
      first.land();
      await first.settled;
    });
    expect(result.current.of("a")?.phase).toBe("leave");
    expect(result.current.of("a")?.pose).toBe(second.pose);
  });

  it("starts nothing more once the deck has gone", async () => {
    const { result, unmount } = departures({ loop: false, reducedMotion: false });
    const a = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    unmount();
    await act(async () => {
      a.land();
      await a.settled;
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("with reduced motion, a card just steps", () => {
    const { result } = departures({ loop: false, reducedMotion: true });
    const a = flight();

    act(() => {
      result.current.start("a", a.pose, a.settled);
    });
    expect(result.current.of("a")).toBeUndefined();
  });
});
