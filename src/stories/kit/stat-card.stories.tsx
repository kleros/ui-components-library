import React from "react";
import type { Decorator, Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { StatCard } from "../../../kit/src/data";
import { Grid } from "../../../kit/src/layout";
import { a11yExceptions } from "../a11y";
import { SECONDARY_TEXT_LIGHT } from "../a11y-defects";

/** The card fills its container's width, as a tile in a stat row does. */
const tileWidth: Decorator = (Story) => (
  <div className="w-[300px]">
    <Story />
  </div>
);

const caseIcon = (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="fill-klerosUIComponentsPrimaryBlue size-8 shrink-0"
  >
    <circle cx="12" cy="12" r="10" />
  </svg>
);

const meta = {
  component: StatCard,
  title: "Kit/Data/StatCard",
  tags: ["autodocs"],
  // The label (and the hint) is SecondaryText on the card's white fill.
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    label: "Active cases",
    value: 42,
  },
} satisfies Meta<typeof StatCard>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** The card is the one element with the label's text in it at the top. */
const getCard = (canvasElement: HTMLElement, label: string) =>
  within(canvasElement).getByText(label).parentElement
    ?.parentElement as HTMLElement;

// Found by structure, not by class: a class named in a story file is scanned
// into the library's CSS.
const skeletonBars = (canvasElement: HTMLElement) =>
  Array.from(
    canvasElement.querySelectorAll<HTMLElement>('div[aria-hidden="true"]'),
  );

export const Default: Story = {
  decorators: [tileWidth],
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Active cases")).toBeVisible();
    await expect(canvas.getByText("42")).toBeVisible();
    await expect(skeletonBars(canvasElement)).toHaveLength(0);
    // the core Card's fixed 328 x 200 is reset: it fills the 300 px tile and
    // is as tall as its content
    const box = getCard(canvasElement, "Active cases").getBoundingClientRect();
    await expect(box.width).toBe(300);
    await expect(box.height).toBeLessThan(200);
  },
};

export const WithHint: Story = {
  decorators: [tileWidth],
  args: {
    ...Default.args,
    hint: "+12 this week",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const value = canvas.getByText("42");
    const hint = canvas.getByText("+12 this week");
    await expect(hint).toBeVisible();
    // the hint is the line under the value
    await expect(hint.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      value.getBoundingClientRect().bottom,
    );
  },
};

export const WithIcon: Story = {
  decorators: [tileWidth],
  args: {
    ...Default.args,
    icon: caseIcon,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const icon = canvasElement.querySelector("svg") as SVGElement;
    const label = canvas.getByText("Active cases");
    // the icon sits before the text, on the same row
    await expect(icon.getBoundingClientRect().right).toBeLessThanOrEqual(
      label.getBoundingClientRect().left,
    );
    await expect(icon.getBoundingClientRect().width).toBe(32);
  },
};

export const Loading: Story = {
  decorators: [tileWidth],
  args: {
    ...Default.args,
    isLoading: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // the label stays, the value is replaced by one skeleton bar
    await expect(canvas.getByText("Active cases")).toBeVisible();
    await expect(canvas.queryByText("42")).toBeNull();
    const bars = skeletonBars(canvasElement);
    await expect(bars).toHaveLength(1);
    const style = getComputedStyle(bars[0]);
    await expect(style.animationName).toBe("pulse");
    await expect(style.height).toBe("24px");
    await expect(style.width).toBe("80px");
  },
};

/** A stat row: four cards in the kit `Grid`, one loading. */
export const FourInAGrid: Story = {
  args: {
    ...Default.args,
  },
  render: () => (
    <div className="w-[800px]">
      <Grid minItemWidth={160}>
        <StatCard label="Active cases" value={42} icon={caseIcon} />
        <StatCard label="Jurors" value="1,204" hint="+12 this week" />
        <StatCard label="Staked" value="3.2M PNK" />
        <StatCard label="Courts" value={24} isLoading />
      </Grid>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const labels = ["Active cases", "Jurors", "Staked", "Courts"];
    const boxes = labels.map((label) =>
      getCard(canvasElement, label).getBoundingClientRect(),
    );
    // one row of four equal tiles, each narrower than the core Card's 328 px
    for (const box of boxes) {
      await expect(box.top).toBe(boxes[0].top);
      await expect(box.width).toBe(boxes[0].width);
    }
    await expect(boxes[0].width).toBeLessThan(328);
    await expect(skeletonBars(canvasElement)).toHaveLength(1);
  },
};
