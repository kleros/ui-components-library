// The kit's AppHeader (kit/src/layout.tsx) in a real browser, with its classes compiled as an app compiles them:
// - a slot that is undefined, null or a boolean renders nothing (no empty "Main" nav landmark, no empty wrapper that
//   adds height), and any other value still renders.
import React from "react";
import { render } from "@testing-library/react";
import { page } from "@vitest/browser/context";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import "./app-header.css";

// The kit's cn re-exports the core's from the package entry, which resolves to dist/ only after a build: use the
// core's own here.
vi.mock("../../kit/src/cn", async () => ({
  cn: (await import("../utils")).cn,
}));

type Slots = {
  brand?: React.ReactNode;
  nav?: React.ReactNode;
  actions?: React.ReactNode;
};
let AppHeader: React.ComponentType<Slots>;
beforeAll(async () => {
  // A computed path, so tsc (yarn check-types, whose rootDir is src) does not follow it into kit/.
  const layout = "../../kit/src/layout.tsx";
  ({ AppHeader } = await import(/* @vite-ignore */ layout));
});

const restore = { width: window.innerWidth, height: window.innerHeight };
afterEach(async () => {
  await page.viewport(restore.width, restore.height);
});

describe("AppHeader: an empty slot renders nothing", () => {
  const header = (slots: Slots) => {
    const { container } = render(<AppHeader {...slots} />);
    const el = container.querySelector("header")!;
    return {
      el,
      row: el.firstElementChild!,
      height: el.getBoundingClientRect().height,
    };
  };

  it.each([
    { label: "undefined", value: undefined },
    { label: "null", value: null },
    { label: "false", value: false },
    { label: "true", value: true },
  ])(
    "nav, brand and actions set to $label: no nav landmark, no empty wrapper, no added height",
    async ({ value }) => {
      await page.viewport(375, 800);
      const bare = header({ brand: "Tidewatch" });
      const empty = header({
        brand: "Tidewatch",
        nav: value as React.ReactNode,
        actions: value as React.ReactNode,
      });
      expect(empty.el.querySelector("nav")).toBeNull();
      expect(empty.row.childElementCount).toBe(1);
      expect(empty.height).toBe(bare.height);
      const none = header({
        brand: value as React.ReactNode,
        nav: value as React.ReactNode,
        actions: value as React.ReactNode,
      });
      expect(none.row.childElementCount).toBe(0);
    },
  );

  it("a string, 0 and an element still render", () => {
    const { el, row } = header({
      brand: 0,
      nav: "Docs",
      actions: <button>Go</button>,
    });
    expect(row.childElementCount).toBe(3);
    expect(el.querySelector("nav[aria-label='Main']")?.textContent).toBe(
      "Docs",
    );
    expect(row.firstElementChild?.textContent).toBe("0");
    expect(row.lastElementChild?.textContent).toBe("Go");
  });
});
