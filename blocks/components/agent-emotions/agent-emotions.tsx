/**
 * Bot emotions and avatar: a character for your agent, made of parts you restyle one by one: body, eyes,
 * brows, mouth, tongue. It has an expression for every mood, turns from any one into any other
 * without a seam, talks or keeps quiet in each of them, and is never still: it breathes, blinks
 * and makes small gestures, body and face together. Without its body, the face is drawn on
 * whatever is under it. Set `emotion` and `speaking` from what your agent is doing.
 * It is long because one loop moves the body and the face together: the loop, what it draws
 * into and the drawing itself are followed in one place.
 * Docs: https://airflib.com/components/agent-emotions
 */
"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { parseColor } from "../../lib/css-color";
import type { CSSVariables } from "../../lib/css-variables";
import { fogMotion, stepFog } from "../../lib/face-body";
import { FACE_EMOTIONS } from "../../lib/face-emotions";
import { FACE_BOX, FACE_LINE, FACE_MIDDLE } from "../../lib/face-geometry";
import { actedPose, FACE_GESTURES, NO_GESTURES } from "../../lib/face-gestures";
import { livePose } from "../../lib/face-life";
import { FACE_PARTS, type FaceDrawing, facePaths } from "../../lib/face-paths";
import {
  faceMotion,
  type FacePose,
  nudgeFace,
  samePose,
  settleFace,
  stepFace,
} from "../../lib/face-pose";
import { followTongue, settleTongue, tongueBody } from "../../lib/face-tongue";
import { createFogPainter } from "../../lib/fog-gl";
import { type Motion, spring, type Spring } from "../../lib/spring";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import "./agent-emotions.css";
import type { AgentEmotionsProps, Emotion } from "./agent-emotions.types";

// ── Constants ─────────────────────────────

const PREFIX = "agent-emotions";
const EMOTION_DEFAULT: Emotion = "neutral";
/** Before a new expression the face dips: it is set moving down this fast. */
const CHANGE_DIP_UNITS_PER_S = 26;
/** How speech comes in and dies away: quicker, and without overshoot. */
const SPEECH_SPRING: Spring = { stiffness: 260, damping: 30 };
/** The longest step the springs take, in s: a frame after a pause must not fling the face. */
const STEP_MAX_S = 0.034;
const MS_PER_S = 1000;
/** The character is measured in a 100-unit box (lib/face-geometry), and the square shows all of it. */
const FACE_VIEW = `0 0 ${String(FACE_BOX)} ${String(FACE_BOX)}`;
/** The tongue's edge, stuck out, is drawn this much thinner than the mouth's line. */
const LICK_EDGE_LINE = 0.6;
/**
 * The body, a drop of glass with fog in it: its canvas is this many of those units wide, the box
 * in its middle, so a hopping body has room past the square (the stylesheet sizes it from this).
 */
const FOG_SPAN = 130;
/** Canvas px per CSS px, at most: mist has no fine detail to lose. */
const FOG_DENSITY = 2;
/** `bodySize` and `faceSize` at their default draw the character as designed; 0 is half, 100 half again. */
const SIZE_DEFAULT = 50;
const SIZE_MOST = 100;
const SIZE_LEAST_SCALE = 0.5;

// ── Types ─────────────────────────────────

/** The SVG elements the frame loop redraws. */
interface FaceElements {
  bodyAt: SVGGElement | null;
  face: SVGGElement | null;
  leftEye: SVGPathElement | null;
  rightEye: SVGPathElement | null;
  leftBrow: SVGPathElement | null;
  rightBrow: SVGPathElement | null;
  /** The mouth, the same outline twice: drawn, and cutting the tongue to its shape. */
  mouths: SVGPathElement[];
  tongue: SVGEllipseElement | null;
  lick: SVGPathElement | null;
  lickEdge: SVGPathElement | null;
  leftTear: SVGPathElement | null;
  rightTear: SVGPathElement | null;
  /** The spots of light in the eyes, two an eye, in the drawing's order. */
  sparkles: SVGCircleElement[];
}

