import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Stack, type Space } from "../../../kit/src/layout";

/** Every gap step the kit allows, smallest first. */
const SPACES: Space[] = [0, 0.5, 1, 2, 3, 4, 6, 8, 12, 16];

/** The filler's look: library classes only (a class named in a story file is
 * scanned into the library's CSS). */
const FILLER = [
  "border-klerosUIComponentsStroke bg-klerosUIComponentsWhiteBackground",
  "text-klerosUIComponentsPrimaryText rounded-base border px-2 text-sm",
].join(" ");

/** A filler block of fixed height (and width, when given), so no measure
 * depends on the fonts. */
const Block = ({ label, width }: { label: string; width?: number }) => (
  <div style={{ width, height: 32 }} className={FILLER}>
    {label}
  </div>
);

const meta = {
  component: Stack,
  title: "Kit/Layout/Stack",
  tags: ["autodocs"],
  argTypes: {
    gap: { options: SPACES, control: { type: "select" } },
    align: {
      options: ["start", "center", "end", "stretch", "baseline"],
      control: { type: "radio" },
    },
  },
  args: {
    // A fixed width: the preview sizes a block to its content.
    className: "w-[300px]",
    children: [
      <Block key="header" label="Header" />,
      <Block key="body" label="Body" />,
      <Block key="footer" label="Footer" />,
    ],
  },
} satisfies Meta<typeof Stack>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const box = (element: Element) => element.getBoundingClientRect();

/** Default gap (step 4, 16 px) and alignment (stretch). */
export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const items = ["Header", "Body", "Footer"].map((text) =>
      canvas.getByText(text),
    );
    const stack = box(items[0].parentElement as HTMLElement);
    await expect(stack.width).toBe(300);
    // one column, in source order, 16 px apart
    await expect(box(items[0]).top).toBe(stack.top);
    await expect(box(items[1]).top - box(items[0]).bottom).toBe(16);
    await expect(box(items[2]).top - box(items[1]).bottom).toBe(16);
    await expect(box(items[2]).bottom).toBe(stack.bottom);
    // stretch: every child takes the column's width
    for (const item of items) {
      await expect(box(item).left).toBe(stack.left);
      await expect(box(item).width).toBe(300);
    }
  },
};

/** Each gap step, as a column: the measured gap is the step times 4 px. */
export const Gaps: Story = {
  args: {
    ...Default.args,
  },
  render: (args) => (
    <div className="flex items-start gap-4">
      {SPACES.map((gap) => (
        <Stack key={gap} {...args} gap={gap} className="w-20">
          <Block label={`gap ${gap}`} />
          <Block label={`${gap * 4}px`} />
        </Stack>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const gap of SPACES) {
      const first = canvas.getByText(`gap ${gap}`);
      const second = canvas.getByText(`${gap * 4}px`);
      await expect(second.previousElementSibling).toBe(first);
      await expect(box(second).top - box(first).bottom, `gap={${gap}}`).toBe(
        gap * 4,
      );
    }
  },
};

const WIDTHS = [80, 200, 240];

/** Children of their own widths, placed by `align` in a 300 px column. */
const alignPlay =
  (offset: (width: number) => number): Story["play"] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const items = ["Short", "Medium", "Long"].map((text) =>
      canvas.getByText(text),
    );
    const stack = box(items[0].parentElement as HTMLElement);
    await expect(stack.width).toBe(300);
    for (const [index, item] of items.entries()) {
      // not stretched: each keeps its own width
      await expect(box(item).width).toBe(WIDTHS[index]);
      await expect(box(item).left - stack.left).toBe(offset(WIDTHS[index]));
    }
  };

const ofOwnWidths = [
  <Block key="short" label="Short" width={WIDTHS[0]} />,
  <Block key="medium" label="Medium" width={WIDTHS[1]} />,
  <Block key="long" label="Long" width={WIDTHS[2]} />,
];

export const AlignStart: Story = {
  args: {
    ...Default.args,
    align: "start",
    children: ofOwnWidths,
  },
  play: alignPlay(() => 0),
};

export const AlignCenter: Story = {
  args: {
    ...AlignStart.args,
    align: "center",
  },
  play: alignPlay((width) => (300 - width) / 2),
};

export const AlignEnd: Story = {
  args: {
    ...AlignStart.args,
    align: "end",
  },
  play: alignPlay((width) => 300 - width),
};
