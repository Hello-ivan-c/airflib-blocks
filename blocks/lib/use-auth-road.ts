/**
 * useAuthRoad: where a person is on the road through signing in, signing up and a forgotten
 * password, what they have typed, and the asking of your backend at each step. It holds no markup
 * and no words: a flow draws `screen`, and calls `next`, `check` and `back` as the person moves.
 * Docs: https://airflib.com/docs/lib#use-auth-road
 */
"use client";

import { useEffect, useRef, useState } from "react";

import {
  authCodePurpose,
  type AuthCodePurpose,
  type AuthMode,
  type AuthScreen,
  type AuthSteps,
  nextAuthScreen,
  previousAuthScreen,
} from "./auth-steps";
import { useStableCallback } from "./use-stable-callback";

/** How long a right code stays in view, said to be right, before the road moves on. */
const PASSED_HOLD_MS = 1100;
/** The beat a request that went well is given to start saying so, before the road moves on. */
const PASSED_BEAT_MS = 160;

/** Who is signing in or up: the email, or the phone number in E.164 ("+351912345678"). */
export interface AuthAccount {
  identifier: string;
  /** Which of the two `identifier` is. */
  kind: "email" | "phone";
}

/** Your backend's refusal: the words to show under the field ("Wrong password"). */
export interface AuthRefusal {
  error: string;
}

/**
 * What a request of yours resolves with: nothing when it went well (an `async` function that
 * returns nothing will do), or a refusal, or `Answer` where a request has more to say.
 */
export type AuthAnswer<Answer = never> =
  Promise<Answer | AuthRefusal | undefined> | Promise<void>;

/** The requests the road makes; each is one endpoint of yours. */
export interface AuthBackend {
  /** Signs the person in; `{ secondCode: true }` says this account signs in with a second code. */
  onSignIn: (
    input: AuthAccount & { password: string },
  ) => AuthAnswer<{ secondCode: true }>;
  /** Makes the account, and sends the confirming code when the product asks for one. */
  onSignUp: (input: AuthAccount & { password: string }) => AuthAnswer;
  /** Sends a code: to sign in or up without a password, to reset one, and every "send again". */
  onSendCode: (input: AuthAccount & { purpose: AuthCodePurpose }) => AuthAnswer;
  /** Checks a code. */
  onVerify: (
    input: AuthAccount & { code: string; purpose: AuthCodePurpose },
  ) => AuthAnswer;
  /** Saves the new password, proved by the code the person typed. */
  onResetPassword: (
    input: AuthAccount & { code: string; password: string },
  ) => AuthAnswer;
}

/** A screen the road draws: every one but its end. */
export type AuthRoadScreen = Exclude<AuthScreen, "done">;

export interface AuthRoadOptions extends AuthBackend {
  mode: AuthMode;
  steps: AuthSteps;
  /** Whether the person types an email or a phone number. */
  kind: AuthAccount["kind"];
  /** Shown when a request throws instead of answering. */
  failed: string;
  onScreenChange?: ((screen: AuthRoadScreen) => void) | undefined;
  /** Called once the road ends. */
  onDone?: ((result: AuthAccount & { mode: AuthMode }) => void) | undefined;
}

export interface AuthRoad {
  /** The screen to draw; the road's end is not one (see `finished`). */
  screen: AuthRoadScreen;
  /** A request is out: the screen waits for its answer. */
  busy: boolean;
  /** Your backend's refusal, for the field on this screen; `false` when there is none. */
  error: string | false;
  /** This screen's code or request went well: it shows so (a code for a second, a request for a beat), then the road moves on. */
  passed: boolean;
  /** This screen's code is the road's last step: once right, nothing follows it. */
  last: boolean;
  /** The road has ended and `onDone` was called: the last screen stays, waiting for your app. */
  finished: boolean;
  identifier: string;
  password: string;
  code: string;
  setIdentifier: (identifier: string) => void;
  setPassword: (password: string) => void;
  setCode: (code: string) => void;
  /** Passes a screen with a button: who you are, the password, the reset's two forms. */
  next: () => void;
  /** Checks a whole code on a screen that asks for one. */
  check: (code: string) => void;
  /** Sends the code of this screen again. */
  resend: () => void;
  /** The screen "back" leads to, or `null`. */
  previous: AuthScreen | null;
  back: () => void;
  /** Opens the forgotten password's road. */
  forgot: () => void;
  /** Shows a refusal of your own on this screen: an email that is not one. */
  refuse: (error: string) => void;
}