// ── Component ─────────────────────────────

export function AgentEmotions({
  emotion = EMOTION_DEFAULT,
  speaking = false,
  body = true,
  eyes = true,
  brows = true,
  mouth = true,
  bodySize = SIZE_DEFAULT,
  faceSize = SIZE_DEFAULT,
  parts,
  className,
  ...rest
}: AgentEmotionsProps) {
  const pose = typeof emotion === "string" ? FACE_EMOTIONS[emotion] : emotion;
  const gestures = typeof emotion === "string" ? FACE_GESTURES[emotion] : NO_GESTURES;
  const still = useReducedMotion();
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // What React draws: the first pose only. From then on the frame loop owns the shapes, so a new
  // prop never snaps them to their end before the springs have moved them there.
  const drawn = useMemo(() => ({ ...FACE_PARTS, ...parts }), [parts]);
  const [first] = useState(() =>
    facePaths(
      livePose(pose, {
        time: 0,
        speaking: speaking ? 1 : 0,
        sinceChange: Infinity,
        still: true,
      }),
      drawn,
    ),
  );
  const settings = useRef({ pose, gestures, speaking, still, drawn, body });
  // A render may bring new props or a new style: the loop reads them, and the body's colour, again.
  const refresh = useRef<() => void>(() => undefined);
  useEffect(() => {
    settings.current = { pose, gestures, speaking, still, drawn, body };
    refresh.current();
  });

  useEffect(() => {
    const svg = svgRef.current;
    const host = bodyRef.current;
    if (!svg || !host) return undefined;
    const elements = faceElements(svg);
    const motion = faceMotion(settings.current.pose);
    const speech: Motion = { value: settings.current.speaking ? 1 : 0, speed: 0 };
    const tongue = tongueBody(first.tongue);
    let frame = 0;
    let visible = true;
    let last = performance.now();
    const begin = last;
    let shown = settings.current.pose;
    let changedAt = Number.NEGATIVE_INFINITY;

    // Off screen nothing is drawn; coming back on screen draws again.
    const wake = () => {
      if (frame !== 0 || !visible) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const fog = drawBody(host, wake);

    function draw(now: number) {
      frame = 0;
      const asked = settings.current;
      const dt = Math.min((now - last) / MS_PER_S, STEP_MAX_S);
      last = now;
      if (asked.still) {
        settleFace(motion, asked.pose);
        speech.value = asked.speaking ? 1 : 0;
        speech.speed = 0;
      } else {
        // Compared by value: a pose of your own written inline is a new object on every render.
        if (!samePose(asked.pose, shown)) {
          changedAt = now;
          nudgeFace(motion, CHANGE_DIP_UNITS_PER_S);
        }
        // Now and then the face makes a gesture: for that moment it heads somewhere else.
        const heading = actedPose(asked.pose, asked.gestures, (now - begin) / MS_PER_S);
        stepFace(motion, heading, dt);
        spring(speech, asked.speaking ? 1 : 0, SPEECH_SPRING, dt);
      }
      shown = asked.pose;
      const live = livePose(motion.pose, {
        time: (now - begin) / MS_PER_S,
        speaking: Math.min(Math.max(speech.value, 0), 1),
        sinceChange: (now - changedAt) / MS_PER_S,
        still: asked.still,
      });
      // The body first: it may read a style, and nothing has been written yet this frame.
      if (asked.body) fog?.draw(live, dt, asked.still);
      const drawing = facePaths(live, asked.drawn);
      // The tongue follows the mouth on its own, a beat late.
      const lolling = asked.still
        ? settleTongue(tongue, drawing.tongue)
        : followTongue(tongue, drawing.tongue, dt);
      paint(elements, { ...drawing, tongue: lolling });
      // A face that may not move is drawn once for each change, and then rests.
      if (visible && !asked.still) frame = requestAnimationFrame(draw);
    }

    refresh.current = () => {
      fog?.restyle();
      wake();
    };
    const seen =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => {
            visible = entry?.isIntersecting ?? true;
            wake();
          })
        : undefined;
    seen?.observe(svg);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      seen?.disconnect();
      fog?.dispose();
      refresh.current = () => undefined;
    };
  }, [first]);

  const name = typeof emotion === "string" ? emotion : "custom";
  // The stylesheet sizes the body from the fog's span, and its plain disc takes the mood's colour.
  // Without a body there is nothing to size: the face keeps its own place and size.
  const bodyScale = body ? sizeScale(bodySize) : 1;
  const bodyStyle: CSSVariables = {
    "--agent-emotions-span": (FOG_SPAN / FACE_BOX) * bodyScale,
    "--agent-emotions-mood": `rgb(${String(pose.bodyRed)} ${String(pose.bodyGreen)} ${String(pose.bodyBlue)})`,
  };
  return (
    <div
      role="img"
      aria-label={speaking ? `Agent: ${name}, speaking` : `Agent: ${name}`}
      {...rest}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      data-emotion={name}
      data-speaking={speaking ? "" : undefined}
      data-body={body ? "" : undefined}
      data-eyes={eyes ? "" : undefined}
      data-brows={brows ? "" : undefined}
      data-mouth={mouth ? "" : undefined}
    >
      <div
        ref={bodyRef}
        className={`${PREFIX}__body`}
        style={bodyStyle}
        aria-hidden="true"
      />
      <svg
        ref={svgRef}
        className={`${PREFIX}__face`}
        viewBox={FACE_VIEW}
        aria-hidden="true"
        focusable="false"
      >
        {/* The body carries the face: where it hops and leans, the face goes with it. */}
        {/* Sized as the body is, so the face hops and leans as far as the body does; inside it,
            the features are sized to faceSize whatever the body's size. */}
        <g transform={scaledAboutMiddle(bodyScale)}>
          <g data-part="bodyAt" transform={first.bodyAt}>
            <g transform={scaledAboutMiddle(sizeScale(faceSize) / bodyScale)}>
              <g
                data-part="face"
                className={`${PREFIX}__features`}
                transform={first.face}
              >
                <path
                  data-part="leftEye"
                  className={`${PREFIX}__eye`}
                  d={first.leftEye}
                />
                <path
                  data-part="rightEye"
                  className={`${PREFIX}__eye`}
                  d={first.rightEye}
                />
                {/* The light in the eyes and the tears under them: there always, with no size until
                an expression wants them. Two spots an eye, in the drawing's order. */}
                {first.sparkles.map((spot, index) => (
                  <circle
                    // The spots never change in number or order: their place is who they are.
                    key={index}
                    data-part="sparkle"
                    className={`${PREFIX}__sparkle`}
                    cx={spot.x}
                    cy={spot.y}
                    r={spot.radius}
                  />
                ))}
                <path
                  data-part="leftTear"
                  className={`${PREFIX}__tear`}
                  d={first.leftTear}
                />
                <path
                  data-part="rightTear"
                  className={`${PREFIX}__tear`}
                  d={first.rightTear}
                />
                <path
                  data-part="leftBrow"
                  className={`${PREFIX}__brow`}
                  d={first.leftBrow}
                />
                <path
                  data-part="rightBrow"
                  className={`${PREFIX}__brow`}
                  d={first.rightBrow}
                />
                <path
                  data-part="mouth"
                  className={`${PREFIX}__mouth`}
                  d={first.mouth}
                  strokeWidth={FACE_LINE}
                />
                {/* The tongue is cut to the mouth on a group: on the tongue itself the cut would turn
                with it. */}
                <clipPath id={id}>
                  <path data-part="mouth" d={first.mouth} />
                </clipPath>
                <g className={`${PREFIX}__mouth-inside`} clipPath={`url(#${id})`}>
                  <ellipse
                    data-part="tongue"
                    className={`${PREFIX}__tongue`}
                    transform={first.tongue.at}
                    cx={0}
                    cy={first.tongue.y}
                    rx={first.tongue.radiusX}
                    ry={first.tongue.radiusY}
                  />
                </g>
                {/* The tongue stuck out: joined to the mouth along the lip, edged on its sides and tip. */}
                <path
                  data-part="lick"
                  className={`${PREFIX}__lick`}
                  d={first.lick.shape}
                />
                <path
                  data-part="lickEdge"
                  className={`${PREFIX}__lick-edge`}
                  d={first.lick.edge}
                  strokeWidth={FACE_LINE * LICK_EDGE_LINE}
                />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}

