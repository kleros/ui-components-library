import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Inline, type Space } from "../../../kit/src/layout";
import { Button } from "../../lib";
import { a11yExceptions } from "../a11y";
import { WHITE_ON_BLUE_LIGHT } from "../a11y-defects";

/** The filler's look: library classes only (a class named in a story file is
 * scanned into the library's CSS). */
const FILLER = [
  "border-klerosUIComponentsStroke bg-klerosUIComponentsWhiteBackground",
  "text-klerosUIComponentsPrimaryText rounded-base border px-2 text-sm",
].join(" ");

/** A filler block of fixed size, so no measure depends on the fonts. */
const Block = ({
  label,
  width = 80,
  height = 32,
}: {
  label: string;
  width?: number;
  height?: number;
}) => (
  <div style={{ width, height }} className={FILLER}>
    {label}
  </div>
);

const SPACES: Space[] = [0, 0.5, 1, 2, 3, 4, 6, 8, 12, 16];

const meta = {
  component: Inline,
  title: "Kit/Layout/Inline",
  tags: ["autodocs"],
  argTypes: {
    gap: { options: SPACES, control: { type: "select" } },
    align: {
      options: ["start", "center", "end", "stretch", "baseline"],
      control: { type: "radio" },
    },
    justify: {
      options: ["start", "center", "end", "between"],
      control: { type: "radio" },
    },
  },
  args: {
    // A fixed width: the preview sizes a block to its content.
    className: "w-[500px]",
    // the middle one is taller, to show the cross-axis alignment
    children: [
      <Block key="cases" label="Cases" />,
      <Block key="jurors" label="Jurors" height={48} />,
      <Block key="courts" label="Courts" />,
    ],
  },
} satisfies Meta<typeof Inline>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const box = (element: Element) => element.getBoundingClientRect();

const rowItems = (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const items = ["Cases", "Jurors", "Courts"].map((text) =>
    canvas.getByText(text),
  );
  return { items, row: box(items[0].parentElement as HTMLElement) };
};

/** Default gap (step 2, 8 px), centred on the cross axis, packed at the start. */
export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const { items, row } = rowItems(canvasElement);
    await expect(row.width).toBe(500);
    // one row, in source order, 8 px apart, from the left edge
    await expect(box(items[0]).left).toBe(row.left);
    await expect(box(items[1]).left - box(items[0]).right).toBe(8);
    await expect(box(items[2]).left - box(items[1]).right).toBe(8);
    // the row is as tall as its tallest child; the others are centred on it
    await expect(row.height).toBe(48);
    await expect(box(items[1]).top).toBe(row.top);
    await expect(box(items[0]).top - row.top).toBe(8);
    await expect(box(items[2]).top - row.top).toBe(8);
  },
};

export const AlignStart: Story = {
  args: {
    ...Default.args,
    align: "start",
  },
  play: async ({ canvasElement }) => {
    const { items, row } = rowItems(canvasElement);
    for (const item of items) await expect(box(item).top).toBe(row.top);
    await expect(box(items[0]).height).toBe(32);
    await expect(box(items[1]).height).toBe(48);
  },
};

/** A heading and its action at the two ends of the row, as in the doc. */
export const JustifyBetween: Story = {
  // The core Button's white text on blue.
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    ...Default.args,
    justify: "between",
    children: [
      <h2 key="title">Active cases</h2>,
      <Button key="add" text="Add" small />,
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole("heading", {
      level: 2,
      name: "Active cases",
    });
    const button = canvas.getByRole("button", { name: "Add" });
    const row = box(heading.parentElement as HTMLElement);
    await expect(row.width).toBe(500);
    await expect(box(heading).left).toBe(row.left);
    await expect(box(button).right).toBe(row.right);
    // the same row, centred on each other
    const middle = (rect: DOMRect) => rect.top + rect.height / 2;
    await expect(middle(box(button))).toBeCloseTo(middle(box(heading)), 1);
  },
};

const TAGS = ["Tag 1", "Tag 2", "Tag 3", "Tag 4", "Tag 5"];

/** A 200 px row holds two 80 px tags at gap step 4 (16 px): the rest wrap. */
export const Wrapping: Story = {
  args: {
    ...Default.args,
    className: "w-[200px]",
    gap: 4,
    children: TAGS.map((tag) => <Block key={tag} label={tag} />),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tags = TAGS.map((tag) => canvas.getByText(tag));
    const row = box(tags[0].parentElement as HTMLElement);
    await expect(row.width).toBe(200);
    // two per row, 16 px apart, each row starting at the left edge
    for (const first of [0, 2, 4]) {
      await expect(box(tags[first]).left).toBe(row.left);
    }
    await expect(box(tags[1]).left - box(tags[0]).right).toBe(16);
    await expect(box(tags[1]).top).toBe(box(tags[0]).top);
    await expect(box(tags[3]).top).toBe(box(tags[2]).top);
    // the second and third rows sit 16 px under the one above
    await expect(box(tags[2]).top - box(tags[0]).bottom).toBe(16);
    await expect(box(tags[4]).top - box(tags[2]).bottom).toBe(16);
    await expect(row.height).toBe(3 * 32 + 2 * 16);
    // nothing sticks out of the row
    for (const tag of tags)
      await expect(box(tag).right).toBeLessThanOrEqual(row.right);
  },
};
