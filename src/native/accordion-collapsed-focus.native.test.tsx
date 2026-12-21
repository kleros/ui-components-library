import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { userEvent } from "@vitest/browser/context";

import Accordion from "../lib/accordion/index";
import CustomAccordion from "../lib/accordion/custom";

// G6.1 (pilot findings B12, A C1). On 3.11.0-beta.1:
// - a collapsed body stayed in the tab order (real Playwright Tab, not a JS
//   simulation),
// - every item reused id="expand-button" and id="body-wrapper",
// - the header button had no aria-controls tying it to its body.
// The "control" test passes before and after the fix: an expanded body's link
// is reachable, so a red result is the defect, not a broken harness.

/** Name of the focused element: its text, or "<body>" when nothing has focus. */
const focused = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return "<body>";
  return el.textContent?.trim() ?? "";
};

/** Focuses "before", then presses Tab until "after" (or 10 presses) and returns each stop. */
const tabStops = async () => {
  screen.getByRole("button", { name: "before" }).focus();
  const stops: string[] = [];
  for (let i = 0; i < 10; i++) {
    await userEvent.keyboard("{Tab}");
    stops.push(focused());
    if (stops.at(-1) === "after") break;
  }
  return stops;
};

const links = {
  one: <a href="#link-one">Link one</a>,
  two: <a href="#link-two">Link two</a>,
};

const variants = [
  {
    name: "Accordion",
    renderIt: (defaultExpanded?: number) =>
      render(
        <>
          <button>before</button>
          <Accordion
            defaultExpanded={defaultExpanded}
            items={[
              { title: "One", body: <p>Body one {links.one}</p> },
              { title: "Two", body: <p>Body two {links.two}</p> },
            ]}
          />
          <button>after</button>
        </>,
      ),
  },
  {
    name: "CustomAccordion",
    renderIt: (defaultExpanded?: number) =>
      render(
        <>
          <button>before</button>
          <CustomAccordion
            defaultExpanded={defaultExpanded}
            items={[
              { title: <span>One</span>, body: <p>Body one {links.one}</p> },
              { title: <span>Two</span>, body: <p>Body two {links.two}</p> },
            ]}
          />
          <button>after</button>
        </>,
      ),
  },
];

describe.each(variants)("$name", ({ renderIt }) => {
  const headers = () => [
    screen.getByRole("button", { name: "One" }),
    screen.getByRole("button", { name: "Two" }),
  ];

  test("precondition: both items collapsed, bodies have zero rendered height", () => {
    renderIt();
    for (const header of headers()) {
      expect(header.getAttribute("aria-expanded")).toBe("false");
      const wrapper = header.nextElementSibling as HTMLElement;
      expect(wrapper.getBoundingClientRect().height).toBe(0);
    }
  });

  test("Tab skips the links inside collapsed bodies", async () => {
    renderIt();
    const stops = await tabStops();
    expect(stops).toEqual(["One", "Two", "after"]);
  });

  test("ids are unique across items", () => {
    const { container } = renderIt();
    const ids = Array.from(container.querySelectorAll("[id]"), (el) => el.id);
    const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(repeated).toEqual([]);
  });

  test("each header's aria-controls points at the body holding its link", () => {
    renderIt();
    const [one, two] = headers();
    const controls = [one, two].map((h) => h.getAttribute("aria-controls"));
    expect(controls, "aria-controls on each header").not.toContain(null);
    const controlledText = (header: HTMLElement) =>
      document.getElementById(header.getAttribute("aria-controls") ?? "")
        ?.textContent ?? "<no element>";
    expect(controlledText(one)).toContain("Link one");
    expect(controlledText(two)).toContain("Link two");
  });

  test("Tab skips a body again after it is expanded and collapsed", async () => {
    renderIt();
    const [one] = headers();
    await userEvent.click(one);
    expect(one.getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(one);
    expect(one.getAttribute("aria-expanded")).toBe("false");
    expect(await tabStops()).toEqual(["One", "Two", "after"]);
  });

  test("control: an expanded body's link is reachable by Tab", async () => {
    renderIt(0);
    const stops = await tabStops();
    expect(stops.slice(0, 2)).toEqual(["One", "Link one"]);
  });
});
