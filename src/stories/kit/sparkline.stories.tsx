import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Sparkline } from "../../../kit/src/chart";
import { A11yException, a11yExceptions } from "../a11y";

// The chart's default height in px, and the gap it keeps above its highest
// point and below its lowest (PAD in kit/src/chart.tsx). The svg is as tall
// in px as its viewBox, so its vertical units are px; across, it is 100 wide.
const HEIGHT = 64;
const PAD = 5;
const BOTTOM = HEIGHT - PAD;

// Value in escrow by day: first 1,350, last 1,720, low 1,200, high 1,900.
const ESCROW = [1350, 1200, 1280, 1500, 1900, 1650, 1720];

// The labels' text sits in spans inside the SecondaryText row, which
// SECONDARY_TEXT_LIGHT's selector (the coloured element itself) does not match.
const LABEL_TEXT_CONTRAST = a11yExceptions({
  rule: "color-contrast",
  selector: ".text-klerosUIComponentsSecondaryText > span",
  reason:
    "Library defect: the start and end labels inherit SecondaryText #999999, 2.7-2.8:1 on the light backgrounds.",
  source: "src/styles/theme.css:12",
  themes: ["light"],
} satisfies A11yException);

const meta = {
  component: Sparkline,
  title: "Kit/Chart/Sparkline",
  tags: ["autodocs"],
  // It fills the width of its container.
  decorators: [
    (Story) => (
      <div className="w-[300px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Sparkline>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/**
 * The chart's parts, found by role and structure (a class named in a story
 * file is scanned into the library's CSS): the svg by its spoken summary, the
 * box it sits in, the filled area, the line (the path with a stroke width)
 * and the dot (the box's aria-hidden span).
 */
const chartParts = (canvasElement: HTMLElement, name: string) => {
  const svg = within(canvasElement).getByRole("img", { name });
  const box = svg.parentElement as HTMLElement;
  return {
    svg,
    box,
    paths: svg.querySelectorAll("path"),
    area: svg.querySelector<SVGPathElement>("path:not([stroke-width])"),
    line: svg.querySelector<SVGPathElement>("path[stroke-width]"),
    dot: box.querySelector<HTMLElement>(':scope > span[aria-hidden="true"]'),
  };
};

type ChartParts = ReturnType<typeof chartParts>;

/** Asserts the 8px dot is centred on the right end of the chart, `y` px from its top. */
const expectDot = async ({ box, dot }: ChartParts, y: number) => {
  await expect(dot).not.toBeNull();
  const chart = box.getBoundingClientRect();
  const rect = (dot as HTMLElement).getBoundingClientRect();
  await expect(rect.width).toBe(8);
  await expect(rect.height).toBe(8);
  await expect(rect.left + rect.width / 2).toBeCloseTo(chart.right, 1);
  await expect(rect.top + rect.height / 2).toBeCloseTo(chart.top + y, 1);
  await expect(getComputedStyle(dot as HTMLElement).backgroundColor).not.toBe(
    "rgba(0, 0, 0, 0)",
  );
};

/**
 * Asserts a drawn series: the chart is 64px tall, the line runs from the left
 * end to the right end between `top` and `bottom` (px from the chart's top),
 * the area fills from the line down to the base, and the dot sits at `dotY`.
 */
const expectDrawn = async (
  parts: ChartParts,
  { top, bottom, dotY }: { top: number; bottom: number; dotY: number },
) => {
  const { svg, paths, area, line } = parts;
  await expect(svg.getBoundingClientRect().height).toBe(HEIGHT);
  await expect(paths).toHaveLength(2);
  await expect(line).not.toBeNull();
  await expect(area).not.toBeNull();

  const lineBox = (line as SVGPathElement).getBBox();
  await expect(lineBox.x).toBeCloseTo(0, 1);
  await expect(lineBox.x + lineBox.width).toBeCloseTo(100, 1);
  await expect(lineBox.y).toBeCloseTo(top, 1);
  await expect(lineBox.y + lineBox.height).toBeCloseTo(bottom, 1);
  // a coloured stroke and no fill
  const lineStyle = getComputedStyle(line as SVGPathElement);
  await expect(lineStyle.stroke).not.toBe("none");
  await expect(lineStyle.fill).toBe("none");

  const areaBox = (area as SVGPathElement).getBBox();
  await expect(areaBox.y).toBeCloseTo(top, 1);
  await expect(areaBox.y + areaBox.height).toBeCloseTo(BOTTOM, 1);
  // tinted, not the default black of an unstyled svg path
  const areaFill = getComputedStyle(area as SVGPathElement).fill;
  await expect(areaFill).not.toBe("none");
  await expect(areaFill).not.toBe("rgb(0, 0, 0)");

  await expectDot(parts, dotY);
};

export const WithLabels: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    themeUI: "light",
    backgroundUI: "light",
    values: ESCROW,
    label: "Value in escrow",
    startLabel: "1 Oct",
    endLabel: "Today",
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const parts = chartParts(
      canvasElement,
      "Value in escrow: 1,350 (1 Oct) to 1,720 (Today), low 1,200, high 1,900",
    );

    await step("area, line and dot on a scale from zero", async () => {
      // high 1,900 at the top; low 1,200 at 5 + 700 / 1900 * 54 = 24.89;
      // last 1,720 at 5 + 180 / 1900 * 54 = 10.12
      await expectDrawn(parts, { top: PAD, bottom: 24.89, dotY: 10.12 });
    });

    await step("the labels sit under the two ends", async () => {
      const start = canvas.getByText("1 Oct");
      const end = canvas.getByText("Today");
      const row = start.parentElement as HTMLElement;
      await expect(end.parentElement).toBe(row);
      // the summary already names them
      await expect(row).toHaveAttribute("aria-hidden", "true");
      const chart = parts.box.getBoundingClientRect();
      await expect(start.getBoundingClientRect().left).toBeCloseTo(
        chart.left,
        1,
      );
      await expect(end.getBoundingClientRect().right).toBeCloseTo(
        chart.right,
        1,
      );
      await expect(row.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        chart.bottom,
      );
    });
  },
};

export const Empty: Story = {
  args: {
    ...WithLabels.args,
    values: [],
    startLabel: undefined,
    endLabel: undefined,
  },
  play: async ({ canvasElement }) => {
    const { svg, paths, dot } = chartParts(
      canvasElement,
      "Value in escrow: no data",
    );
    // keeps its height, so the page does not jump when the data arrives
    await expect(svg.getBoundingClientRect().height).toBe(HEIGHT);
    await expect(paths).toHaveLength(0);
    await expect(dot).toBeNull();
    // no labels given, no labels row
    await expect(
      canvasElement.querySelector('div[aria-hidden="true"]'),
    ).toBeNull();
  },
};

export const OnePoint: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    ...WithLabels.args,
    values: [42],
    label: "Jurors drawn",
    startLabel: undefined,
  },
  play: async ({ canvasElement }) => {
    const parts = chartParts(canvasElement, "Jurors drawn: 42 (Today)");
    await expect(parts.svg.getBoundingClientRect().height).toBe(HEIGHT);
    // no line or area for a single point, only the dot, at the top right
    await expect(parts.paths).toHaveLength(0);
    await expectDot(parts, PAD);
    await expect(within(canvasElement).getByText("Today")).toBeVisible();
  },
};

