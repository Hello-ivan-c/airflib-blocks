/**
 * useRowPan: the pan of a row of cards that opens and folds.
 * `pos` is the row position in card units (2.4 = between cards 2 and 3); the component writes
 * it to a CSS variable and the cards place and parallax themselves from it, so a drag never
 * re-renders React. Dragging rubber-bands past the ends and a release snaps to the nearest card,
 * carrying the release speed (one card per swipe); a quick flick turns one card however short it
 * was. `morphing` is true while the row unfolds or folds, so the component can switch its glide on
 * for exactly that long: how long is read from the component's own CSS (`durationVar`), never
 * kept here as a second number.
 * Docs: https://airflib.com/docs/lib#use-row-pan
 */
"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  animate,
  type MotionValue,
  useMotionValue,
  useMotionValueEvent,
} from "motion/react";

import { clamp } from "./card-throw";
import { cssTime } from "./css-time";
import { usePointerVelocity } from "./pointer-velocity";
import { rowStep, type RowGeometry, tappedIndex } from "./row-step";
import { useMorphing } from "./use-morphing";

// ── Constants ─────────────────────────────

const TAP_MOVE_PX = 6;
/** Past the first or last card the pull keeps this share of the finger's travel. */
const EDGE_RESISTANCE = 0.35;
/** The release speed is carried this long to decide where the row lands. */
const PROJECT_MS = 140;
/**
 * A release this fast (px/ms) the way the finger went is a flick: it turns one card, however short
 * it was. Carried speed alone would let a quick, short flick land back where it began.
 */
const FLICK_SPEED = 0.3;
/** A flick shorter than this (px) is a tap that slid, not a swipe. */
const FLICK_MIN_PX = 12;
const SETTLE_SPRING = { type: "spring", stiffness: 340, damping: 34, mass: 0.9 } as const;
/** The row counts as gliding this much longer than its CSS does: the unfold and fold are never cut short. */
const MORPH_MARGIN_MS = 80;

export interface UseRowPanOptions extends RowGeometry {
  /** The row is unfolded: the pan listens, and `morphing` follows each change. */
  open: boolean;
  count: number;
  /** Current card (0…count-1); the row follows it when it changes. */
  index: number;
  onIndexChange: (index: number) => void;
  /** The row's root element: it receives the position variable and is measured. */
  root: RefObject<HTMLElement | null>;
  /** Name of the CSS custom property the position is written to. */
  posVar: string;
  /**
   * Name of the CSS time the row's cards unfold and fold in, on the root or above it: `morphing`
   * lasts that long and a little over, whatever the page's theme makes it (lib/css-time).
   */
  durationVar: string;
  /** Escape was pressed in the open row; without it Escape is left to the page. */
  onClose: (() => void) | undefined;
  /** A press on the open row, before it is known whether it becomes a drag. */
  onPress?: (() => void) | undefined;
  /** The row has finished unfolding (`true`) or folding (`false`); at once under reduced motion. */
  onSettle?: ((open: boolean) => void) | undefined;
  reducedMotion: boolean;
}

export interface RowPan {
  pos: MotionValue<number>;
  /** True while the row unfolds or folds. */
  morphing: boolean;
  bind: {
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
    onLostPointerCapture: () => void;
  };
}

