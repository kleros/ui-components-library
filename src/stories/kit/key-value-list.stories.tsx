import React from "react";
import type { Decorator, Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import Card from "../../lib/container/card";
import { KeyValueList, TokenAmount } from "../../../kit/src/data";
import { a11yExceptions } from "../a11y";
import { SECONDARY_TEXT_LIGHT } from "../a11y-defects";

// The list switches on its own width (a container query at 384 px), not the
// page's. These widths sit well clear of it on each side.
const wide: Decorator = (Story) => (
  <div className="w-[500px]">
    <Story />
  </div>
);
const narrow: Decorator = (Story) => (
  <div className="w-[300px]">
    <Story />
  </div>
);

const meta = {
  component: KeyValueList,
  title: "Kit/Data/KeyValueList",
  tags: ["autodocs"],
  // Every label is SecondaryText.
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    items: [
      { label: "Court", value: "General Court" },
      { label: "Jurors", value: "3" },
      { label: "Deadline", value: "18 Dec 2026, 14:00 UTC" },
    ],
  },
} satisfies Meta<typeof KeyValueList>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** The label (`dt`) and value (`dd`) of the row whose label is `label`. */
const getRow = (canvasElement: HTMLElement, label: string) => {
  const dt = within(canvasElement).getByText(label, { selector: "dt" });
  const dd = dt.nextElementSibling as HTMLElement;
  return { dt, dd, row: dt.parentElement as HTMLElement };
};

/** Label left and value right, on one line, at the row's two ends. */
const expectSideBySide = async (canvasElement: HTMLElement, label: string) => {
  const { dt, dd, row } = getRow(canvasElement, label);
  const dtBox = dt.getBoundingClientRect();
  const ddBox = dd.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  await expect(ddBox.top).toBe(dtBox.top);
  await expect(ddBox.left).toBeGreaterThanOrEqual(dtBox.right);
  await expect(dtBox.left).toBe(rowBox.left);
  await expect(ddBox.right).toBe(rowBox.right);
  await expect(getComputedStyle(dd).textAlign).toBe("right");
};

/** Label above value, both at the row's left edge. */
const expectStacked = async (canvasElement: HTMLElement, label: string) => {
  const { dt, dd } = getRow(canvasElement, label);
  const dtBox = dt.getBoundingClientRect();
  const ddBox = dd.getBoundingClientRect();
  await expect(ddBox.top).toBeGreaterThanOrEqual(dtBox.bottom);
  await expect(ddBox.left).toBe(dtBox.left);
  await expect(getComputedStyle(dd).textAlign).not.toBe("right");
};

/** The common use: facts in a core `Card`, wide enough for two columns. */
export const InCard: Story = {
  decorators: [wide],
  args: {
    themeUI: "light",
    backgroundUI: "light",
    items: [
      { label: "Court", value: "General Court" },
      {
        label: "Amount",
        value: <TokenAmount value="1500000000000000000" symbol="ETH" />,
      },
      { label: "Jurors", value: "3" },
    ],
  },
  render: (args) => (
    <Card fluid className="p-6">
      <KeyValueList {...args} />
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // a description list: three label and value pairs
    await expect(canvasElement.querySelector("dl")).not.toBeNull();
    await expect(canvas.getAllByRole("term")).toHaveLength(3);
    await expect(canvas.getAllByRole("definition")).toHaveLength(3);
    await expect(getRow(canvasElement, "Amount").dd).toHaveTextContent(
      "1.5 ETH",
    );
    // 500 px less the card's padding and border leaves 450 px: two columns
    await expectSideBySide(canvasElement, "Court");
    await expectSideBySide(canvasElement, "Amount");
    // one 1 px divider between two rows, none above the first or below the last
    const rows = ["Court", "Amount", "Jurors"].map((label) =>
      getComputedStyle(getRow(canvasElement, label).row),
    );
    const between = (upper: CSSStyleDeclaration, lower: CSSStyleDeclaration) =>
      parseFloat(upper.borderBottomWidth) + parseFloat(lower.borderTopWidth);
    await expect(between(rows[0], rows[1])).toBe(1);
    await expect(between(rows[1], rows[2])).toBe(1);
    await expect(rows[0].borderTopWidth).toBe("0px");
    await expect(rows[2].borderBottomWidth).toBe("0px");
  },
};

/** Narrower than 384 px: the label above the value. */
export const Narrow: Story = {
  decorators: [narrow],
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    await expectStacked(canvasElement, "Court");
    await expectStacked(canvasElement, "Deadline");
  },
};

/** The same list at 500 px: two columns. The width is the list's own. */
export const Wide: Story = {
  decorators: [wide],
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    await expectSideBySide(canvasElement, "Court");
    await expectSideBySide(canvasElement, "Deadline");
  },
};

const EVIDENCE_URI =
  "ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/evidence.json";

/** A long value without spaces wraps inside the row; the label keeps one line. */
export const LongValue: Story = {
  decorators: [wide],
  args: {
    themeUI: "light",
    backgroundUI: "light",
    items: [
      { label: "Court", value: "General Court" },
      { label: "Evidence", value: EVIDENCE_URI },
    ],
  },
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector("dl") as HTMLElement;
    const court = getRow(canvasElement, "Court");
    const evidence = getRow(canvasElement, "Evidence");
    const listBox = list.getBoundingClientRect();
    const ddBox = evidence.dd.getBoundingClientRect();
    // the value wraps onto several lines and stays inside the list
    await expect(evidence.dd).toHaveTextContent(EVIDENCE_URI);
    await expect(ddBox.right).toBeLessThanOrEqual(listBox.right);
    await expect(list.scrollWidth).toBe(list.clientWidth);
    await expect(ddBox.height).toBeGreaterThan(
      court.dd.getBoundingClientRect().height,
    );
    // the label is not squeezed: one line, as tall as a short label
    await expect(evidence.dt.getBoundingClientRect().height).toBe(
      court.dt.getBoundingClientRect().height,
    );
    await expect(evidence.dd.getBoundingClientRect().top).toBe(
      evidence.dt.getBoundingClientRect().top,
    );
  },
};

/** `hint` is a muted line under the value. */
export const WithHint: Story = {
  decorators: [wide],
  args: {
    themeUI: "light",
    backgroundUI: "light",
    items: [
      { label: "Court", value: "General Court" },
      {
        label: "Amount",
        value: <TokenAmount value="1500000000000000000" symbol="ETH" />,
        hint: "Locked in escrow",
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { dd } = getRow(canvasElement, "Amount");
    const amount = within(dd).getByText("1.5 ETH");
    const hint = canvas.getByText("Locked in escrow");
    // the hint is part of the value, on its own line under the amount
    await expect(dd).toContainElement(hint);
    await expect(hint.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      amount.getBoundingClientRect().bottom,
    );
    // smaller than the value's text
    await expect(parseFloat(getComputedStyle(hint).fontSize)).toBeLessThan(
      parseFloat(getComputedStyle(dd).fontSize),
    );
    await expectSideBySide(canvasElement, "Amount");
  },
};
