import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { userEvent } from "@vitest/browser/context";

import Slider from "../lib/form/slider";

const shadow = (element: Element) => getComputedStyle(element).boxShadow;

test.each([375, 640])(
  "the slider and its labels fit a %ipx container at both ends",
  async (width) => {
    const { container } = render(
      <div style={{ width }}>
        <Slider
          aria-label="Duration"
          leftLabel="Today"
          rightLabel="Later"
          defaultValue={50}
          formatter={(value) => `${value} days`}
          callback={() => {}}
        />
      </div>,
    );
    const group = screen.getByRole("group");
    const slider = group.getBoundingClientRect();
    expect(slider.width).toBe(Math.min(width, 500));
    const bounds = (slot: string) =>
      container
        .querySelector(`[data-slot=slider-${slot}]`)!
        .getBoundingClientRect();
    const middle = bounds("label");
    expect(middle.left + middle.width / 2).toBeCloseTo(
      slider.left + slider.width / 2,
      0,
    );

    await userEvent.tab();
    for (const [key, value] of [
      ["Home", "0"],
      ["End", "100"],
    ]) {
      await userEvent.keyboard(`{${key}}`);
      expect(screen.getByRole("slider")).toHaveValue(value);
      expect(bounds("label").top).toBeGreaterThanOrEqual(slider.top);
      expect(bounds("label").width).toBeGreaterThan(0);
      for (const slot of ["thumb", "label", "left-label", "right-label"]) {
        const rect = bounds(slot);
        expect(rect.left).toBeGreaterThanOrEqual(slider.left);
        expect(rect.right).toBeLessThanOrEqual(slider.right);
      }
      expect(group.scrollWidth).toBe(group.clientWidth);
    }
  },
);

// react-aria marks keyboard focus on the thumb; real Tab presses set it.
test("the thumb glows while it has keyboard focus", async () => {
  render(
    <>
      <button>Before</button>
      <Slider
        aria-label="Amount"
        leftLabel="0"
        rightLabel="100"
        callback={() => {}}
      />
    </>,
  );
  const thumb = document.querySelector("[data-slot=slider-thumb]")!;
  expect(shadow(thumb)).toBe("none");

  await userEvent.click(screen.getByRole("button", { name: "Before" }));
  await userEvent.tab();

  expect(screen.getByRole("slider")).toHaveFocus();
  // the input glow, past the thumb's transition
  await expect.poll(() => shadow(thumb)).toMatch(/ 0px 0px 6px /);
});
