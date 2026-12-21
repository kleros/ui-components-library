// The kit's AppHeader (kit/src/layout.tsx) in a real browser, with its classes compiled as an app compiles them:
// - a slot that is undefined, null or a boolean renders nothing (no empty "Main" nav landmark, no empty wrapper that
//   adds height), and any other value still renders;
// - Tab goes through the controls in the order they are shown, on a phone and on a desktop: a later stop is never on
//   a row above an earlier one, nor left of it on the same row;
// - on a phone the brand has a row of its own, then the nav, then the actions at the right end; the desktop row is
//   as it was.
import React from "react";
import { render } from "@testing-library/react";
import { page, userEvent } from "@vitest/browser/context";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import "./app-header.css";

// The kit's cn re-exports the core's from the package entry, which resolves to dist/ only after a build: use the
// core's own here. Without dist/, Vite still logs a pre-transform error for kit/src/cn.ts; the mock stands in for that
// module, so the tests never load it.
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

// Fixed sizes, so the layout does not depend on the fonts: links 56x24 (flex items, so the width applies), a 32x32
// switch-sized button and a 112x36 connect button. The brand is a 96x28 link.
const NAMES = ["Home", "Cases", "Courts", "Jurors", "Stake", "Governance"];
const brandLink = (
  <a href="#home" style={{ display: "inline-block", width: 96, height: 28 }}>
    Tidewatch
  </a>
);
const navLinks = (n: number) =>
  n === 0
    ? undefined
    : NAMES.slice(0, n).map((name) => (
        <a key={name} href={`#${name}`} style={{ width: 56, height: 24 }}>
          {name}
        </a>
      ));
const actionButtons = (n: number) =>
  n === 0
    ? undefined
    : [
        <button
          key="dark"
          aria-label="Dark mode"
          style={{ width: 32, height: 32 }}
        />,
        <button key="connect" style={{ width: 112, height: 36 }}>
          Connect
        </button>,
      ].slice(0, n);

type Stop = {
  name: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** Renders the header between two buttons at the given width and tabs through it; returns each stop with its box. */
const tabThrough = async (width: number, slots: Slots) => {
  await page.viewport(width, 800);
  const { container } = render(
    <div>
      <button>before</button>
      <AppHeader {...slots} />
      <button>after</button>
    </div>,
  );
  const outside = container.querySelectorAll<HTMLElement>(
    ":scope > div > button",
  );
  const after = outside[1];
  outside[0].focus();
  const stops: Stop[] = [];
  for (let i = 0; i < 20; i++) {
    await userEvent.keyboard("{Tab}");
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === after || el === document.body) break;
    const r = el.getBoundingClientRect();
    stops.push({
      name: el.textContent || el.getAttribute("aria-label") || el.tagName,
      left: Math.round(r.left),
      top: Math.round(r.top),
      right: Math.round(r.right),
      bottom: Math.round(r.bottom),
    });
  }
  return stops;
};

const sameRow = (a: Stop, b: Stop) =>
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;

/** Every pair of stops where the later one is shown above the earlier one, or left of it on the same row. */
const outOfOrder = (stops: Stop[]) => {
  const problems: string[] = [];
  stops.forEach((a, i) =>
    stops.slice(i + 1).forEach((b) => {
      if (sameRow(a, b) ? b.left < a.right : b.bottom <= a.top)
        problems.push(
          `${b.name} comes after ${a.name} but is ${sameRow(a, b) ? "left of it" : "above it"}`,
        );
    }),
  );
  return problems;
};

const describeStops = (stops: Stop[]) =>
  stops
    .map((s) => `${s.name} [${s.left},${s.top} to ${s.right},${s.bottom}]`)
    .join(" -> ");

describe("AppHeader: Tab follows the order the controls are shown in", () => {
  const widths = [320, 375, 640, 1280];
  const cases = [1, 3, 6].flatMap((links) =>
    [0, 1, 2].map((actions) => ({ links, actions })),
  );
  describe.each(widths)("at %i px", (width) => {
    it.each(cases)(
      "brand, $links nav links, $actions actions",
      async ({ links, actions }) => {
        const stops = await tabThrough(width, {
          brand: brandLink,
          nav: navLinks(links),
          actions: actionButtons(actions),
        });
        expect(stops).toHaveLength(1 + links + actions);
        expect(outOfOrder(stops), describeStops(stops)).toEqual([]);
      },
    );
    it.each([
      {
        label: "no brand",
        slots: { nav: navLinks(3), actions: actionButtons(2) },
      },
      {
        label: "no nav",
        slots: { brand: brandLink, actions: actionButtons(2) },
      },
      { label: "no actions", slots: { brand: brandLink, nav: navLinks(3) } },
    ])("$label", async ({ slots }) => {
      const stops = await tabThrough(width, slots);
      expect(outOfOrder(stops), describeStops(stops)).toEqual([]);
    });
  });
});

describe("AppHeader on a phone (375 px): brand row, then the nav, then the actions at the right end", () => {
  const contentRight = 375 - 16;

  it("the brand has a row of its own; actions that fit share the nav's row, at its right end", async () => {
    const stops = await tabThrough(375, {
      brand: brandLink,
      nav: navLinks(3),
      actions: actionButtons(1),
    });
    const [brand, ...rest] = stops;
    const links = rest.slice(0, 3);
    const dark = rest[3];
    expect(
      links.every((l) => l.top >= brand.bottom),
      describeStops(stops),
    ).toBe(true);
    expect(sameRow(links[2], dark), describeStops(stops)).toBe(true);
    expect(dark.right, describeStops(stops)).toBe(contentRight);
  });

  it("actions too wide for the nav's row go under it, still at the right end", async () => {
    const stops = await tabThrough(375, {
      brand: brandLink,
      nav: navLinks(3),
      actions: actionButtons(2),
    });
    const links = stops.slice(1, 4);
    const [dark, connect] = stops.slice(4);
    expect(
      dark.top >= links[2].bottom && connect.top >= links[2].bottom,
      describeStops(stops),
    ).toBe(true);
    expect(connect.right, describeStops(stops)).toBe(contentRight);
  });

  it("with no nav, the actions stay on the brand's row", async () => {
    const stops = await tabThrough(375, {
      brand: brandLink,
      actions: actionButtons(1),
    });
    expect(sameRow(stops[0], stops[1]), describeStops(stops)).toBe(true);
    expect(stops[1].right, describeStops(stops)).toBe(contentRight);
  });
});

describe("AppHeader on a desktop (1280 px): one row, as before", () => {
  it("brand at the column's left edge, the nav 24 px after it, the actions at its right edge, one row", async () => {
    const stops = await tabThrough(1280, {
      brand: brandLink,
      nav: navLinks(3),
      actions: actionButtons(2),
    });
    // Page's column: 1152 px wide and centred, with 32 px gutters from 1024 px.
    const [brand, home] = stops;
    const connect = stops[stops.length - 1];
    expect(
      stops.every((s) => sameRow(s, connect)),
      describeStops(stops),
    ).toBe(true);
    expect(
      [brand.left, home.left - brand.right, connect.right],
      describeStops(stops),
    ).toEqual([96, 24, 1184]);
  });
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
    { label: "an empty string", value: "" },
    { label: "an empty list", value: [] },
    { label: "a list of nothing", value: [false, null, ""] },
    { label: "an empty fragment", value: <></> },
    { label: "a fragment of nothing", value: <>{false}</> },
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