/** All zeros: the line lies on the zero line at the bottom. */
export const Flat: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    ...WithLabels.args,
    values: [0, 0, 0, 0, 0],
    label: "Disputes opened",
    startLabel: "Mon",
    endLabel: "Fri",
  },
  play: async ({ canvasElement }) => {
    const parts = chartParts(
      canvasElement,
      "Disputes opened: 0 (Mon) to 0 (Fri), low 0, high 0",
    );
    await expectDrawn(parts, { top: BOTTOM, bottom: BOTTOM, dotY: BOTTOM });
  },
};

/** A price far from zero: the scale spans the series' own range. */
export const NotZeroBased: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    ...WithLabels.args,
    values: [3185, 3120, 3240, 3302, 3210, 3260],
    label: "ETH price",
    startLabel: "Mon",
    endLabel: "Sat",
    zeroBased: false,
  },
  play: async ({ canvasElement }) => {
    const parts = chartParts(
      canvasElement,
      "ETH price: 3,185 (Mon) to 3,260 (Sat), low 3,120, high 3,302",
    );
    // From zero the line would only span 5 to 7.98. Here low 3,120 is at the
    // bottom, high 3,302 at the top, last 3,260 at 5 + 42 / 182 * 54 = 17.46.
    await expectDrawn(parts, { top: PAD, bottom: BOTTOM, dotY: 17.46 });
  },
};

