import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Page, Route } from "playwright";
import type {} from "@vitest/browser/providers/playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import { storybookTest } from "@storybook/experimental-addon-test/vitest-plugin";

const dirname =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

const { dependencies } = JSON.parse(
  readFileSync(path.join(dirname, "package.json"), "utf8"),
) as { dependencies: Record<string, string> };

// Vite skips its import scan on a warm cache, so a dependency first imported
// by a new test file re-optimizes and reloads mid-run unless it is listed here.
// React is a peer and a dev dependency, not a dependency, so it is listed by name.
const browserDeps = {
  include: [
    ...Object.keys(dependencies),
    "react",
    "react-dom",
    "react-is",
    "@storybook/test",
    "@testing-library/react",
    "axe-core",
  ],
};

const openTabsFromLink: BrowserCommand<
  [href: string, how: "click" | "Enter"]
> = async ({ context, iframe, page }, href, how) => {
  const link = iframe.locator(`a[href="${href}"]`);
  const tabs: Page[] = [];
  const recordTab = (tab: Page) => tabs.push(tab);
  const keepTestPage = (route: Route) => route.fulfill({ status: 204 });
  await page.route(href, keepTestPage);
  await context.route(href, (route) =>
    route.fulfill({ contentType: "text/html", body: "outside" }),
  );
  context.on("page", recordTab);
  try {
    await Promise.all([
      context.waitForEvent("page", { timeout: 5000 }),
      how === "click" ? link.click() : link.press("Enter"),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    return await Promise.all(
      tabs.map(async (tab) => {
        await tab.waitForLoadState();
        return tab.evaluate(() => ({
          url: window.location.href,
          hasOpener: window.opener !== null,
          referrer: document.referrer,
        }));
      }),
    );
  } finally {
    context.off("page", recordTab);
    await Promise.all(tabs.map((tab) => tab.close()));
    await page.unroute(href);
    await context.unroute(href);
  }
};

// Vitest projects. Each project is self-contained so other projects (e.g. a
// jsdom `unit` project) can be added alongside `storybook` without coupling.
// More info: https://storybook.js.org/docs/8.6/writing-tests/test-addon
export default defineConfig({
  test: {
    projects: [
      {
        extends: "./vite.config.ts",
        plugins: [
          // Runs every story (and its play function) as a test.
          storybookTest({ configDir: path.join(dirname, ".storybook") }),
        ],
        optimizeDeps: browserDeps,
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: "playwright",
            instances: [{ browser: "chromium" }],
          },
          setupFiles: ["./.storybook/vitest.setup.ts"],
          // `A11Y_AUDIT_LOG=1` logs every a11y audit (checkpoint and theme).
          env: { A11Y_AUDIT_LOG: process.env.A11Y_AUDIT_LOG ?? "" },
        },
      },
      {
        extends: "./vite.config.ts",
        optimizeDeps: browserDeps,
        // The kit imports the library by its package name: here, as in
        // .storybook/main.ts, that is the source, not an earlier build in dist.
        resolve: {
          alias: [
            {
              find: /^@kleros\/ui-components-library$/,
              replacement: path.join(dirname, "src/lib/index.ts"),
            },
          ],
        },
        test: {
          name: "storybook-native",
          // Real Playwright input; the trusted-event filter in
          // .storybook/vitest.setup.ts is not installed here.
          include: [
            "src/native/**/*.native.test.tsx",
            "src/test/**/*.browser.test.tsx",
          ],
          browser: {
            enabled: true,
            headless: true,
            provider: "playwright",
            instances: [{ browser: "chromium" }],
            commands: { openTabsFromLink },
          },
          setupFiles: ["./src/test/setup.ts", "./src/native/setup.ts"],
          // Runs after the other projects instead of beside them.
          sequence: { groupOrder: 1 },
        },
      },
      "./vitest.unit.config.ts",
    ],
    coverage: {
      provider: "v8",
      include: ["src/utils/**", "src/hooks/**"],
      exclude: ["**/*.test.{ts,tsx}"],
      reporter: ["text", "html"],
      reportsDirectory: "coverage",
    },
  },
});
