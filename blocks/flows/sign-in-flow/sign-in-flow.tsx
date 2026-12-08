/**
 * Sign in flow: one form that signs a person in or up, by a provider or by an email or phone:
 * a password, a code to confirm, a second code, a forgotten password. Each step is a switch, and
 * each request is a function of yours; the form grows and shrinks between steps.
 * It is long because it is the scenario itself: every screen of the road and what stands on it
 * are read here in one place. What it draws (the buttons, the body, the terms) is in `parts/`,
 * and the road, the sounds and a provider's sign-in are in lib.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
"use client";

import {
  type ReactNode,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { CodeInput } from "../../components/code-input";
import { AUTH_LABELS } from "../../lib/auth-labels";
import type { CSSVariables } from "../../lib/css-variables";
import { OneLine } from "../../lib/one-line";
import { RollingNote } from "../../lib/rolling-note";
import { SAMPLE_AUTH } from "../../lib/sample-auth";
import { useAuthRoad } from "../../lib/use-auth-road";
import { useAuthSounds } from "../../lib/use-auth-sounds";
import { useElementSize } from "../../lib/use-element-size";
import { useLaggedValue } from "../../lib/use-lagged-value";
import { useProviderSignIn } from "../../lib/use-provider-sign-in";
import { useScreenSwap } from "../../lib/use-screen-swap";
import { SignInFlowBody } from "./parts/body";
import { SignInFlowButton } from "./parts/button";
import { SignInFlowField } from "./parts/field";
import { SignInFlowProviders } from "./parts/providers";
import { SignInFlowSubmit } from "./parts/submit";
import { SignInFlowTerms } from "./parts/terms";
import type {
  SignInFlowCodeProps,
  SignInFlowProps,
  SignInFlowProvider,
  SignInFlowScreen,
} from "./sign-in-flow.types";
import "./sign-in-flow.css";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";
const DEFAULT_RADIUS_PX = 24;
/** Seconds before a code may be sent again, as Code input counts by default. */
const RESEND_IN_S = 30;
/** Apple first: Apple asks that its button be at least as prominent as any other. */
const DEFAULT_PROVIDERS: readonly SignInFlowProvider[] = ["apple", "google"];
/** The fewest characters of a new password: the field's own meter rates against the same. */
const NEW_PASSWORD_MIN = 8;
/** The room the window keeps around a screen (its CSS has the same), so no focus ring is cut. */
const RING_ROOM_PX = 6;
const UNMEASURED = { width: 0, height: 0 };
/** The screens from first to last: moving to a later one pushes forward, to an earlier one, back. */
const SCREEN_ORDER: readonly SignInFlowScreen[] = [
  "start",
  "password",
  "code",
  "two-factor",
  "reset",
  "reset-code",
  "reset-password",
];
/** The screens that follow one another under one title, the person's own email or phone. */
const SAME_HEAD: readonly SignInFlowScreen[] = ["password", "code", "two-factor"];
/** The screens that ask for a code: the code part shows its own waiting and its own answer. */
const CODE_SCREENS: readonly SignInFlowScreen[] = ["code", "two-factor", "reset-code"];
/** How long the first screen's button takes to leave when an empty field is left. */
const FOLD_MS = 220;
/** The code's boxes take the focus as their screen appears: the person has just come to it. */
const TAKES_FOCUS = { autoFocus: true } as const;
/**
 * The code's boxes are white as shipped, and so may the page be: they take the flow's own fill,
 * and stand as tall as its field.
 */
const CODE_BOXES: CSSVariables = {
  "--code-input-box": "var(--sign-in-flow-box)",
  "--code-input-box-height": "var(--sign-in-flow-field-height)",
};

// ── Component ─────────────────────────────

