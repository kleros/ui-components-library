import React from "react";
import { render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { Card, CustomRadio, Radio, RadioIndicator } from "../lib";

afterEach(() => {
  document.documentElement.classList.remove("dark");
});

/** The dot is the indicator's `::after`. */
const dot = (indicator: Element) => {
  const s = getComputedStyle(indicator, "::after");
  return { display: s.display, color: s.backgroundColor };
};

/** The indicator inside the option labelled `name`. */
const indicatorOf = (scope: HTMLElement, name: string) => {
  const input = Array.from(scope.querySelectorAll("input")).find(
    (el) => el.closest("label")?.textContent === name,
  )!;
  return {
    checked: input.checked,
    disabled: input.disabled,
    indicator: input.closest("label")!.querySelector("span[aria-hidden]")!,
  };
};

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const customItems = (options: { value: string; label: string }[]) =>
  options.map(({ value, label }) => ({
    value,
    content: (state: Parameters<typeof RadioIndicator>[0]) => (
      <span className="flex items-center gap-2 text-base">
        <RadioIndicator {...state} small />
        {label}
      </span>
    ),
  }));

it.each(["light", "dark"])(
  "a disabled, selected radio keeps its dot, dimmed (%s theme)",
  (theme) => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    const { getByTestId } = render(
      <div>
        <span data-testid="enabled">
          <RadioIndicator isSelected />
        </span>
        <span data-testid="disabled">
          <RadioIndicator isSelected isDisabled />
        </span>
        <span data-testid="disabled-small">
          <RadioIndicator isSelected isDisabled small />
        </span>
        <div data-testid="radio">
          <Radio
            aria-label="Ruling (Radio, locked)"
            isDisabled
            defaultValue="yes"
            options={YES_NO}
          />
        </div>
        {/* A locked ballot: CustomRadio isDisabled with RadioIndicator {...state}. */}
        <div data-testid="custom">
          <CustomRadio
            aria-label="Ruling (CustomRadio, locked)"
            isDisabled
            defaultValue="yes"
            items={customItems(YES_NO)}
          />
        </div>
      </div>,
    );
    const bare = (id: string) =>
      getByTestId(id).querySelector("span[aria-hidden]")!;
    const radio = getByTestId("radio");
    const custom = getByTestId("custom");
    const enabled = dot(bare("enabled"));

    // Each option is in the state the case names: selected and disabled.
    expect(
      [radio, custom].map((g) => {
        const { checked, disabled } = indicatorOf(g, "Yes");
        return { checked, disabled };
      }),
    ).toEqual([
      { checked: true, disabled: true },
      { checked: true, disabled: true },
    ]);
    expect(enabled.display).toBe("block");

    const selected = {
      bare: dot(bare("disabled")),
      small: dot(bare("disabled-small")),
      radio: dot(indicatorOf(radio, "Yes").indicator),
      custom: dot(indicatorOf(custom, "Yes").indicator),
    };
    // Shown, in a colour other than the enabled dot's.
    for (const d of Object.values(selected)) {
      expect(d.display).toBe("block");
      expect(d.color).not.toBe(enabled.color);
    }
    // The disabled options that are not selected still show no dot.
    expect([
      dot(indicatorOf(radio, "No").indicator).display,
      dot(indicatorOf(custom, "No").indicator).display,
    ]).toEqual(["none", "none"]);
  },
);

/** The pilot's "Case language" options (claude-jury-box HomeScreen). */
const PILOT = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "all", label: "Both" },
];
/** A ballot's long, multi-word options. */
const LONG = [
  { value: "refuse", label: "Refuse to arbitrate" },
  { value: "yes", label: "Yes, the claim holds" },
  { value: "no", label: "No, the claim fails" },
];

/** Lines the text of `el` takes. */
const lines = (el: Element) => {
  const tops = new Set<number>();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of Array.from(range.getClientRects()))
      tops.add(Math.round(r.top));
  }
  return tops.size;
};

/** Options that end past the card's content box, or fold onto more than one line. */
const misplaced = (frame: HTMLElement) => {
  const card = frame.firstElementChild as HTMLElement;
  const cs = getComputedStyle(card);
  const contentRight =
    card.getBoundingClientRect().right -
    parseFloat(cs.borderRightWidth) -
    parseFloat(cs.paddingRight);
  return Array.from(card.querySelectorAll("label")).flatMap((label) => {
    const past = Math.round(label.getBoundingClientRect().right - contentRight);
    const n = lines(label);
    return [
      ...(past > 0 ? [`"${label.textContent}": ${past}px past the card`] : []),
      ...(n > 1 ? [`"${label.textContent}": ${n} lines`] : []),
    ];
  });
};

/** A 390 px phone: a px-4 page gutter, then a fluid Card with p-4 (324 px of content). */
const Phone390 = ({ children }: { children: React.ReactNode }) => (
  <div className="box-border px-4" style={{ width: 390 }}>
    <Card fluid className="p-4">
      {children}
    </Card>
  </div>
);

it("horizontal Radio and CustomRadio groups wrap whole options inside a 390 px card", () => {
  const cases = {
    "Radio small, pilot": (
      <Radio
        small
        groupLabel="Case language"
        orientation="horizontal"
        options={PILOT}
        defaultValue="en"
      />
    ),
    "Radio small, long": (
      <Radio
        small
        groupLabel="Your ruling"
        orientation="horizontal"
        options={LONG}
        defaultValue="yes"
      />
    ),
    "Radio, long": (
      <Radio
        groupLabel="Your ruling"
        orientation="horizontal"
        options={LONG}
        defaultValue="yes"
      />
    ),
    "CustomRadio, pilot": (
      <CustomRadio
        groupLabel="Case language"
        orientation="horizontal"
        items={customItems(PILOT)}
        defaultValue="en"
      />
    ),
    "CustomRadio, long": (
      <CustomRadio
        groupLabel="Your ruling"
        orientation="horizontal"
        items={customItems(LONG)}
        defaultValue="yes"
      />
    ),
  };
  const result = Object.fromEntries(
    Object.entries(cases).map(([name, group]) => {
      const { container, unmount } = render(<Phone390>{group}</Phone390>);
      const found = misplaced(container.firstElementChild as HTMLElement);
      unmount();
      return [name, found];
    }),
  );

  expect(result).toEqual(
    Object.fromEntries(Object.keys(cases).map((name) => [name, []])),
  );
});