/** A flat series off zero, on its own range: the line runs through the middle. */
export const FlatNotZeroBased: Story = {
  args: {
    ...NotZeroBased.args,
    values: [3200, 3200, 3200, 3200],
    startLabel: undefined,
    endLabel: undefined,
  },
  play: async ({ canvasElement }) => {
    const parts = chartParts(
      canvasElement,
      "ETH price: 3,200 to 3,200, low 3,200, high 3,200",
    );
    await expectDrawn(parts, { top: 32, bottom: 32, dotY: 32 });
  },
};

/**
 * Days with no value (not finite numbers) are skipped. The first is missing,
 * so the summary does not name `startLabel`; the last is there, so it names
 * `endLabel`.
 */
export const MissingValues: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    ...WithLabels.args,
    values: [Number.NaN, 1350, 1200, Number.NaN, 1500, 1720],
  },
  play: async ({ canvasElement }) => {
    const parts = chartParts(
      canvasElement,
      "Value in escrow: 1,350 to 1,720 (Today), low 1,200, high 1,720",
    );
    // four points, still the full width; low 1,200 at 5 + 520 / 1720 * 54
    await expectDrawn(parts, { top: PAD, bottom: 21.33, dotY: PAD });
    // one unbroken line through the four points
    await expect(parts.line?.getAttribute("d")?.match(/[ML]/g)).toEqual([
      "M",
      "L",
      "L",
      "L",
    ]);
  },
};

export const OwnFormat: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    ...WithLabels.args,
    values: [1350, 1200, 1900, 1720],
    startLabel: "30 Sep",
    formatValue: (v: number) => `$${v.toLocaleString("en-US")}`,
  },
  play: async ({ canvasElement }) => {
    const { svg } = chartParts(
      canvasElement,
      "Value in escrow: $1,350 (30 Sep) to $1,720 (Today), low $1,200, high $1,900",
    );
    await expect(svg).toBeVisible();
  },
};

/** The default format keeps three significant digits below 1. */
export const SmallAmounts: Story = {
  args: {
    ...WithLabels.args,
    values: [0.00005, 0.000123456, 0.0000837],
    label: "Fee in ETH",
    startLabel: undefined,
    endLabel: undefined,
  },
  play: async ({ canvasElement }) => {
    const { svg } = chartParts(
      canvasElement,
      "Fee in ETH: 0.00005 to 0.0000837, low 0.00005, high 0.000123",
    );
    await expect(svg).toBeVisible();
  },
};

/**
 * `aria-label` replaces the summary, and the labels are then read as text
 * under the chart.
 */
export const OwnName: Story = {
  parameters: LABEL_TEXT_CONTRAST,
  args: {
    ...WithLabels.args,
    "aria-label": "Value in escrow, up 27% this week",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const parts = chartParts(
      canvasElement,
      "Value in escrow, up 27% this week",
    );
    await expectDot(parts, 10.12);
    const row = canvas.getByText("1 Oct").parentElement as HTMLElement;
    await expect(row).not.toHaveAttribute("aria-hidden");
    await expect(canvas.getByText("Today")).toBeVisible();
  },
};
