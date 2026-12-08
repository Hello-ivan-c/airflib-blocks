/**
 * Ripple swap: a display that changes with a charge's energy. Pressed, a button draws everything in
 * towards itself, as by gravity, for as long as the work behind it takes (`pending`), then lets go:
 * a front swells out from it, or falls in to it from the edges (`direction`), and behind it the air
 * shimmers like heat and settles. The old view goes ahead of the front, the new one comes in
 * behind it.
 * Change `view` to send the wave; the control pressed to change it is where the wave starts.
 * Docs: https://airflib.com/components/ripple-swap
 */
"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  type RefObject,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { BlockStyle } from "../../lib/css-variables";
import type { Direction } from "../../lib/ripple-beats";
import {
  gatherAt,
  type Point,
  runWave,
  type WaveSettings,
} from "../../lib/ripple-change";
import type { Charge } from "../../lib/ripple-discharge";
import { screenScale } from "../../lib/screen-scale";
import { useMergedRef } from "../../lib/use-merged-ref";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useSound } from "../../lib/use-sound";
import "./ripple-swap.css";

// ── Constants ─────────────────────────────

const PREFIX = "ripple-swap";
const WAVE_CLASS = `${PREFIX}__wave`;
const CHARGE_MS_DEFAULT = 340;
const DURATION_MS_DEFAULT = 1350;
const STRENGTH_PERCENT_DEFAULT = 40;
const BLUR_PERCENT_DEFAULT = 50;
/** `blur` at 100%, in px. */
const BLUR_FULL_PX = 32;
const PERCENT = 100;
/** While `pending`, the pull builds slowly, gathering pace, to most of its strength in this long. */
const PENDING_GATHER_MS = 1400;
/** A press counts as the one that changed the view if it came this recently, in ms. */
const PRESS_FRESH_MS = 1000;
/** What a press lands on that is the control, rather than the icon or word inside it. */
const PRESSABLE = "button, a, input, label, summary, [role='button'], [role='tab']";

// ── Types ─────────────────────────────────

export interface RippleSwapProps extends ComponentPropsWithRef<"div"> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** What the display shows now: the view that `view` names. */
  children?: ReactNode;
  /**
   * Which view is showing, by any name of yours (`"list"`, `"map"`, a step's number). Change it
   * along with `children`, and a wave carries the old view into the new one. Left out, children
   * simply change in place. @default undefined
   */
  view?: string | number;
  /**
   * Where the view gathers and the wave starts: this element's centre. Left out, it is the control
   * pressed to change `view` or turn `pending` on (pressed or clicked, by pointer or keyboard,
   * within the last second), or else the middle of the display.
   * @default undefined (the control that was pressed)
   */
  origin?: RefObject<HTMLElement | null>;
  /**
   * How long the view is drawn in, gathering, before the wave goes out, in ms. A charge gathered
   * while `pending` has waited long enough: its wave goes at once. @default 340
   */
  charge?: number;
  /**
   * On, the view starts drawing in towards the origin and keeps on, slowly gathering pace, for
   * as long as it stays on: the wait for a payment, a save, a search. Change `view` to let the
   * gathered charge go as the wave (turning `pending` off in the same update is fine); turn it
   * off with `view` unchanged and the pull eases back. @default false
   */
  pending?: boolean;
  /**
   * Which way the next wave runs: `"out"` from the origin across the display, `"in"` from beyond
   * the edges into the origin (a refusal, an undo). Read when `view` changes. @default "out"
   */
  direction?: Direction;
  /**
   * How long the wave takes to cross the display and settle, in ms; it leaves a little before the
   * gathering peaks, so the two overlap. @default 1350
   */
  duration?: number;
  /**
   * Called once for every change of view, the moment the wave meets its origin: as it leaves
   * (`"out"`), or as it lands (`"in"`). The place to make the button answer it, swelling as it
   * sends the wave or giving as the wave strikes it. Without a wave (reduced motion, no WebGL) it
   * is called as the new view starts to show. @default undefined
   */
  onImpact?: () => void;
  /**
   * How far the pull, the front and its shimmer bend the view, in percent: 100 the fullest, 0 no
   * bend at all, only the new view washing in behind the front. @default 40
   */
  strength?: number;
  /**
   * How blurred the views are where the front passes, the new one behind it most of all, in
   * percent: 100 is 32 px, 0 none. @default 50
   */
  blur?: number;
  /**
   * Calls `useSound("wave-out")` or `useSound("wave-in")` (by `direction`) the moment `view`
   * changes: the answer, whatever the wave is doing. Off skips them. @default true
   */
  sound?: boolean;
}

/** A view's name, as React keys it. */
type ViewKey = string | number | undefined;

interface Shown {
  /** The view that `view` names: the arriving one while a wave runs. */
  current: ViewKey;
  /** The view the wave is carrying away; `null` at rest. */
  leaving: ViewKey | null;
}

// ── Component ─────────────────────────────

