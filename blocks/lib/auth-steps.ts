/**
 * authSteps: the road through signing in, signing up and a forgotten password, as plain data. Which
 * screen follows which depends on the steps a product has switched on, and on nothing else: no
 * markup, no requests. A flow keeps the screen it is on and asks here for the next one.
 * Docs: https://airflib.com/docs/lib#auth-steps
 */

export type AuthMode = "sign-in" | "sign-up";

/**
 * A screen of the road: `start` asks who you are; `password` asks for it, or for a new one;
 * `code` proves the email or phone with a code sent to it; `two-factor` asks a returning person for
 * a second code; `reset`, `reset-code` and `reset-password` are the forgotten password's own road;
 * `done` ends every road.
 */
export type AuthScreen =
  | "start"
  | "password"
  | "code"
  | "two-factor"
  | "reset"
  | "reset-code"
  | "reset-password"
  | "done";

/** What a code is for; your backend gets it with every code it sends or checks. */
export type AuthCodePurpose = "sign-in" | "sign-up" | "two-factor" | "reset";

/** The steps a product may switch off. */
export interface AuthSteps {
  /** A password. Off, a code sent to the email or phone signs the person in and up. */
  password: boolean;
  /** Signing up: prove the email or phone with a code. */
  confirm: boolean;
  /** Signing in: always ask for a second code. Off, only when your sign-in answers that it must. */
  twoFactor: boolean;
  /** Signing in: "Forgot password?" and its road. */
  reset: boolean;
}

/**
 * The screen after `screen`, once it is passed. `secondCode` is the backend's own word that this
 * person signs in with a second code, whatever `steps.twoFactor` says.
 */
export function nextAuthScreen(
  screen: AuthScreen,
  mode: AuthMode,
  steps: AuthSteps,
  secondCode = false,
): AuthScreen {
  const afterProof = (): AuthScreen =>
    mode === "sign-in" && (steps.twoFactor || secondCode) ? "two-factor" : "done";
  switch (screen) {
    case "start":
      return steps.password ? "password" : "code";
    case "password":
      return mode === "sign-up" && steps.confirm ? "code" : afterProof();
    case "code":
      return afterProof();
    case "reset":
      return "reset-code";
    case "reset-code":
      return "reset-password";
    default:
      return "done";
  }
}

/** Where "back" leads from `screen`, or `null` where there is no way back. */
export function previousAuthScreen(
  screen: AuthScreen,
  steps: AuthSteps,
): AuthScreen | null {
  switch (screen) {
    case "password":
      return "start";
    case "code":
      return steps.password ? "password" : "start";
    case "two-factor":
      return steps.password ? "password" : "start";
    case "reset":
      return "password";
    case "reset-code":
      return "reset";
    case "reset-password":
      return "reset-code";
    default:
      return null;
  }
}

/** What the code asked for on `screen` is for. */
export function authCodePurpose(screen: AuthScreen, mode: AuthMode): AuthCodePurpose {
  if (screen === "two-factor") return "two-factor";
  if (screen === "reset-code") return "reset";
  return mode;
}
