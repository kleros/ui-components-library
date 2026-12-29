import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Spinner } from "../../../kit/src/feedback";

const meta = {
  component: Spinner,
  title: "Kit/Feedback/Spinner",
  tags: ["autodocs"],
} satisfies Meta<typeof Spinner>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** A theme colour as the browser computes it, in the current theme. */
const themeColour = (name: string) => {
  const probe = document.createElement("span");
  probe.style.color = `var(--klerosUIComponents${name})`;
  document.body.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
};

/**
 * The ring's box as laid out, measured with its turn held at the start. The
 * bounding box of a turned element grows with the angle: a 16px ring measures
 * 22.6px an eighth of a turn in.
 */
const boxAtRest = (spinner: HTMLElement) => {
  const held = spinner.getAnimations().map((turn) => ({
    turn,
    time: turn.currentTime,
    running: turn.playState === "running",
  }));
  try {
    for (const { turn } of held) {
      turn.pause();
      turn.currentTime = 0;
    }
    return spinner.getBoundingClientRect();
  } finally {
    for (const { turn, time, running } of held) {
      turn.currentTime = time;
      if (running) turn.play();
    }
  }
};

/** Asserts a spinning ring of `size` px, named `label`, and returns it. */
const expectSpinner = async (
  canvasElement: HTMLElement,
  label: string,
  size: number,
) => {
  const canvas = within(canvasElement);
  // one status, named by its label alone
  await expect(canvas.getAllByRole("status")).toHaveLength(1);
  const spinner = canvas.getByRole("status", { name: label });
  // An eighth of a turn in, where the turned box is at its widest, so the
  // size checks do not depend on when the play function happens to run.
  const [turn] = spinner.getAnimations();
  turn.currentTime = Number(turn.effect?.getComputedTiming().duration) / 8;
  await expect(spinner.getBoundingClientRect().width).toBeGreaterThan(size);
  const box = boxAtRest(spinner);
  await expect(box.width).toBe(size);
  await expect(box.height).toBe(size);
  const style = getComputedStyle(spinner);
  await expect(style.animationName).toBe("spin");
  await expect(style.animationIterationCount).toBe("infinite");
  // a 2px grey ring; the Default story checks the blue arc on top
  await expect(style.borderTopWidth).toBe("2px");
  for (const side of [
    style.borderRightColor,
    style.borderBottomColor,
    style.borderLeftColor,
  ])
    await expect(side).toBe(themeColour("Stroke"));
  await expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(
    size / 2,
  );
  return spinner;
};

/** 24px, read as "Loading". */
export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const spinner = await expectSpinner(canvasElement, "Loading", 24);
    // The arc is what shows the ring turning: without it a grey circle spins
    // in place and looks still.
    await expect(getComputedStyle(spinner).borderTopColor).toBe(
      themeColour("PrimaryBlue"),
    );
  },
};

/** The size for a button or a line of small text. */
export const Small: Story = {
  args: {
    ...Default.args,
    size: 16,
  },
  play: async ({ canvasElement }) => {
    await expectSpinner(canvasElement, "Loading", 16);
  },
};

/** `label` replaces "Loading" as the spoken name. */
export const OwnLabel: Story = {
  args: {
    ...Default.args,
    label: "Connecting wallet",
  },
  play: async ({ canvasElement }) => {
    await expectSpinner(canvasElement, "Connecting wallet", 24);
    await expect(
      within(canvasElement).queryByRole("status", { name: "Loading" }),
    ).toBeNull();
  },
};

/** In a narrow flex row, next to text that wraps, it keeps its size. */
export const BesideWrappingText: Story = {
  args: {
    ...Default.args,
    size: 16,
    label: "Confirming",
  },
  render: (args) => (
    <div className="flex w-[200px] items-center gap-2">
      <Spinner {...args} />
      <span className="text-klerosUIComponentsPrimaryText text-sm">
        Waiting for the transaction to be confirmed on chain, this can take a
        minute.
      </span>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const spinner = await expectSpinner(canvasElement, "Confirming", 16);
    const text = within(canvasElement).getByText(/^Waiting for/);
    const textBox = text.getBoundingClientRect();
    const row = (spinner.parentElement as HTMLElement).getBoundingClientRect();
    // the text wraps onto several lines and takes the rest of the row
    await expect(textBox.height).toBeGreaterThan(40);
    await expect(row.width).toBe(200);
    const spinnerBox = boxAtRest(spinner);
    await expect(textBox.left - spinnerBox.right).toBe(8);
    await expect(textBox.right).toBe(row.right);
    // centred on the text block
    await expect(
      Math.abs(
        spinnerBox.top +
          spinnerBox.height / 2 -
          (textBox.top + textBox.height / 2),
      ),
    ).toBeLessThanOrEqual(0.5);
  },
};
