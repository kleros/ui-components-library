import type { Meta, StoryObj } from "@storybook/react";
import { expect, userEvent, waitFor, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { ThemeToggle } from "../../../kit/src/app";
import { a11yExceptions } from "../a11y";
import { SECONDARY_TEXT_LIGHT } from "../a11y-defects";

const meta = {
  component: ThemeToggle,
  title: "Kit/App/ThemeToggle",
  tags: ["autodocs"],
  // The word "Dark" is SecondaryText.
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
} satisfies Meta<typeof ThemeToggle>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const html = document.documentElement;
const isDark = () => html.classList.contains("dark");

/**
 * The toggle writes the `dark` class on `<html>`, the class the preview and
 * the theme audit also set. The play works from whatever theme it starts in
 * (the built Storybook's check runs each story in both) and puts that class
 * back at the end, so the audit and the next story start clean.
 */
export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const startedDark = isDark();
    const toggle = canvas.getByRole("switch", { name: "Dark mode" });
    /** Asserts the switch and the class agree on `dark`. */
    const expectTheme = async (dark: boolean) => {
      await expect(isDark()).toBe(dark);
      await waitFor(() =>
        dark ? expect(toggle).toBeChecked() : expect(toggle).not.toBeChecked(),
      );
    };

    try {
      await step("the switch shows the theme it starts in", async () => {
        await expectTheme(startedDark);
      });

      await step("the word Dark labels the switch", async () => {
        const word = canvas.getByText("Dark") as HTMLLabelElement;
        await expect(word.tagName).toBe("LABEL");
        await expect(word.control).toBe(toggle);
      });

      await step("a click flips the class and the switch", async () => {
        await userEvent.click(toggle);
        await expectTheme(!startedDark);
        await userEvent.click(toggle);
        await expectTheme(startedDark);
      });

      await step("Space flips the focused switch", async () => {
        (document.activeElement as HTMLElement | null)?.blur();
        await userEvent.tab();
        await expect(toggle).toHaveFocus();
        await userEvent.keyboard(" ");
        await expectTheme(!startedDark);
        toggle.blur();
      });

      await step("a class change made elsewhere moves the switch", async () => {
        html.classList.toggle("dark", startedDark);
        await expectTheme(startedDark);
        html.classList.toggle("dark", !startedDark);
        await expectTheme(!startedDark);
      });
    } finally {
      html.classList.toggle("dark", startedDark);
    }
    await expectTheme(startedDark);
  },
};