// ── Internals ─────────────────────────────

/** The body under the face, drawn as fog; where WebGL is missing, the stylesheet's disc stays. */
interface BodyDrawing {
  /** Draws the body for the face at this moment; a still face's fog does not churn or stream. */
  draw: (live: FacePose, dt: number, still: boolean) => void;
  /** The colour token may have changed: read it again before the next frame. */
  restyle: () => void;
  dispose: () => void;
}

/** A customer's colour for the body, as a pose's colour channels. */
type BodyTint = Pick<FacePose, "bodyRed" | "bodyGreen" | "bodyBlue">;

/**
 * Starts drawing the body into `host`, or nothing where WebGL is missing. `wake` asks for a
 * frame: when the body's size or colour changed, or its context came back after a loss.
 */
function drawBody(host: HTMLElement, wake: () => void): BodyDrawing | undefined {
  // A canvas keeps one WebGL context for life, and a painter lets its context go when it is done:
  // each mount draws on a canvas of its own, so a second mount (React's StrictMode makes one)
  // never inherits a context that was let go.
  const canvas = document.createElement("canvas");
  canvas.className = `${PREFIX}__fog`;
  let shown = false;
  const show = (drawn: boolean) => {
    if (drawn === shown) return;
    shown = drawn;
    // The stylesheet's plain disc stands in until the fog is drawn, and while it cannot be.
    if (drawn) host.dataset.drawn = "";
    else delete host.dataset.drawn;
  };
  const fog = createFogPainter(canvas, (drawable) => {
    if (drawable) wake();
    else show(false);
  });
  if (!fog) return undefined;
  host.append(canvas);

  // Its size, measured when it changes, never in a frame.
  const sizeOf = (width: number, height: number) => {
    const density = Math.min(window.devicePixelRatio || 1, FOG_DENSITY);
    return {
      width: Math.max(1, Math.round(width * density)),
      height: Math.max(1, Math.round(height * density)),
    };
  };
  let size = sizeOf(canvas.clientWidth, canvas.clientHeight);
  const resized =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(([entry]) => {
          if (!entry) return;
          size = sizeOf(entry.contentRect.width, entry.contentRect.height);
          wake();
        })
      : undefined;
  resized?.observe(canvas);

  // Its colour token, read once and again only when it may have changed. It can change from
  // anywhere (your style, your stylesheet, a theme switched on the page), so the stylesheet hands
  // it to the canvas's `color` with a transition too short to see: any change starts one, and
  // that is the sign to read it again. A render of the block reads it again too.
  let tint: BodyTint | undefined;
  let stale = true;
  const restyled = () => {
    stale = true;
    wake();
  };
  canvas.addEventListener("transitionrun", restyled);
  const motion = fogMotion();

  return {
    draw(live, dt, still) {
      if (stale) {
        tint = ownTint(host);
        stale = false;
      }
      const pose = tint ? { ...live, ...tint } : live;
      show(fog.draw({ ...stepFog(motion, pose, FOG_SPAN, dt, still), ...size }));
    },
    restyle() {
      stale = true;
    },
    dispose() {
      resized?.disconnect();
      canvas.removeEventListener("transitionrun", restyled);
      fog.dispose();
      canvas.remove();
      show(false);
    },
  };
}

