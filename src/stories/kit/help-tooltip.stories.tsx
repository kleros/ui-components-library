import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, userEvent, within } from "@storybook/test";

import {
  IPreviewArgs,
  hoverForTooltip,
  waitForAnimations,
  waitForTooltipHidden,
} from "../utils";

import { HelpTooltip } from "../../../kit/src/app";
import { auditA11y } from "../a11y";

const HELP = "Share of your votes that matched the final ruling.";

const body = within(document.body);

const meta = {
  component: HelpTooltip,
  title: "Kit/App/HelpTooltip",
  tags: ["autodocs"],
  // The label takes the page's text colour, as in an app.
  decorators: [
    (Story) => (
      <div className="text-klerosUIComponentsPrimaryText">
        <Story />
      </div>
    ),
  ],
  args: {
    text: HELP,
    children: "Coherence",
  },
} satisfies Meta<typeof HelpTooltip>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** Asserts the "?" is named `name`, describes the help text and is not yet open. */
const expectQuestionMark = async (canvasElement: HTMLElement, name: string) => {
  const trigger = within(canvasElement).getByRole("button", { name });
  await expect(trigger).toHaveTextContent(/^\?$/);
  await expect(trigger).toHaveAccessibleDescription(HELP);
  await expect(body.queryByRole("tooltip")).toBeNull();
  return trigger;
};

/** Focus by Tab opens the help, Escape closes it. */
const expectOpensOnFocus = async (trigger: HTMLElement) => {
  (document.activeElement as HTMLElement | null)?.blur();
  await userEvent.tab();
  await expect(trigger).toHaveFocus();
  await expect(await body.findByRole("tooltip")).toHaveTextContent(HELP);
  await userEvent.keyboard("{Escape}");
  await waitForTooltipHidden();
  trigger.blur();
};

/** A plain-text label also names the "?". */
export const PlainLabel: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement, step, ...context }) => {
    const trigger = await expectQuestionMark(canvasElement, "About Coherence");
    // the label (a bare text node) sits before the "?", on the same centre line
    const row = trigger.parentElement as HTMLElement;
    await expect(row.firstChild?.textContent).toBe("Coherence");
    const range = document.createRange();
    range.selectNodeContents(row.firstChild as Node);
    const labelBox = range.getBoundingClientRect();
    // the "?" circle itself: its wrapper, the trigger, would stretch with the row and stay centred
    const markBox = (
      trigger.firstElementChild ?? trigger
    ).getBoundingClientRect();
    await expect(markBox.height).toBe(16);
    await expect(markBox.left).toBeGreaterThanOrEqual(labelBox.right);
    // under 1px: with a font whose text box is an odd number of pixels tall, the two centres are half a pixel apart
    const markCentre = markBox.top + markBox.height / 2;
    const labelCentre = labelBox.top + labelBox.height / 2;
    await expect(Math.abs(markCentre - labelCentre)).toBeLessThan(1);

    await step("hovering the ? opens the help", async () => {
      const tooltip = await hoverForTooltip(userEvent, trigger);
      await expect(tooltip).toHaveTextContent(HELP);
      await expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
      await waitForAnimations(document.body);
      await auditA11y(context, "open");
      await userEvent.unhover(trigger);
      await waitForTooltipHidden();
    });

    await step("focusing the ? by keyboard opens it", async () => {
      await expectOpensOnFocus(trigger);
    });
  },
};

/** A label that is not plain text gives the "?" a generic name. */
export const LabelNotText: Story = {
  args: {
    ...PlainLabel.args,
    children: <strong>Coherence</strong>,
  },
  play: async ({ canvasElement }) => {
    const trigger = await expectQuestionMark(canvasElement, "More information");
    await expect(within(canvasElement).getByText("Coherence").tagName).toBe(
      "STRONG",
    );
    await expectOpensOnFocus(trigger);
  },
};

/** `place` picks the preferred side; only the opening and the text are checked here. */
export const Place: Story = {
  args: {
    ...PlainLabel.args,
    place: "bottom",
  },
  play: async ({ canvasElement }) => {
    const trigger = await expectQuestionMark(canvasElement, "About Coherence");
    const tooltip = await hoverForTooltip(userEvent, trigger);
    await expect(tooltip).toHaveTextContent(HELP);
    await userEvent.unhover(trigger);
    await waitForTooltipHidden();
    await expectOpensOnFocus(trigger);
  },
};