export function SignInFlow({
  mode = "sign-in",
  identifier = "either",
  providers = DEFAULT_PROVIDERS,
  password = true,
  confirm = true,
  twoFactor = false,
  reset = true,
  terms = false,
  termsHref = "/terms",
  privacyHref = "/privacy",
  onProvider,
  onSignIn = SAMPLE_AUTH.onSignIn,
  onSignUp = SAMPLE_AUTH.onSignUp,
  onSendCode = SAMPLE_AUTH.onSendCode,
  onVerify = SAMPLE_AUTH.onVerify,
  onResetPassword = SAMPLE_AUTH.onResetPassword,
  onDone,
  onScreenChange,
  tone = "light",
  radius = DEFAULT_RADIUS_PX,
  resendIn = RESEND_IN_S,
  sound = true,
  labels,
  slots = {},
  className,
  style,
  ...rest
}: SignInFlowProps) {
  const {
    field: Field = SignInFlowField,
    code: Code = CodeField,
    button: Button = SignInFlowButton,
  } = slots;
  const text = { ...AUTH_LABELS, ...labels };
  const [chosenKind, setChosenKind] = useState<"email" | "phone">("email");
  /** What the person typed as an email and as a phone number, kept while the other is on show. */
  const [drafts, setDrafts] = useState({
    email: { value: "", whole: false },
    phone: { value: "", whole: false },
  });
  /** The person has switched between email and phone: from then on the field comes in softly. */
  const [kindSwapped, setKindSwapped] = useState(false);
  const kind = identifier === "either" ? chosenKind : identifier;
  const road = useAuthRoad({
    mode,
    steps: { password, confirm, twoFactor, reset },
    kind,
    failed: text.failed,
    onSignIn,
    onSignUp,
    onSendCode,
    onVerify,
    onResetPassword,
    onScreenChange,
    onDone,
  });
  const { screen } = road;
  /** Whether the email has its domain, or the number every digit. */
  const [whole, setWhole] = useState(false);
  /** The focus is in the form: with it, or with something typed, the button under the field is out. */
  const [engaged, setEngaged] = useState(false);
  const unfolded = engaged || road.identifier !== "" || providers.length === 0;
  // Folding away, the button stays long enough to leave; unfolding, it is there at once.
  const [lately] = useLaggedValue(unfolded, FOLD_MS);
  const nextButton = unfolded ? "in" : lately ? "out" : null;
  const provider = useProviderSignIn<SignInFlowProvider>({
    onProvider,
    failed: text.failed,
    blocked: road.busy,
  });
  /** A provider is opening or has opened: the field and the buttons take nothing meanwhile. */
  const { locked } = provider;
  const newPassword = mode === "sign-up" || screen === "reset-password";
  /** A request went well: its button ends in a check, for a beat before the next screen or for good. */
  const went = road.passed || road.finished;
  /**
   * A request is out, or went well: the button waits and nothing else on the screen takes a press,
   * so a step back or a second request never runs beside the first.
   */
  const held = road.busy || went;
  /** Signing up with the terms line on: it stands under the first screen's button. */
  const agrees = terms;
  const passwordReady = road.password.length >= (newPassword ? NEW_PASSWORD_MIN : 1);

  // What sounds, and when: lib/use-auth-sounds.
  const sounds = useAuthSounds(PREFIX, sound);

  // The form is as tall as its screen, and its height is a number, so it can move between two.
  const sizer = useRef<HTMLDivElement>(null);
  const size = useElementSize(sizer, UNMEASURED, true);
  // Getting lower, the form waits for what is leaving to fade: its bottom edge never cuts a
  // button that is still in sight.
  const [height, setHeight] = useState({ now: 0, lower: false });
  if (height.now !== size.height) {
    setHeight({ now: size.height, lower: size.height < height.now });
  }
  // The password and the codes after it stand under the same title and back button: they are one
  // page, and only what is under the title changes (see `parts/body`).
  const page: SignInFlowScreen = SAME_HEAD.includes(screen) ? "password" : screen;
  const { arriving, leaving, clear, way, arrived } = useScreenSwap<
    SignInFlowScreen,
    HTMLFormElement
  >(page, SCREEN_ORDER);
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(screen);
  // A new screen takes the focus: its first field does by itself; one without a field, its title.
  useLayoutEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    if (!sizer.current?.contains(document.activeElement)) title.current?.focus();
  }, [screen]);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (locked) return;
    if ((screen === "start" || screen === "reset") && !whole) {
      road.refuse(kind === "email" ? text.invalidEmail : text.invalidPhone);
      return;
    }
    road.next();
  };

  const head = (heading: string, words?: string, account = false) => (
    <div className={`${PREFIX}__head`}>
      <h2 className={`${PREFIX}__title`} id={titleId} ref={title} tabIndex={-1}>
        {/* The person's own email or number stays on one line, however long it is. */}
        {account ? <OneLine prefix={PREFIX} text={heading} /> : heading}
      </h2>
      {words === undefined ? null : <p className={`${PREFIX}__text`}>{words}</p>}
    </div>
  );
  const button = (words: string, ready = true, unfolds?: "in" | "out") => (
    <SignInFlowSubmit
      Button={Button}
      words={words}
      ready={ready}
      state={went ? "done" : held ? "spin" : "rest"}
      moving={road.passed}
      unfolds={unfolds}
      press={sounds.tap}
      onLanding={sounds.checkLands}
    />
  );
  /** A quiet link at the end of the line under a field ("Forgot password?"). */
  const link = (words: string, onPress: () => void) => (
    <button
      className={`${PREFIX}__link`}
      type="button"
      // While a provider's sign-in is under way a link takes nothing, like the field beside it.
      disabled={locked}
      onClick={onPress}
      {...sounds.tap}
    >
      {/* The words turn like a drum when they change ("Use phone instead"). */}
      <RollingNote prefix={PREFIX} text={words} />
    </button>
  );
  /**
   * A field with the line under it: your backend's refusal on the left, the field's own link
   * ("Forgot password?") on the right. The flow says the refusal itself, so the two share a line.
   * An empty refusal (a label set to "") marks the field and says nothing. `foot`, signing up, is
   * the terms line, right under the field.
   */
  const fieldLine = (
    field: ReactNode,
    aside: ReactNode = null,
    foot: ReactNode = null,
  ) => {
    const words = road.error === false ? "" : road.error;
    return (
      <div className={`${PREFIX}__field`}>
        {field}
        {words === "" && aside === null ? null : (
          <div className={`${PREFIX}__under`}>
            {/* Keyed by its words, so each refusal comes in afresh. */}
            <p
              key={words}
              className={`${PREFIX}__error`}
              // Empty, it only keeps the link at its end of the line: nothing to announce.
              role={words === "" ? undefined : "alert"}
            >
              {words}
            </p>
            {aside}
          </div>
        )}
        {foot}
      </div>
    );
  };
  const identifierField = (focused: boolean, aside?: ReactNode, foot?: ReactNode) =>
    fieldLine(
      <Field
        // The other kind is another field: it starts empty, with its own keyboard.
        key={kind}
        type={kind === "email" ? "email" : "tel"}
        label={kind === "email" ? text.email : text.phone}
        value={road.identifier}
        onValueChange={(value, isWhole) => {
          road.setIdentifier(value);
          setWhole(isWhole);
        }}
        error={road.error !== false}
        disabled={locked}
        purpose={mode}
        name={kind === "email" ? "email" : "tel"}
        focused={focused}
        onFocus={() => {
          setEngaged(true);
        }}
        // Left for another part of the form (Tab to its button), the button stays out.
        onBlur={(event) => {
          if (!sizer.current?.contains(event.relatedTarget)) setEngaged(false);
        }}
        tone={tone}
        sound={sound}
      />,
      aside,
      foot,
    );
  const passwordField = (purpose: "sign-in" | "sign-up", aside?: ReactNode) => (
    <>
      {/* Password managers save the password against this: the email or phone typed a screen ago. */}
      <input
        className={`${PREFIX}__account`}
        type="text"
        name="username"
        autoComplete="username"
        value={road.identifier}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
      />
      {fieldLine(
        <Field
          type="password"
          label={text.password}
          value={road.password}
          onValueChange={road.setPassword}
          error={road.error !== false}
          disabled={false}
          purpose={purpose}
          name="password"
          focused
          onFocus={noop}
          onBlur={noop}
          tone={tone}
          sound={sound}
        />,
        aside,
      )}
    </>
  );
  const codeField = () => (
    <Code
      value={road.code}
      onValueChange={road.setCode}
      onComplete={road.check}
      checking={road.busy}
      error={road.error}
      // The last code says the road has ended in its own boxes; one in the middle, that it was right.
      success={road.passed && road.last ? text.done : road.passed}
      resend
      resendIn={resendIn}
      onResend={road.resend}
      focused
      radius={radius}
      tone={tone}
      sound={sound}
    />
  );

  // The field under it is named already ("Password", the code's boxes): the title says whose it is.
  const whose = head(road.identifier, undefined, true);
  const heads: Record<typeof screen, ReactNode> = {
    start: null,
    password: whose,
    code: whose,
    "two-factor": whose,
    reset: head(text.resetTitle),
    "reset-code": whose,
    "reset-password": head(text.resetPasswordTitle, road.identifier),
  };
  /** What stands under each screen's title. */
  const screens: Record<typeof screen, () => ReactNode> = {
    start: () => (
      <>
        {providers.length > 0 ? (
          <SignInFlowProviders
            Button={Button}
            providers={providers}
            signIn={provider}
            resting={locked || road.busy}
            text={text}
            press={sounds.tap}
            onLanding={sounds.checkLands}
          />
        ) : null}
        {identifierField(
          // The field the person has just switched to takes the focus, ready to type in.
          road.identifier !== "" || kindSwapped,
          identifier === "either"
            ? link(kind === "email" ? text.usePhone : text.useEmail, () => {
                // What was typed for one kind waits while the other is used, and comes back.
                const other = kind === "email" ? "phone" : "email";
                setDrafts({ ...drafts, [kind]: { value: road.identifier, whole } });
                road.setIdentifier(drafts[other].value);
                setWhole(drafts[other].whole);
                setChosenKind(other);
                setKindSwapped(true);
              })
            : null,
          agrees ? (
            <SignInFlowTerms
              text={text}
              termsHref={termsHref}
              privacyHref={privacyHref}
            />
          ) : null,
        )}
        {agrees ? (
          <div className={`${PREFIX}__button-room`}>
            {nextButton === null ? null : button(text.next, !locked, nextButton)}
          </div>
        ) : nextButton === null ? null : (
          button(text.next, !locked, nextButton)
        )}
      </>
    ),
    password: () => (
      <>
        {passwordField(
          mode,
          mode === "sign-in" && reset ? link(text.forgot, road.forgot) : null,
        )}
        {button(mode === "sign-in" ? text.signIn : text.signUp, passwordReady)}
      </>
    ),
    code: () => <>{codeField()}</>,
    "two-factor": () => <>{codeField()}</>,
    reset: () => (
      <>
        {identifierField(true)}
        {button(text.sendCode)}
      </>
    ),
    "reset-code": () => <>{codeField()}</>,
    "reset-password": () => (
      <>
        {passwordField("sign-up")}
        {button(text.savePassword, passwordReady)}
      </>
    ),
  };

  // One shared token, set once on the flow's root, reaches every component inside.
  const rootStyle: CSSVariables = { ...style, "--airflib-radius": `${String(radius)}px` };

  return (
    <div
      {...rest}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      data-flow={PREFIX}
      data-tone={tone}
      data-mode={mode}
      data-screen={screen}
      style={rootStyle}
    >
      <div
        className={`${PREFIX}__window`}
        data-lower={height.lower ? "" : undefined}
        style={
          size.height > 0 ? { blockSize: size.height + 2 * RING_ROOM_PX } : undefined
        }
      >
        <div className={`${PREFIX}__sizer`} ref={sizer}>
          {/* The screen that is leaving, kept as it was drawn until it has drifted out. */}
          <div
            className={`${PREFIX}__leaving`}
            ref={leaving}
            aria-hidden="true"
            inert
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) clear();
            }}
          />
          <form
            // Each page is a form of its own, so it comes in afresh and Enter passes it.
            key={page}
            ref={arriving}
            className={`${PREFIX}__screen`}
            data-way={way ?? undefined}
            onAnimationEnd={arrived}
            // The first screen has no title to read: its fields say what it is.
            {...(screen === "start"
              ? { "aria-label": mode === "sign-in" ? text.signInTitle : text.signUpTitle }
              : { "aria-labelledby": titleId })}
            noValidate
            onSubmit={submit}
            // Listening only: the presses land on the fields and buttons inside, never on the form.
            onPointerDown={sounds.heard}
            onClickCapture={sounds.heard}
          >
            {road.previous === null ? null : (
              <button
                className={`${PREFIX}__back`}
                type="button"
                aria-label={text.back}
                disabled={held}
                onClick={road.back}
                {...sounds.back}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M14 6 8 12l6 6" />
                </svg>
              </button>
            )}
            {heads[screen]}
            {/* A code part shows its own waiting; a screen with a button is held around the button. */}
            <SignInFlowBody
              screen={screen}
              order={SCREEN_ORDER}
              held={held && !locked && !CODE_SCREENS.includes(screen)}
            >
              {screens[screen]()}
            </SignInFlowBody>
          </form>
        </div>
      </div>
      {/* A code part says its own ending; after any other last step the flow says it here. */}
      <p className={`${PREFIX}__status`} role="status">
        {road.finished && !road.passed
          ? text.done
          : road.busy || provider.opening !== null
            ? text.working
            : ""}
      </p>
    </div>
  );
}

// ── Internals ─────────────────────────────

function noop(): void {
  // A slot's callback the flow has nothing to do on.
}

/** The flow's own code field: Code input, as it is. */
function CodeField({ focused, ...rest }: SignInFlowCodeProps) {
  return <CodeInput {...rest} style={CODE_BOXES} {...(focused ? TAKES_FOCUS : {})} />;
}
