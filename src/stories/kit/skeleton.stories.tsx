import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, isInaccessible, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Skeleton } from "../../../kit/src/feedback";

const meta = {
  component: Skeleton,
  title: "Kit/Feedback/Skeleton",
  tags: ["autodocs"],
  // A bar fills its container's width unless its className sets one.
  decorators: [
    (Story) => (
      <div className="w-[500px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

// Found by structure, not by class: a class named in a story file is scanned
// into the library's CSS.
const skeletonBars = (canvasElement: HTMLElement) =>
  Array.from(
    canvasElement.querySelectorAll<HTMLElement>('div[aria-hidden="true"]'),
  );

/** A theme colour as the browser computes it, in the current theme. */
const themeColour = (name: string) => {
  const probe = document.createElement("span");
  probe.style.color = `var(--klerosUIComponents${name})`;
  document.body.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
};

/** Asserts each bar is a pulsing bar with the base radius, in the skeleton fill, of `height` x `width`. */
const expectBars = async (
  canvasElement: HTMLElement,
  count: number,
  height: number,
  width: number,
) => {
  const canvas = within(canvasElement);
  const bars = skeletonBars(canvasElement);
  await expect(bars).toHaveLength(count);
  for (const bar of bars) {
    // hidden from screen readers: nothing to read, nothing to reach
    await expect(bar).toHaveAttribute("aria-hidden", "true");
    await expect(isInaccessible(bar)).toBe(true);
    const style = getComputedStyle(bar);
    await expect(style.animationName).toBe("pulse");
    await expect(style.animationIterationCount).toBe("infinite");
    await expect(style.backgroundColor).toBe(themeColour("SkeletonBackground"));
    await expect(style.borderTopLeftRadius).toBe("3px");
    const box = bar.getBoundingClientRect();
    await expect(box.height).toBe(height);
    await expect(box.width).toBe(width);
  }
  await expect(canvas.queryByRole("status")).toBeNull();
  await expect(canvasElement.textContent).toBe("");
};

/** One bar, 16px high and as wide as its container. */
export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    await expectBars(canvasElement, 1, 16, 500);
  },
};

/** Size classes in `className` replace the default height and width. */
export const Sized: Story = {
  args: {
    ...Default.args,
    className: "h-6 w-60",
  },
  play: async ({ canvasElement }) => {
    await expectBars(canvasElement, 1, 24, 240);
  },
};

/** `count` repeats the bar; `className` applies to each one. */
export const Count: Story = {
  args: {
    ...Default.args,
    count: 3,
    className: "h-8",
  },
  play: async ({ canvasElement }) => {
    await expectBars(canvasElement, 3, 32, 500);
    const [first, second, third] = skeletonBars(canvasElement).map((bar) =>
      bar.getBoundingClientRect(),
    );
    // stacked, top to bottom, in one column
    await expect(second.top).toBeGreaterThanOrEqual(first.bottom);
    await expect(third.top).toBeGreaterThanOrEqual(second.bottom);
    await expect(second.left).toBe(first.left);
    await expect(third.left).toBe(first.left);
  },
};
