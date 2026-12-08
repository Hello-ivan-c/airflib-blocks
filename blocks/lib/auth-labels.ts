/**
 * authLabels: every word a sign-in flow shows or says, in English, and the filling of the places
 * some of them leave open ("… our {terms} and {privacy}"). Pass a flow any subset to translate it.
 * Docs: https://airflib.com/docs/lib#auth-labels
 */

export interface AuthLabels {
  /** Names the first screen for screen readers; not shown. */
  signInTitle: string;
  signUpTitle: string;
  /** The provider buttons, and the name of their group for screen readers. */
  apple: string;
  google: string;
  sso: string;
  providers: string;
  email: string;
  phone: string;
  useEmail: string;
  usePhone: string;
  /** Under the field when the email or the phone number is not whole; "" only marks the field. */
  invalidEmail: string;
  invalidPhone: string;
  /** The line between the provider buttons and the field. */
  or: string;
  next: string;
  signIn: string;
  signUp: string;
  /** The sign-up line: `terms` and `privacy` become links where "{terms}" and "{privacy}" stand. */
  agree: string;
  terms: string;
  privacy: string;
  password: string;
  forgot: string;
  resetTitle: string;
  sendCode: string;
  resetPasswordTitle: string;
  savePassword: string;
  /** In the code's boxes once the last code is right, and heard as the road ends. */
  done: string;
  back: string;
  /** Heard while your backend is asked. */
  working: string;
  /** Shown when your backend throws, rather than answers. */
  failed: string;
}

export const AUTH_LABELS: AuthLabels = {
  signInTitle: "Sign in",
  signUpTitle: "Sign up",
  apple: "Continue with Apple",
  google: "Continue with Google",
  sso: "Continue with SSO",
  providers: "Sign-in options",
  email: "Email",
  phone: "Phone number",
  useEmail: "Use email instead",
  usePhone: "Use phone instead",
  invalidEmail: "Enter a whole email address",
  invalidPhone: "Enter the whole number",
  or: "or",
  next: "Continue",
  signIn: "Sign in",
  signUp: "Create account",
  agree: "By signing up you agree to our {terms} and {privacy}.",
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  password: "Password",
  forgot: "Forgot password?",
  resetTitle: "Reset your password",
  sendCode: "Send code",
  resetPasswordTitle: "Choose a new password",
  savePassword: "Save password",
  done: "You are in",
  back: "Back",
  working: "One moment…",
  failed: "Something went wrong. Try again.",
};

/**
 * The pieces of `text` in order, each place it leaves open ("{terms}") swapped for its value in
 * `places`: a string, or anything a flow draws there, such as a link.
 */
export function fillLabel<Piece>(
  text: string,
  places: Record<string, Piece>,
): (string | Piece)[] {
  return text
    .split(/(\{[a-z]+\})/)
    .filter((piece) => piece !== "")
    .map((piece) => places[piece.slice(1, -1)] ?? piece);
}