/** Finds the shapes the frame loop redraws, each by its `data-part`. */
function faceElements(svg: SVGSVGElement): FaceElements {
  return {
    bodyAt: svg.querySelector<SVGGElement>('[data-part="bodyAt"]'),
    face: svg.querySelector<SVGGElement>('[data-part="face"]'),
    leftEye: svg.querySelector<SVGPathElement>('[data-part="leftEye"]'),
    rightEye: svg.querySelector<SVGPathElement>('[data-part="rightEye"]'),
    leftBrow: svg.querySelector<SVGPathElement>('[data-part="leftBrow"]'),
    rightBrow: svg.querySelector<SVGPathElement>('[data-part="rightBrow"]'),
    mouths: [...svg.querySelectorAll<SVGPathElement>('[data-part="mouth"]')],
    tongue: svg.querySelector<SVGEllipseElement>('[data-part="tongue"]'),
    lick: svg.querySelector<SVGPathElement>('[data-part="lick"]'),
    lickEdge: svg.querySelector<SVGPathElement>('[data-part="lickEdge"]'),
    leftTear: svg.querySelector<SVGPathElement>('[data-part="leftTear"]'),
    rightTear: svg.querySelector<SVGPathElement>('[data-part="rightTear"]'),
    sparkles: [...svg.querySelectorAll<SVGCircleElement>('[data-part="sparkle"]')],
  };
}

