// Test helpers every block test can rely on.

import axe from "axe-core";
import { expect } from "vitest";

/**
 * Runs axe-core against a rendered block and fails with a readable list of
 * violations. Colour contrast is skipped because jsdom cannot compute styles;
 * Playwright covers it in a real browser.
 */
export async function expectNoA11yViolations(container: Element): Promise<void> {
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });

  const report = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${String(violation.nodes.length)} nodes)`,
  );

  expect(report).toEqual([]);
}
