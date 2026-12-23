import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import Button from "../../lib/button/index";
import { EmptyState } from "../../../kit/src/feedback";
import { a11yExceptions } from "../a11y";
import {
  PRIMARY_BLUE_TEXT_LIGHT,
  SECONDARY_TEXT_LIGHT,
  WHITE_ON_BLUE_LIGHT,
} from "../a11y-defects";

const clearFilters = fn();
const createCase = fn();

const meta = {
  component: EmptyState,
  title: "Kit/Feedback/EmptyState",
  tags: ["autodocs"],
  // The block centres its content in its container's width.
  decorators: [
    (Story) => (
      <div className="w-[500px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof EmptyState>;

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

/** Horizontal centre of an element. */
const centreX = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.left + box.width / 2;
};

/** Asserts the block's padding and centring, and returns its children. */
const expectBlock = async (title: HTMLElement, width = 500) => {
  const block = title.parentElement as HTMLElement;
  const style = getComputedStyle(block);
  await expect(style.paddingTop).toBe("48px");
  await expect(style.paddingBottom).toBe("48px");
  await expect(style.paddingLeft).toBe("24px");
  await expect(style.textAlign).toBe("center");
  await expect(block.getBoundingClientRect().width).toBe(width);
  const children = Array.from(block.children);
  for (const child of children)
    await expect(Math.abs(centreX(child) - centreX(block))).toBeLessThan(1);
  return children;
};

/** Asserts `below` sits under `above`, 8px apart. */
const expectBelow = async (above: Element, below: Element) => {
  await expect(below.getBoundingClientRect().top).toBe(
    above.getBoundingClientRect().bottom + 8,
  );
};

export const TitleOnly: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    title: "No cases yet",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText("No cases yet");
    await expect(title).toBeVisible();
    const style = getComputedStyle(title);
    await expect(style.fontSize).toBe("18px");
    await expect(style.fontWeight).toBe("600");
    await expect(style.color).toBe(themeColour("PrimaryText"));
    // the title alone: no description, no icon, no action
    await expect(await expectBlock(title)).toEqual([title]);
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const WithDescription: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    ...TitleOnly.args,
    title: "No cases found",
    description: "Try another court or clear the filters.",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText("No cases found");
    const description = canvas.getByText(
      "Try another court or clear the filters.",
    );
    await expect(description).toBeVisible();
    await expect(getComputedStyle(description).fontSize).toBe("14px");
    await expect(getComputedStyle(description).color).toBe(
      themeColour("SecondaryText"),
    );
    await expect(await expectBlock(title)).toEqual([title, description]);
    await expectBelow(title, description);
  },
};

/** `{ text, onPress }` renders a small secondary library Button under the description. */
export const WithButtonAction: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT, PRIMARY_BLUE_TEXT_LIGHT),
  args: {
    ...WithDescription.args,
    action: { text: "Clear filters", onPress: clearFilters },
  },
  play: async ({ canvasElement, step }) => {
    clearFilters.mockClear();
    const canvas = within(canvasElement);
    const title = canvas.getByText("No cases found");
    const description = canvas.getByText(
      "Try another court or clear the filters.",
    );
    const button = canvas.getByRole("button", { name: "Clear filters" });
    await expect(canvas.getAllByRole("button")).toHaveLength(1);

    await step("the button sits under the description, centred", async () => {
      const children = await expectBlock(title);
      await expect(children).toHaveLength(3);
      await expect(children[2]).toBe(button);
      await expectBelow(description, button);
      // its own width, not the block's
      await expect(button.getBoundingClientRect().width).toBeLessThan(200);
    });

    await step("click calls onPress", async () => {
      await userEvent.click(button);
      await expect(clearFilters).toHaveBeenCalledTimes(1);
    });

    await step("Enter calls onPress when focused", async () => {
      button.blur();
      await userEvent.tab();
      await expect(button).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect(clearFilters).toHaveBeenCalledTimes(2);
    });
  },
};

/** A node is rendered as given, in the same place: here a primary Button. */
export const WithNodeAction: Story = {
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    ...TitleOnly.args,
    action: <Button small text="Create a case" onPress={createCase} />,
  },
  play: async ({ canvasElement }) => {
    createCase.mockClear();
    const canvas = within(canvasElement);
    const title = canvas.getByText("No cases yet");
    const button = canvas.getByRole("button", { name: "Create a case" });
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
    // the given primary Button, not a secondary one made from its text
    await expect(getComputedStyle(button).backgroundColor).toBe(
      themeColour("PrimaryBlue"),
    );
    const children = await expectBlock(title);
    await expect(children).toEqual([title, button]);
    await expectBelow(title, button);
    await userEvent.click(button);
    await expect(createCase).toHaveBeenCalledTimes(1);
  },
};

/** The icon sits above the title. */
export const WithIcon: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    ...WithDescription.args,
    title: "No votes yet",
    description: "Votes show here once the jurors have voted.",
    icon: (
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        className="stroke-klerosUIComponentsSecondaryText size-12"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </svg>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText("No votes yet");
    const description = canvas.getByText(
      "Votes show here once the jurors have voted.",
    );
    const children = await expectBlock(title);
    await expect(children).toHaveLength(3);
    const [icon] = children;
    await expect(icon.tagName.toLowerCase()).toBe("svg");
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    const iconBox = icon.getBoundingClientRect();
    await expect(iconBox.width).toBe(48);
    await expect(iconBox.height).toBe(48);
    await expectBelow(icon, title);
    await expectBelow(title, description);
  },
};

const TX_HASH = `0x${"3f9a2c7e".repeat(8)}`;

/** Asserts `text` stays inside the block's padding and does not overflow its own box. */
const expectInside = async (text: HTMLElement) => {
  const block = (text.parentElement as HTMLElement).getBoundingClientRect();
  const box = text.getBoundingClientRect();
  await expect(box.left).toBeGreaterThanOrEqual(block.left + 24);
  await expect(box.right).toBeLessThanOrEqual(block.right - 24);
  await expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
};

/** A hash has no space to wrap at: it breaks inside the block, here 300px wide, in the title and the description. */
export const UnbrokenText: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  decorators: [
    (Story) => (
      <div className="w-[300px]">
        <Story />
      </div>
    ),
  ],
  args: {
    ...TitleOnly.args,
    title: `No disputes for ${TX_HASH}`,
    description: `Transaction ${TX_HASH} created none.`,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText(`No disputes for ${TX_HASH}`);
    const description = canvas.getByText(
      `Transaction ${TX_HASH} created none.`,
    );
    const block = title.parentElement as HTMLElement;
    await expect(await expectBlock(title, 300)).toEqual([title, description]);
    await expect(block.scrollWidth).toBeLessThanOrEqual(block.clientWidth);
    await expectInside(title);
    await expectInside(description);
    // both wrap onto several lines
    await expect(title.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      3 * parseFloat(getComputedStyle(title).lineHeight),
    );
    await expect(
      description.getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(
      3 * parseFloat(getComputedStyle(description).lineHeight),
    );
    await expectBelow(title, description);
  },
};