export function useRowPan({
  open,
  count,
  index,
  onIndexChange,
  root,
  slotSelector,
  gapVar,
  shrinkVar,
  posVar,
  durationVar,
  onClose,
  onPress,
  onSettle,
  reducedMotion,
}: UseRowPanOptions): RowPan {
  const pos = useMotionValue(index);
  const drag = useRef<{
    startX: number;
    startPos: number;
    step: number;
    from: number;
  } | null>(null);
  const { velocity, begin, sample, release } = usePointerVelocity();
  const last = Math.max(count - 1, 0);

  useMotionValueEvent(pos, "change", (next) => {
    root.current?.style.setProperty(posVar, String(next));
  });

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: last,
    };
    const move = moves[event.key];
    if (event.key === "Escape") {
      if (!onClose) return;
      onClose();
    } else if (move !== undefined) onIndexChange(clamp(move, 0, last));
    else return;
    event.preventDefault();
    // Escape closes the row only, not whatever page or dialog the row sits in.
    event.stopPropagation();
  };

  // The position matches the current card exactly when the row opens (one mounted open
  // included), so the first opening starts from the same state as every later one. Once open it is
  // never set directly again: it glides (below), and a jump here would be the visible hitch.
  const syncPos = useCallback(() => {
    pos.set(index);
    // `set` is silent when the value did not change, so write the variable explicitly.
    root.current?.style.setProperty(posVar, String(index));
  }, [pos, index, root, posVar]);
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    const opening = open && !wasOpen.current;
    wasOpen.current = open;
    if (opening) syncPos();
    // Folded mid-drag, its handlers are gone before the finger lifts.
    if (!open) drag.current = null;
  }, [open, syncPos]);
  // From then on the row glides to whichever card is current, from wherever it is
  // (motion carries the release speed into the spring).
  const glide = useCallback(() => {
    if (reducedMotion) pos.set(index);
    else void animate(pos, index, SETTLE_SPRING);
  }, [pos, index, reducedMotion]);
  useEffect(() => {
    if (open && drag.current === null) glide();
  }, [open, glide]);

  // How long the row's CSS glides, asked of the page each time the row starts to unfold or fold:
  // the stylesheet alone says it, and a theme that lengthens it gets the whole glide.
  const [glideMs, setGlideMs] = useState(0);
  useLayoutEffect(() => {
    setGlideMs(cssTime(root.current, durationVar));
  }, [open, root, durationVar]);
  // True while the row unfolds or folds (lib/use-morphing), for that long and a little over.
  const morphing = useMorphing(open, {
    durationMs: glideMs + MORPH_MARGIN_MS,
    reducedMotion,
    onSettle,
  });

  // Folded, the position follows the card again. While folding it is left alone: the row goes
  // where it is instead of rewinding to the first card.
  useEffect(() => {
    if (!open && !morphing) syncPos();
  }, [open, morphing, syncPos]);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!open || !event.isPrimary) return;
    // Caught on its way: `set` alone leaves the spring running, and it would fight the finger.
    pos.stop();
    drag.current = {
      startX: event.clientX,
      startPos: pos.get(),
      step: rowStep(root.current, { slotSelector, gapVar, shrinkVar }),
      from: index,
    };
    begin(event);
    onPress?.();
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || !event.isPrimary) return;
    const raw = current.startPos - (event.clientX - current.startX) / current.step;
    const beyond = raw < 0 ? raw : Math.max(raw - last, 0);
    pos.set(clamp(raw, 0, last) + beyond * EDGE_RESISTANCE);
    sample(event);
  };

  const finish = (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = drag.current;
    if (!current || !event.isPrimary) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    release(event);
    const tapped = !cancelled && Math.abs(event.clientX - current.startX) < TAP_MOVE_PX;
    const travel = event.clientX - current.startX;
    const speed = velocity.current.x;
    const flung =
      Math.abs(travel) > FLICK_MIN_PX &&
      Math.abs(speed) > FLICK_SPEED &&
      Math.sign(speed) === Math.sign(travel);
    const carried = pos.get() - (speed * PROJECT_MS) / current.step;
    // One swipe moves at most one card, however hard it is flicked.
    const flick = flung
      ? current.from - Math.sign(travel)
      : clamp(Math.round(carried), current.from - 1, current.from + 1);
    const aimed =
      tapped && root.current
        ? tappedIndex(root.current, event.clientX, index, current.step)
        : flick;
    const target = cancelled ? index : clamp(aimed, 0, last);
    // Back to the card it is on, unless the owner takes the new one: then the effect turns it there.
    glide();
    if (target !== index) onIndexChange(target);
  };

  // Capture that ends with no pointerup (released outside the document): rest, never turn.
  const lost = () => {
    if (!drag.current) return;
    drag.current = null;
    glide();
  };

  return {
    pos,
    morphing,
    bind: {
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp: (event) => {
        finish(event, false);
      },
      onPointerCancel: (event) => {
        finish(event, true);
      },
      onLostPointerCapture: lost,
    },
  };
}
