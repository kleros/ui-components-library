import React from "react";
import type { Decorator, Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Grid, type Space } from "../../../kit/src/layout";

/** The filler's look: library classes only (a class named in a story file is
 * scanned into the library's CSS). */
const FILLER = [
  "border-klerosUIComponentsStroke bg-klerosUIComponentsWhiteBackground",
  "text-klerosUIComponentsPrimaryText rounded-base border p-2 text-sm",
].join(" ");

/** A card-like filler of fixed height, so no measure depends on the fonts. */
const cards = (count: number) =>
  Array.from({ length: count }, (_, index) => (
    <div key={index} style={{ height: 80 }} className={FILLER}>
      {`Card ${index + 1}`}
    </div>
  ));

/** The row the grid fills: a fixed width, so the columns do not depend on the
 * page (the two story runners have different page widths). */
const inARow = (width: number): Decorator => {
  const Row: Decorator = (Story) => (
    <div style={{ width }}>
      <Story />
    </div>
  );
  return Row;
};

const SPACES: Space[] = [0, 0.5, 1, 2, 3, 4, 6, 8, 12, 16];

const meta = {
  component: Grid,
  title: "Kit/Layout/Grid",
  tags: ["autodocs"],
  argTypes: {
    gap: { options: SPACES, control: { type: "select" } },
    minItemWidth: { control: { type: "number" } },
  },
} satisfies Meta<typeof Grid>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const box = (element: Element) => element.getBoundingClientRect();

const findCards = (canvasElement: HTMLElement, count: number) => {
  const canvas = within(canvasElement);
  const found = Array.from({ length: count }, (_, index) =>
    canvas.getByText(`Card ${index + 1}`),
  );
  return { found, grid: box(found[0].parentElement as HTMLElement) };
};

/** The doc's numbers: 4 items of `minItemWidth={200}` in a 1120 px row are
 * 268 px each. Five columns fit, but the items share the row: no empty
 * column is left at its end. */
export const FourItemsInAWideRow: Story = {
  decorators: [inARow(1120)],
  args: {
    themeUI: "light",
    backgroundUI: "light",
    minItemWidth: 200,
    children: cards(4),
  },
  play: async ({ canvasElement }) => {
    const { found, grid } = findCards(canvasElement, 4);
    await expect(grid.width).toBe(1120);
    for (const [index, card] of found.entries()) {
      await expect(box(card).width).toBe(268);
      await expect(box(card).top).toBe(grid.top);
      await expect(box(card).left - grid.left).toBe(index * (268 + 16));
    }
    await expect(box(found[3]).right).toBe(grid.right);
  },
};

/** More items than fit wrap at the same column width; the last row is part
 * full. Default `minItemWidth` (240): four columns of 268 px in 1120 px. */
export const ManyItems: Story = {
  decorators: [inARow(1120)],
  args: {
    ...FourItemsInAWideRow.args,
    minItemWidth: undefined,
    children: cards(6),
  },
  play: async ({ canvasElement }) => {
    const { found, grid } = findCards(canvasElement, 6);
    await expect(grid.width).toBe(1120);
    for (const card of found) await expect(box(card).width).toBe(268);
    // first row: cards 1 to 4
    for (const card of found.slice(0, 4))
      await expect(box(card).top).toBe(grid.top);
    // second row: cards 5 and 6, in the first two columns, 16 px lower
    await expect(box(found[4]).top - box(found[0]).bottom).toBe(16);
    await expect(box(found[5]).top).toBe(box(found[4]).top);
    await expect(box(found[4]).left).toBe(box(found[0]).left);
    await expect(box(found[5]).left).toBe(box(found[1]).left);
    await expect(grid.bottom).toBe(box(found[5]).bottom);
  },
};

/** One item alone takes half the row, the width it has beside a second item,
 * not the whole of a wide row: (1120 - 16) / 2 = 552 px. */
export const OneItemAlone: Story = {
  decorators: [inARow(1120)],
  args: {
    ...FourItemsInAWideRow.args,
    children: cards(1),
  },
  play: async ({ canvasElement }) => {
    const { found, grid } = findCards(canvasElement, 1);
    await expect(grid.width).toBe(1120);
    await expect(box(found[0]).width).toBe(552);
    await expect(box(found[0]).left).toBe(grid.left);
  },
};

/** Where two columns do not fit (a phone), one item takes the whole row. */
export const OneItemInANarrowRow: Story = {
  decorators: [inARow(300)],
  args: {
    ...FourItemsInAWideRow.args,
    minItemWidth: undefined,
    children: cards(1),
  },
  play: async ({ canvasElement }) => {
    const { found, grid } = findCards(canvasElement, 1);
    await expect(grid.width).toBe(300);
    await expect(box(found[0]).left).toBe(grid.left);
    await expect(box(found[0]).width).toBe(300);
  },
};
