// @ts-check
// The strictest rules apply to block source, because that is the code people paste into their
// products. Every rule says what it protects: satisfy the reason, not just the rule.

import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

/** What is installed into a project: components, flows and the helpers they import. */
const SHIPPED_SOURCE = [
  "blocks/components/*/*.{ts,tsx}",
  "blocks/components/*/parts/*.{ts,tsx}",
  "blocks/flows/*/*.{ts,tsx}",
  "blocks/lib/*.{ts,tsx}",
];
const TESTS = ["blocks/**/*.test.{ts,tsx}"];

export default tseslint.config(
  { ignores: ["**/node_modules/**"] },

  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // A type-only import says so, and is dropped from the bundle.
      "@typescript-eslint/consistent-type-imports": "error",
      // An assertion tells the compiler to stop checking: the bug it hides is found by a user.
      // `as const` stays allowed; every other assertion must be replaced by a real type.
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      // `x!` is an assertion too: handle the missing case where it can happen.
      "@typescript-eslint/no-non-null-assertion": "error",
      // `@ts-ignore` silences a real type error for every later reader.
      "@typescript-eslint/ban-ts-comment": "error",
      // `==` converts types behind the reader's back (`0 == ""`).
      eqeqeq: ["error", "always"],
      // A statement on its own line under an `if` gets braces: an unbraced body on the next
      // line is easy to misread.
      curly: ["error", "multi-line"],
      // Logging left in ships to the user's console; warnings and errors are meant.
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  {
    files: ["**/*.js"],
    ...tseslint.configs.disableTypeChecked,
  },

  // Hooks in a stable order with honest dependencies, and everyone can use it: by keyboard,
  // with a screen reader, with what each element means.
  {
    files: ["blocks/**/*.tsx", "tooling/test/**/*.tsx"],
    plugins: { "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.strict.rules,
    },
  },

  // Shipped block code.
  {
    files: SHIPPED_SOURCE,
    ignores: TESTS,
    rules: {
      // One name for a thing everywhere it is imported, so a search finds every use; a union
      // of strings reads as itself, an enum needs a lookup.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ExportDefaultDeclaration",
          message: "Blocks use named exports only.",
        },
        {
          selector: "TSEnumDeclaration",
          message: "Use a union of string literals instead of an enum.",
        },
      ],
      // A number that means something (a size, a duration, a share) gets a name with its unit,
      // so the reader finds the knob to turn and sees what it is: `LIFT_PX`, not 12.
      "@typescript-eslint/no-magic-numbers": [
        "error",
        {
          ignore: [-1, 0, 1, 2],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: false,
          ignoreTypeIndexes: true,
          ignoreReadonlyClassProperties: true,
          ignoreEnums: true,
        },
      ],
      // Full words, so a junior reads the code without a glossary (`x`, `y`, `t` for
      // coordinates and progress are words here).
      "id-length": ["error", { min: 2, exceptions: ["x", "y", "z", "i", "t", "_"] }],
      // Questions, not limits: a file this long may be doing more than one thing, and branches
      // this deep are hard to hold in the head. Answer them; never squeeze code to quiet them.
      "max-lines": ["warn", { max: 400, skipBlankLines: false, skipComments: false }],
      "max-depth": ["warn", 4],
    },
  },
);
