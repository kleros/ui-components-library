import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { ErrorState } from "../../../kit/src/state";
import { a11yExceptions } from "../a11y";
import { ERROR_TEXT_LIGHT, PRIMARY_BLUE_TEXT_LIGHT } from "../a11y-defects";

const meta = {
  component: ErrorState,
  title: "Kit/State/ErrorState",
  tags: ["autodocs"],
  // The title is the core AlertMessage's error text.
  parameters: a11yExceptions(ERROR_TEXT_LIGHT),
} satisfies Meta<typeof ErrorState>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    className: "w-[500px]",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // one live region, the core AlertMessage's, with the default texts
    const alert = canvas.getByRole("alert");
    await expect(
      within(alert).getByRole("heading", {
        level: 2,
        name: "Something went wrong",
      }),
    ).toBeVisible();
    await expect(within(alert).getByText("Please try again.")).toBeVisible();
    // no onRetry, no button
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const WithRetry: Story = {
  parameters: a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT),
  args: {
    ...Default.args,
    title: "Cases not loaded",
    message: "The request timed out.",
    onRetry: fn(),
  },
  play: async ({ canvasElement, args, step }) => {
    const canvas = within(canvasElement);
    const alert = canvas.getByRole("alert");
    await expect(
      within(alert).getByRole("heading", { name: "Cases not loaded" }),
    ).toBeVisible();
    await expect(
      within(alert).getByText("The request timed out."),
    ).toBeVisible();
    const retry = canvas.getByRole("button", { name: "Retry" });

    await step("the button sits under the message, at the start", async () => {
      const alertBox = alert.getBoundingClientRect();
      const retryBox = retry.getBoundingClientRect();
      await expect(retryBox.top - alertBox.bottom).toBe(12);
      await expect(retryBox.left).toBe(alertBox.left);
      // the message fills the block, the button keeps its own width
      await expect(alertBox.width).toBe(500);
      await expect(retryBox.width).toBeLessThan(alertBox.width);
    });

    await step("click calls onRetry", async () => {
      await userEvent.click(retry);
      await expect(args.onRetry).toHaveBeenCalledTimes(1);
    });

    await step("Enter calls onRetry when focused", async () => {
      retry.blur();
      await userEvent.tab();
      await expect(retry).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect(args.onRetry).toHaveBeenCalledTimes(2);
    });
  },
};