export function RippleSwap({
  view,
  origin,
  charge = CHARGE_MS_DEFAULT,
  pending = false,
  direction = "out",
  duration = DURATION_MS_DEFAULT,
  strength = STRENGTH_PERCENT_DEFAULT,
  blur = BLUR_PERCENT_DEFAULT,
  onImpact,
  sound = true,
  className,
  children,
  ref,
  ...rest
}: RippleSwapProps) {
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRef(own, ref);
  const arrivingRef = useRef<HTMLDivElement>(null);
  const leavingRef = useRef<HTMLDivElement>(null);
  const pressedControl = usePressedControl();
  const still = useReducedMotion();
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playSent = useSound("wave-out");
  const playTaken = useSound("wave-in");
  const wave: WaveSettings = {
    charge,
    direction,
    duration,
    strength: strength / PERCENT,
    blur: (blur / PERCENT) * BLUR_FULL_PX,
    still,
    onImpact,
    waveClass: WAVE_CLASS,
  };
  const now = { origin, sound, playSent, playTaken, wave };
  const latest = useRef(now);
  // Before the effects below, so a change of `view` reads the props given along with it.
  useLayoutEffect(() => {
    latest.current = now;
  });

  // Known as the new view is first drawn: the old one stays until the wave has carried it away.
  const [shown, setShown] = useState<Shown>({ current: view, leaving: null });
  if (shown.current !== view) setShown({ current: view, leaving: shown.current });

  // A charge gathered while `pending`, waiting for the change of view that lets it go.
  const gathered = useRef<Charge | null>(null);

  useLayoutEffect(() => {
    const root = own.current;
    const showing = arrivingRef.current;
    const { origin, wave } = latest.current;
    if (!pending || wave.still || !root || !showing) return undefined;
    // One still waiting to hear whether it is let go (an effect run twice in a row, as React's
    // Strict Mode does) gives way to this one.
    gathered.current?.stop();
    const from = originOf(root, origin?.current ?? pressedControl());
    const gathering = gatherAt(root, showing, from, PENDING_GATHER_MS, wave, () => {
      if (gathered.current === gathering) gathered.current = null;
    });
    gathered.current = gathering;
    return () => {
      // Turned off along with a change of view, the wave takes the charge in this same commit;
      // a microtask later, a charge nobody took eases back.
      queueMicrotask(() => {
        if (gathered.current !== gathering) return;
        gathered.current = null;
        if (root.isConnected) gathering.relax();
        else gathering.stop();
      });
    };
  }, [pending, pressedControl]);

  useLayoutEffect(() => {
    const root = own.current;
    const arriving = arrivingRef.current;
    const leaving = leavingRef.current;
    if (shown.leaving === null || !root || !arriving || !leaving) return undefined;
    const { origin, sound, playSent, playTaken, wave } = latest.current;
    // The view changing is the answer: it sounds now, not when the wave gets anywhere.
    if (sound) {
      if (wave.direction === "in") playTaken();
      else playSent();
    }
    const charge = gathered.current;
    gathered.current = null;
    const from = originOf(root, origin?.current ?? pressedControl());
    return runWave({ root, arriving, leaving, charge }, from, wave, () => {
      setShown(({ current }) => ({ current, leaving: null }));
    });
  }, [shown, pressedControl]);

  return (
    <div {...rest} ref={merged} className={className ? `${PREFIX} ${className}` : PREFIX}>
      {shown.leaving === null ? null : (
        // The very view that was showing a moment ago: the same element, so nothing in it is
        // drawn again or loses its place (typed text, scroll), only no longer reachable.
        <div
          key={shown.leaving}
          ref={leavingRef}
          className={`${PREFIX}__view`}
          data-leaving=""
          inert
          aria-hidden="true"
        >
          <Held frozen>{null}</Held>
        </div>
      )}
      <div key={shown.current} ref={arrivingRef} className={`${PREFIX}__view`}>
        <Held frozen={false}>{children}</Held>
      </div>
    </div>
  );
}

// ── Internals ─────────────────────────────

interface HeldProps {
  /** On, it keeps what it last drew, whatever it is handed now. */
  frozen: boolean;
  children: ReactNode;
}

/** A view's content, kept as it was once the view starts leaving: its page has moved on. */
const Held = memo(
  function Held({ children }: HeldProps) {
    return children;
  },
  (_previous, next) => next.frozen,
);

/**
 * Reads the control last pressed anywhere on the page, by pointer or keyboard, if that was a
 * moment ago and it is still there.
 */
function usePressedControl(): () => Element | undefined {
  const last = useRef<{ control: Element; at: number } | null>(null);
  useEffect(() => {
    const note = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      last.current = {
        control: event.target.closest(PRESSABLE) ?? event.target,
        at: performance.now(),
      };
    };
    // Capturing, so it is noted before the press's own handler changes the view.
    const options = { capture: true, passive: true };
    document.addEventListener("pointerdown", note, options);
    document.addEventListener("click", note, options);
    return () => {
      document.removeEventListener("pointerdown", note, options);
      document.removeEventListener("click", note, options);
    };
  }, []);
  return useCallback(() => {
    const press = last.current;
    if (!press?.control.isConnected) return undefined;
    return performance.now() - press.at < PRESS_FRESH_MS ? press.control : undefined;
  }, []);
}

/** The centre of `source` in the display's own px, or the display's middle without one. */
function originOf(root: HTMLElement, source: Element | null | undefined): Point {
  if (!source) return { x: root.clientWidth / 2, y: root.clientHeight / 2 };
  const box = root.getBoundingClientRect();
  const rect = source.getBoundingClientRect();
  // A scaled ancestor (a zoom to fit) makes screen px differ from the display's own.
  const zoom = screenScale(root);
  return {
    x: (rect.left + rect.width / 2 - box.left) / zoom,
    y: (rect.top + rect.height / 2 - box.top) / zoom,
  };
}
