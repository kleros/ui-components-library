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

/** Asserts the bars stack top to bottom in one column, 8px apart, so they read as separate rows. */
const expectRows = async (canvasElement: HTMLElement) => {
  const [first, ...rest] = skeletonBars(canvasElement).map((bar) =>
    bar.getBoundingClientRect(),
  );
  let above = first;
  for (const bar of rest) {
    await expect(bar.top - above.bottom).toBe(8);
    await expect(bar.left).toBe(first.left);
    above = bar;
  }
};

/** `count` repeats the bar, 8px apart; `className` applies to each one. */
export const Count: Story = {
  args: {
    ...Default.args,
    count: 3,
    className: "h-8",
  },
  play: async ({ canvasElement }) => {
    await expectBars(canvasElement, 3, 32, 500);
    await expectRows(canvasElement);
  },
};

/**
 * In a flex parent that does not stretch its items, several bars keep the
 * width one bar has there: all of a start-aligned column, and what a fixed
 * sibling leaves of a row.
 */
export const CountInFlexParents: Story = {
  args: {
    ...Default.args,
    count: 3,
  },
  render: (args) => (
    <div className="flex flex-col gap-2">
      <div data-testid="column" className="flex flex-col items-start">
        <Skeleton {...args} />
      </div>
      <div data-testid="row" className="flex items-center gap-2">
        <div className="shrink-0" style={{ width: 40, height: 40 }} />
        <Skeleton {...args} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectBars(canvas.getByTestId("column"), 3, 16, 500);
    await expectRows(canvas.getByTestId("column"));
    // 500 less the 40px sibling and the row's 8px gap
    await expectBars(canvas.getByTestId("row"), 3, 16, 452);
    await expectRows(canvas.getByTestId("row"));
  },
};

/** `count` with the default size: three 16px rows, not one 48px block. */
export const CountDefaultSize: Story = {
  args: {
    ...Default.args,
    count: 3,
  },
  play: async ({ canvasElement }) => {
    await expectBars(canvasElement, 3, 16, 500);
    await expectRows(canvasElement);
  },
};
