// An app styles the Accordion's header button and the padded div around its
// body through two fixed class names, repeated on every item (an id would
// repeat): `accordion-item-button` and `accordion-item-body`. An app's rule on
// either must beat the component's own padding classes (`px-4 py-[11.5px]
// md:px-8` on the button, `p-4 md:p-8` on the body), which sit in
// `@layer utilities`:
// - unlayered CSS (a styled-components block, a plain stylesheet) beats every
//   layered rule, whatever its specificity;
// - a rule scoped under the accordion's class inside `@layer utilities` (what a
//   Tailwind arbitrary variant compiles to) beats the single-class utilities by
//   specificity, even when the library's CSS comes after it, as the CSS the
//   library injects does in an app.
// A class selector and the attribute selector `[id="..."]` both have
// specificity (0,1,0), so a rule on a hook wins where the same rule on an id
// did. The rules below have no !important, so the cascade alone decides.
import React from "react";
import { render, screen } from "@testing-library/react";
import { page } from "@vitest/browser/context";
import { afterEach, describe, expect, test } from "vitest";

import Accordion from "../lib/accordion/index";
import CustomAccordion from "../lib/accordion/custom";

const BUTTON = "accordion-item-button";
const BODY = "accordion-item-body";

const restore = { width: window.innerWidth, height: window.innerHeight };
const styles: HTMLStyleElement[] = [];
afterEach(async () => {
  for (const style of styles.splice(0)) style.remove();
  await page.viewport(restore.width, restore.height);
});

/** The padding an app sets on its accordion, per viewport width. */
const appPadding = {
  1280: { button: "12px 16px", body: "12px 16px 8px" },
  375: { button: "16px", body: "12px 8px 8px" },
} as const;

/** The component's own padding, per viewport width (md: starts at 768 px). */
const ownPadding = {
  1280: { button: "11.5px 32px", body: "32px" },
  375: { button: "11.5px 16px", body: "16px" },
} as const;

type Width = keyof typeof appPadding;

/** The app's rules on the two hooks, scoped under the accordion's class. */
const appRules = (width: Width) => `
  .app-accordion .${BUTTON} { padding: ${appPadding[width].button}; }
  .app-accordion .${BODY} { padding: ${appPadding[width].body}; }
`;

/** Adds a stylesheet, first in <head> or last. */
const addStyle = (css: string, where: "first" | "last") => {
  const style = document.createElement("style");
  style.textContent = css;
  if (where === "first") document.head.prepend(style);
  else document.head.append(style);
  styles.push(style);
  return style;
};

/** The stylesheet whose `@layer utilities` holds the library's `.p-4`. */
const libraryUtilities = () =>
  Array.from(document.styleSheets).find((sheet) =>
    Array.from(sheet.cssRules).some(
      (rule) =>
        rule instanceof CSSLayerBlockRule &&
        rule.name === "utilities" &&
        Array.from(rule.cssRules).some(
          (r) => r instanceof CSSStyleRule && r.selectorText === ".p-4",
        ),
    ),
  );

const body = (text: string) => <p>{text}</p>;

const variants = [
  {
    name: "Accordion",
    renderIt: () =>
      render(
        <Accordion
          className="app-accordion"
          defaultExpanded={0}
          items={[
            { title: "One", body: body("Body one") },
            { title: "Two", body: body("Body two") },
          ]}
        />,
      ),
  },
  {
    name: "CustomAccordion",
    renderIt: () =>
      render(
        <CustomAccordion
          className="app-accordion"
          defaultExpanded={0}
          items={[
            { title: <span>One</span>, body: body("Body one") },
            { title: <span>Two</span>, body: body("Body two") },
          ]}
        />,
      ),
  },
];

describe.each(variants)("$name", ({ renderIt }) => {
  /** Each header button and the element holding its hook-selected body. */
  const parts = () =>
    ["One", "Two"].map((name) => {
      const button = screen.getByRole("button", { name });
      const controlled = document.getElementById(
        button.getAttribute("aria-controls") ?? "",
      );
      return { button, controlled };
    });

  /** Computed padding of each header button and of the div inside each body. */
  const paddings = () => {
    const items = parts();
    return {
      button: items.map(({ button }) => getComputedStyle(button).padding),
      body: items.map(({ controlled }) => {
        const padded = controlled?.firstElementChild as HTMLElement;
        return getComputedStyle(padded).padding;
      }),
    };
  };

  test("each item's header button and padded body carry one hook each", () => {
    const { container } = renderIt();
    const buttons = container.querySelectorAll(`.${BUTTON}`);
    const bodies = container.querySelectorAll(`.${BODY}`);
    const items = parts();
    expect(Array.from(buttons)).toEqual(items.map((p) => p.button));
    expect(bodies).toHaveLength(items.length);
    items.forEach(({ controlled }, i) => {
      // the padded div is the only child of the collapsing body element
      expect(controlled?.firstElementChild).toBe(bodies[i]);
      expect(bodies[i].textContent).toBe(i === 0 ? "Body one" : "Body two");
    });
  });

  test("control: no id repeats across items", () => {
    const { container } = renderIt();
    const ids = Array.from(container.querySelectorAll("[id]"), (el) => el.id);
    const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(repeated).toEqual([]);
  });

  describe.each([1280, 375] as const)("at %i px", (width) => {
    test("control: without app rules the component keeps its own padding", async () => {
      await page.viewport(width, 800);
      renderIt();
      expect(paddings()).toEqual({
        button: [ownPadding[width].button, ownPadding[width].button],
        body: [ownPadding[width].body, ownPadding[width].body],
      });
    });

    test("an unlayered app rule on the hooks sets both paddings", async () => {
      await page.viewport(width, 800);
      addStyle(appRules(width), "last");
      renderIt();
      expect(paddings()).toEqual({
        button: [appPadding[width].button, appPadding[width].button],
        body: [appPadding[width].body, appPadding[width].body],
      });
    });

    test("a scoped rule in @layer utilities, before the library's CSS, sets both paddings", async () => {
      await page.viewport(width, 800);
      // An app's Tailwind entry declares the layer order before any rule.
      const style = addStyle(
        `@layer theme, base, components, utilities;
         @layer utilities { ${appRules(width)} }`,
        "first",
      );
      const library = libraryUtilities()?.ownerNode;
      expect(library, "the library's utilities stylesheet").toBeTruthy();
      expect(
        style.compareDocumentPosition(library as Node) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        "the library's CSS comes after the app's",
      ).toBeTruthy();
      renderIt();
      expect(paddings()).toEqual({
        button: [appPadding[width].button, appPadding[width].button],
        body: [appPadding[width].body, appPadding[width].body],
      });
    });
  });
});
