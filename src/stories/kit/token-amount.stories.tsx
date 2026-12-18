import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { TokenAmount } from "../../../kit/src/data";

const meta = {
  component: TokenAmount,
  title: "Kit/Data/TokenAmount",
  tags: ["autodocs"],
  // The amount takes its parent's text colour, as it does in a StatCard value,
  // a KeyValueList value or a DataTable cell: here a paragraph.
  decorators: [
    (Story) => (
      <p className="text-sm">
        <Story />
      </p>
    ),
  ],
  // Args hold the base units as a decimal string, so the controls panel can
  // show and edit them. The render passes a bigint, as an app holding a wagmi
  // or viem amount does.
  render: ({ value, ...args }) => (
    <TokenAmount {...args} value={BigInt(value)} />
  ),
  args: {
    value: "1500000000000000000",
  },
} satisfies Meta<typeof TokenAmount>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** Asserts the component's whole text, and nothing else on the canvas. */
const showsText =
  (text: string): NonNullable<Story["play"]> =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByText(text);
    await expect(amount.tagName).toBe("SPAN");
    await expect(amount.parentElement?.textContent).toBe(text);
  };

/** 1.5 ETH in wei, with the default 18 decimals. */
export const EighteenDecimals: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    value: "1500000000000000000",
  },
  play: async (context) => {
    await showsText("1.5")(context);
    // digits of equal width, so amounts in a column line up
    const amount = within(context.canvasElement).getByText("1.5");
    await expect(getComputedStyle(amount).fontVariantNumeric).not.toBe(
      "normal",
    );
  },
};

export const WithSymbol: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "2500000000000000000000",
    symbol: "PNK",
  },
  play: showsText("2,500 PNK"),
};

/** 0.00005 ETH is below the fourth decimal: the smallest step, not 0. */
export const TinyAmount: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "50000000000000",
    symbol: "ETH",
  },
  play: showsText("<0.0001 ETH"),
};

/** Thousands separators, and the fraction cut at four digits, not rounded. */
export const LargeAmount: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "1234567891299999999999999",
    symbol: "ETH",
  },
  play: showsText("1,234,567.8912 ETH"),
};

/** A token with 6 decimals, such as USDC. */
export const SixDecimals: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "2500000",
    decimals: 6,
    symbol: "USDC",
  },
  play: showsText("2.5 USDC"),
};

/** Base units as a decimal string, as a subgraph returns them. */
export const StringValue: Story = {
  render: (args) => <TokenAmount {...args} />,
  args: {
    ...EighteenDecimals.args,
    value: "42000000000000000000",
  },
  play: showsText("42"),
};