export function useAuthRoad(options: AuthRoadOptions): AuthRoad {
  const { mode, steps, kind, failed } = options;
  const [screen, setScreen] = useState<AuthRoadScreen>("start");
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | false>(false);
  const [passed, setPassed] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // The code that opened the new password's screen: your backend gets it with that password.
  const resetCode = useRef("");
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(hold.current);
    },
    [],
  );
  const account: AuthAccount = { identifier: identifier.trim(), kind };

  /** Asks your backend; an answer with `error`, or a throw, stays on the screen and says why. */
  const ask = async (
    request: () => PromiseLike<unknown>,
  ): Promise<{ answer: unknown } | null> => {
    setBusy(true);
    setError(false);
    try {
      const answer = await request();
      const refusal = refusalOf(answer);
      if (refusal === null) return { answer };
      setError(refusal);
    } catch {
      setError(failed);
    } finally {
      setBusy(false);
    }
    return null;
  };

  const go = (to: AuthScreen) => {
    // The road's end is no screen: the last one stays as it is, waiting, while your app moves on.
    if (to === "done") {
      setFinished(true);
      options.onDone?.({ ...account, mode });
      return;
    }
    setScreen(to);
    setError(false);
    setPassed(false);
    setCode("");
    if (to === "start") setPassword("");
    options.onScreenChange?.(to);
  };

  /** A request that went well says so for a beat; the road's last one says so for good. */
  const pass = (to: AuthScreen) => {
    if (to === "done") {
      go(to);
      return;
    }
    setPassed(true);
    hold.current = setTimeout(() => {
      go(to);
    }, PASSED_BEAT_MS);
  };

  const next = useStableCallback(async () => {
    if (busy || passed || finished) return;
    if (screen === "start" && steps.password) {
      go("password");
      return;
    }
    if (screen === "start" || screen === "reset") {
      const purpose = screen === "reset" ? "reset" : mode;
      const sent = await ask(() => options.onSendCode({ ...account, purpose }));
      if (sent) pass(nextAuthScreen(screen, mode, steps));
      return;
    }
    if (screen === "password" && mode === "sign-in") {
      const signed = await ask(() => options.onSignIn({ ...account, password }));
      if (signed) {
        pass(nextAuthScreen(screen, mode, steps, asksSecondCode(signed.answer)));
      }
      return;
    }
    if (screen === "password") {
      const made = await ask(() => options.onSignUp({ ...account, password }));
      if (made) pass(nextAuthScreen(screen, mode, steps));
      return;
    }
    if (screen === "reset-password") {
      const saved = await ask(() =>
        options.onResetPassword({ ...account, code: resetCode.current, password }),
      );
      if (saved) pass(nextAuthScreen(screen, mode, steps));
    }
  });

  const check = useStableCallback(async (whole: string) => {
    if (busy || passed || finished) return;
    const purpose = authCodePurpose(screen, mode);
    const right = await ask(() => options.onVerify({ ...account, code: whole, purpose }));
    if (!right) return;
    if (screen === "reset-code") {
      resetCode.current = whole;
      setPassword("");
    }
    setPassed(true);
    hold.current = setTimeout(() => {
      go(nextAuthScreen(screen, mode, steps));
    }, PASSED_HOLD_MS);
  });

  const resend = useStableCallback(async () => {
    const purpose = authCodePurpose(screen, mode);
    try {
      const refusal = refusalOf(await options.onSendCode({ ...account, purpose }));
      if (refusal !== null) setError(refusal);
    } catch {
      setError(failed);
    }
  });

  const previous = previousAuthScreen(screen, steps);

  return {
    screen,
    busy,
    error,
    passed,
    last: nextAuthScreen(screen, mode, steps) === "done",
    finished,
    identifier,
    password,
    code,
    setIdentifier: (value) => {
      setIdentifier(value);
      setError(false);
    },
    setPassword: (value) => {
      setPassword(value);
      setError(false);
    },
    // A wrong code is emptied by its field and still says why; the next character starts again.
    setCode: (value) => {
      setCode(value);
      if (value !== "") setError(false);
    },
    next: () => void next(),
    check: (whole) => void check(whole),
    resend: () => void resend(),
    previous,
    back: () => {
      if (previous !== null && !busy && !passed && !finished) go(previous);
    },
    forgot: () => {
      if (!busy && !passed && !finished) go("reset");
    },
    refuse: setError,
  };
}

/** The words of a refusal (`{ error }`) in what a backend function answered, or `null`. */
export function refusalOf(answer: unknown): string | null {
  if (typeof answer !== "object" || answer === null || !("error" in answer)) return null;
  return typeof answer.error === "string" ? answer.error : null;
}

function asksSecondCode(answer: unknown): boolean {
  return typeof answer === "object" && answer !== null && "secondCode" in answer;
}