/** Writes one frame's shapes straight to the SVG: no render, so sixty a second cost nothing. */
function paint(parts: FaceElements, drawing: FaceDrawing): void {
  parts.bodyAt?.setAttribute("transform", drawing.bodyAt);
  parts.face?.setAttribute("transform", drawing.face);
  parts.leftEye?.setAttribute("d", drawing.leftEye);
  parts.rightEye?.setAttribute("d", drawing.rightEye);
  parts.leftBrow?.setAttribute("d", drawing.leftBrow);
  parts.rightBrow?.setAttribute("d", drawing.rightBrow);
  for (const mouth of parts.mouths) mouth.setAttribute("d", drawing.mouth);
  parts.tongue?.setAttribute("transform", drawing.tongue.at);
  parts.tongue?.setAttribute("cy", String(drawing.tongue.y));
  parts.tongue?.setAttribute("rx", String(drawing.tongue.radiusX));
  parts.tongue?.setAttribute("ry", String(drawing.tongue.radiusY));
  parts.lick?.setAttribute("d", drawing.lick.shape);
  parts.lickEdge?.setAttribute("d", drawing.lick.edge);
  parts.leftTear?.setAttribute("d", drawing.leftTear);
  parts.rightTear?.setAttribute("d", drawing.rightTear);
  parts.sparkles.forEach((spot, index) => {
    const light = drawing.sparkles[index];
    if (!light) return;
    spot.setAttribute("cx", String(light.x));
    spot.setAttribute("cy", String(light.y));
    spot.setAttribute("r", String(light.radius));
  });
}

/**
 * The colour a customer gave the body (`--agent-emotions-body`), for every mood; nothing if they
 * left it unset, and then each mood keeps its own.
 */
function ownTint(host: HTMLElement): BodyTint | undefined {
  const given = getComputedStyle(host).getPropertyValue(`--${PREFIX}-body`).trim();
  if (given === "") return undefined;
  const [bodyRed, bodyGreen, bodyBlue] = parseColor(given);
  return { bodyRed, bodyGreen, bodyBlue };
}

/** A size of 0–100 as a scale: 0.5 at 0, 1 at the default 50, 1.5 at 100. */
function sizeScale(size: number): number {
  return SIZE_LEAST_SCALE + Math.min(Math.max(size, 0), SIZE_MOST) / SIZE_MOST;
}

/** An SVG transform that scales about the middle of the face's box. */
function scaledAboutMiddle(scale: number): string {
  const middle = String(FACE_MIDDLE);
  return `translate(${middle} ${middle}) scale(${String(scale)}) translate(-${middle} -${middle})`;
}
