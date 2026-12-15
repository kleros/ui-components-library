import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { page } from "@vitest/browser/context";
import { parseZonedDateTime } from "@internationalized/date";

import DatePicker from "../lib/form/datepicker";

const DATE = parseZonedDateTime("2025-01-15T10:30[UTC]");

// An app narrows the popover with its own unlayered CSS, which overrides the popover's width utility.
const style = document.head.appendChild(document.createElement("style"));

const { innerWidth, innerHeight } = window;
afterEach(async () => {
  cleanup();
  await page.viewport(innerWidth, innerHeight);
});

/** Opens a DatePicker on a `viewport`-wide screen, its popover `width`px or auto wide if given, with extra `css`. */
const openPopover = async (
  time: boolean,
  width?: number | "auto",
  viewport = 600,
  height = 800,
  css = "",
) => {
  await page.viewport(viewport, height);
  const size = width === "auto" ? "auto" : `${width}px`;
  style.textContent = `.narrow-popover { ${width ? `width: ${size};` : ""} ${css} }`;
  render(
    <DatePicker
      defaultOpen
      defaultValue={DATE}
      time={time}
      popoverClassName="narrow-popover"
    />,
  );
  const dialog = await screen.findByRole("dialog");
  await Promise.all(document.getAnimations().map(({ finished }) => finished));
  return dialog.closest<HTMLElement>('[data-trigger="DatePicker"]')!;
};

/** Box of each visible control and heading in the popover, in viewport pixels. */
const contentBoxes = (popover: HTMLElement) =>
  Array.from(
    popover.querySelectorAll<HTMLElement>(
      'button, h2, [role="gridcell"], [role="spinbutton"]',
    ),
  )
    .map((element) => element.getBoundingClientRect())
    // react-aria's visually hidden buttons are 1px boxes.
    .filter(({ width, height }) => width > 1 && height > 1);

/** Every control and heading lies between the popover's borders and any scrollbar. */
const expectAllInView = (popover: HTMLElement) => {
  const left = popover.getBoundingClientRect().left + popover.clientLeft;
  const right = left + popover.clientWidth;
  for (const box of contentBoxes(popover)) {
    expect(box.left).toBeGreaterThanOrEqual(left - 0.5);
    expect(box.right).toBeLessThanOrEqual(right + 0.5);
  }
};

test.each([
  [false, 600, 330],
  [true, 600, 330],
  [false, 1280, 330],
  [true, 1280, 450],
])(
  "time %s on a %ipx screen: the popover is %ipx wide and fits the calendar",
  async (time, viewport, width) => {
    const popover = await openPopover(time, undefined, viewport);
    expect(popover.offsetWidth).toBe(width);
    expect(popover.scrollWidth).toBe(popover.clientWidth);
  },
);

// 320px is the 330px popover less a 10px vertical scrollbar, as on a short screen.
test.each([
  [false, 288],
  [false, 240],
  [true, 320],
])(
  "the calendar shrinks to fit a narrowed popover without a scrollbar, time %s, %ipx",
  async (time, width) => {
    const popover = await openPopover(time, width);
    expect(popover.scrollWidth).toBe(popover.clientWidth);
    expectAllInView(popover);
  },
);

test.each([
  [false, 200],
  [true, 288],
])(
  "a popover narrowed below the calendar scrolls sideways to all of it, time %s, %ipx",
  async (time, width) => {
    const popover = await openPopover(time, width);
    expect(popover.scrollWidth).toBeGreaterThan(popover.clientWidth);
    expect(getComputedStyle(popover).overflowX).toBe("auto");
    const boxes = contentBoxes(popover);
    const left = popover.getBoundingClientRect().left + popover.clientLeft;
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(left - 0.5);
    }
    // Scrolled to the end, the rightmost control comes fully into view.
    popover.scrollLeft = popover.scrollWidth;
    const right = left + popover.clientWidth;
    const rightmost = Math.max(
      ...contentBoxes(popover).map((box) => box.right),
    );
    expect(rightmost).toBeLessThanOrEqual(right + 0.5);
    expect(rightmost).toBeGreaterThan(right - popover.clientWidth / 2);
  },
);

// The 330px popover runs past a 320px screen, as before; the time control's end padding keeps its controls on it.
test("on a 320px screen the time control stays on the screen", async () => {
  const popover = await openPopover(true, undefined, 320, 568);
  const controls = popover.querySelectorAll<HTMLElement>(
    '[aria-label="time-selection"] button, [aria-label="time-selection"] [role="spinbutton"]',
  );
  expect(controls.length).toBe(6);
  for (const control of Array.from(controls)) {
    expect(control.getBoundingClientRect().right).toBeLessThanOrEqual(320);
  }
});

// DejaVu Sans, a common Linux default, is wider than most fonts. Without it these tests would measure a fallback font,
// so they are skipped. 320px is the popover beside a 10px scrollbar.
const context = document.createElement("canvas").getContext("2d")!;
const textWidth = (font: string) => {
  context.font = font;
  return context.measureText("10 : 30 Mo Tu We").width;
};
const hasDejaVu =
  textWidth('16px "DejaVu Sans", monospace') !== textWidth("16px monospace");
test.runIf(hasDejaVu).each([
  ["the default", undefined],
  ["a 320px", 320],
])(
  "in a wide font the calendar and time control fit %s popover",
  async (_, width) => {
    const popover = await openPopover(
      true,
      width,
      600,
      800,
      'font-family: "DejaVu Sans";',
    );
    expect(popover.scrollWidth).toBe(popover.clientWidth);
    expectAllInView(popover);
  },
);

test.each([
  [false, 600, 330],
  [true, 600, 330],
  [true, 1280, 450],
])(
  "a w-auto popover keeps its default width, time %s on a %ipx screen",
  async (time, viewport, width) => {
    const popover = await openPopover(time, "auto", viewport);
    expect(popover.offsetWidth).toBe(width);
    expect(popover.scrollWidth).toBe(popover.clientWidth);
  },
);
