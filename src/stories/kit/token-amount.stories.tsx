import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { TokenAmount, formatAmount } from "../../../kit/src/data";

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

/** Thousands separators, and the fraction cut at four digits, never rounding up. */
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

/** 0.5 ETH with `minFractionDigits` 4: the trailing zeros stay. */
export const FixedDigits: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "500000000000000000",
    symbol: "ETH",
    minFractionDigits: 4,
  },
  play: showsText("0.5000 ETH"),
};

/** 6 xDAI at exactly 2 digits: `minFractionDigits` and `maxFractionDigits` 2. */
export const TwoFixedDigits: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "6000000000000000000",
    symbol: "xDAI",
    minFractionDigits: 2,
    maxFractionDigits: 2,
  },
  play: showsText("6.00 xDAI"),
};

/** 1.23456 ETH at 4 digits, rounding half away from zero. */
export const RoundedHalfUp: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "1234560000000000000",
    symbol: "ETH",
    minFractionDigits: 4,
    rounding: "halfExpand",
  },
  play: showsText("1.2346 ETH"),
};

/** The same amount truncated, the default: never more than the amount. */
export const Truncated: Story = {
  args: {
    ...RoundedHalfUp.args,
    rounding: "trunc",
  },
  play: showsText("1.2345 ETH"),
};

/** 0.00004 ETH rounds to 0 at 4 digits, half up: the smallest step, not 0.0000. */
export const FixedTinyAmount: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "40000000000000",
    symbol: "ETH",
    minFractionDigits: 4,
    rounding: "halfExpand",
  },
  play: showsText("<0.0001 ETH"),
};

/** 0.00005 ETH rounds up to the step at 4 digits, half up. */
export const FixedStepRoundedUp: Story = {
  args: {
    ...FixedTinyAmount.args,
    value: "50000000000000",
  },
  play: showsText("0.0001 ETH"),
};

/** 287,936.99 PNK with no fraction digits: truncated, never more than held. */
export const NoFractionDigits: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "287936990000000000000000",
    symbol: "PNK",
    maxFractionDigits: 0,
  },
  play: showsText("287,936 PNK"),
};

const GERMAN = { groupSeparator: ".", decimalSeparator: "," };

/** German separators through `formatOptions`, as in the core BigNumberField. */
export const GermanSeparators: Story = {
  args: {
    ...NoFractionDigits.args,
    formatOptions: GERMAN,
  },
  play: showsText("287.936 PNK"),
};

export const GermanDecimals: Story = {
  args: {
    ...RoundedHalfUp.args,
    formatOptions: GERMAN,
  },
  play: showsText("1,2346 ETH"),
};

/** The smallest step is written with the chosen decimal separator. */
export const GermanTinyAmount: Story = {
  args: {
    ...FixedTinyAmount.args,
    formatOptions: GERMAN,
  },
  play: showsText("<0,0001 ETH"),
};

/** A negative amount keeps its sign, at fixed digits too. */
export const Negative: Story = {
  args: {
    ...TwoFixedDigits.args,
    value: "-1500000000000000000",
    symbol: "ETH",
  },
  play: showsText("-1.50 ETH"),
};

export const NegativeTinyAmount: Story = {
  args: {
    ...FixedTinyAmount.args,
    value: "-40000000000000",
  },
  play: showsText("-<0.0001 ETH"),
};

/** A 6-decimal token at 2 digits, rounding half up. */
export const SixDecimalsRounded: Story = {
  args: {
    ...EighteenDecimals.args,
    value: "1234567800",
    decimals: 6,
    symbol: "USDC",
    minFractionDigits: 2,
    maxFractionDigits: 2,
    rounding: "halfExpand",
  },
  play: showsText("1,234.57 USDC"),
};

/**
 * `formatAmount` outputs. The first rows hold what it returned before the display options, which must not change:
 * a negative amount truncated to zero reads "-0" there (`TokenAmount` shows it as `-<0.0001`).
 */
const FORMAT_AMOUNT: [string, () => string][] = [
  ["1.5", () => formatAmount(1500000000000000000n)],
  ["0", () => formatAmount(50000000000000n)],
  ["-0", () => formatAmount(-50000000000000n)],
  ["-1,234,567.8912", () => formatAmount(-1234567891299999999999999n)],
  ["287,936", () => formatAmount(287936990000000000000000n, 18, 0)],
  ["12,345.67", () => formatAmount(1234567n, 2, 4)],
  ["1,234,567", () => formatAmount(1234567n, 0, 4)],
  ["2.5", () => formatAmount("2500000", "6" as unknown as number, 4)],
  ["0", () => formatAmount(0n)],
  ["-1", () => formatAmount(-1000000000000000000n)],
  ["1,000,000,000", () => formatAmount(10n ** 27n, 18, 2)],
  ["1.234567", () => formatAmount(1234567n, 6, 25)],
  [
    "1,234,567.891299999999999999",
    () => formatAmount(1234567891299999999999999n, 18, Infinity),
  ],
  ["1,234,567", () => formatAmount(1234567891299999999999999n, 18, NaN)],
  ["1,234,567.89", () => formatAmount(1234567891299999999999999n, 18, 2.5)],
  [
    "1,234,567.89129999999999999",
    () => formatAmount(1234567891299999999999999n, 18, -1),
  ],
  [
    "0.5000",
    () => formatAmount(500000000000000000n, 18, 4, { minFractionDigits: 4 }),
  ],
  [
    "1.2346",
    () => formatAmount(1234560000000000000n, 18, 4, { rounding: "halfExpand" }),
  ],
  [
    "287.936,99",
    () =>
      formatAmount(287936990000000000000000n, 18, 4, { formatOptions: GERMAN }),
  ],
  ["0", () => formatAmount(40000000000000n, 18, 4, { rounding: "halfExpand" })],
];

/** `formatAmount`, the text without the component, with and without the display options. */
export const FormatAmountText: Story = {
  args: { ...EighteenDecimals.args },
  render: () => (
    <>
      {FORMAT_AMOUNT.map(([, format], i) => (
        <span key={i} data-format-amount className="block">
          {format()}
        </span>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const rows = canvasElement.querySelectorAll("[data-format-amount]");
    await expect(Array.from(rows, (row) => row.textContent)).toEqual(
      FORMAT_AMOUNT.map(([text]) => text),
    );
  },
};
