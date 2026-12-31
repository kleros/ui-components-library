import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { InfoCard, type InfoCardProps } from "../../../kit/src/feedback";

const meta = {
  component: InfoCard,
  title: "Kit/Feedback/InfoCard",
  tags: ["autodocs"],
  // The card fills its container's width.
  decorators: [
    (Story) => (
      <div className="w-[500px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof InfoCard>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

type Variant = NonNullable<InfoCardProps["variant"]>;

/** A theme colour as the browser computes it, in the current theme. */
const themeColour = (name: string) => {
  const probe = document.createElement("span");
  probe.style.color = `var(--klerosUIComponents${name})`;
  document.body.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
};

// Per variant: the word screen readers hear first, and the theme colours of
// the border and icon ring, and of the fill.
const VARIANTS: Record<Variant, { word: string; tone: string; fill: string }> =
  {
    info: { word: "Information", tone: "PrimaryBlue", fill: "MediumBlue" },
    warning: { word: "Warning", tone: "Warning", fill: "WarningLight" },
    success: { word: "Success", tone: "Success", fill: "SuccessLight" },
    error: { word: "Error", tone: "Error", fill: "ErrorLight" },
  };

/** Asserts one note in `variant`'s colours whose text is read as "<word>: <content>". */
const expectVariant = async (
  canvasElement: HTMLElement,
  variant: Variant,
  content: string,
) => {
  const { word, tone, fill } = VARIANTS[variant];
  const canvas = within(canvasElement);
  await expect(canvas.getAllByRole("note")).toHaveLength(1);
  const note = canvas.getByRole("note");
  // the variant word comes first, so the variant is not told by colour alone
  await expect(note.textContent).toBe(`${word}: ${content}`);
  const spoken = within(note).getByText(`${word}:`);
  const spokenBox = spoken.getBoundingClientRect();
  await expect(spokenBox.width).toBeLessThanOrEqual(1);
  await expect(spokenBox.height).toBeLessThanOrEqual(1);

  const style = getComputedStyle(note);
  for (const side of [
    style.borderTopColor,
    style.borderRightColor,
    style.borderBottomColor,
    style.borderLeftColor,
  ])
    await expect(side).toBe(themeColour(tone));
  await expect(style.borderTopWidth).toBe("1px");
  await expect(style.backgroundColor).toBe(themeColour(fill));
  await expect(style.color).toBe(themeColour("PrimaryText"));

  // the icon: a ring in the variant's colour around a glyph in the text colour
  const icon = note.querySelector("svg") as SVGSVGElement;
  await expect(icon).toHaveAttribute("aria-hidden", "true");
  await expect(note.firstElementChild).toBe(icon);
  await expect(getComputedStyle(icon).color).toBe(themeColour(tone));
  const glyph = icon.querySelector("path") as SVGPathElement;
  await expect(getComputedStyle(glyph).stroke).toBe(themeColour("PrimaryText"));
  return note;
};

export const Info: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    children: "Jurors are drawn from the court's stakers.",
  },
  play: async ({ canvasElement }) => {
    await expectVariant(
      canvasElement,
      "info",
      "Jurors are drawn from the court's stakers.",
    );
  },
};

export const Warning: Story = {
  args: {
    ...Info.args,
    variant: "warning",
    children: "Voting closes in 2 hours.",
  },
  play: async ({ canvasElement }) => {
    await expectVariant(canvasElement, "warning", "Voting closes in 2 hours.");
  },
};

export const Success: Story = {
  args: {
    ...Info.args,
    variant: "success",
    children: "Your vote was cast.",
  },
  play: async ({ canvasElement }) => {
    await expectVariant(canvasElement, "success", "Your vote was cast.");
  },
};

export const Error: Story = {
  args: {
    ...Info.args,
    variant: "error",
    children: "The transaction was rejected.",
  },
  play: async ({ canvasElement }) => {
    await expectVariant(
      canvasElement,
      "error",
      "The transaction was rejected.",
    );
  },
};

const LONG_TEXT =
  "Once the evidence period ends, the jurors drawn for this case have three " +
  "days to commit their votes and three more to reveal them. A juror who " +
  "does not reveal in time loses part of the stake locked for the case.";

/** Content that wraps: the icon keeps its size and stays on the first line. */
export const LongContent: Story = {
  args: {
    ...Info.args,
    variant: "warning",
    children: LONG_TEXT,
  },
  play: async ({ canvasElement }) => {
    const note = await expectVariant(canvasElement, "warning", LONG_TEXT);
    const noteBox = note.getBoundingClientRect();
    await expect(noteBox.width).toBe(500);
    const icon = note.querySelector("svg") as SVGSVGElement;
    const content = icon.nextElementSibling as HTMLElement;
    const iconBox = icon.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();
    // several 20px lines
    await expect(contentBox.height).toBeGreaterThanOrEqual(60);
    // the icon is 16px, centred on the first line, 12px before the text
    await expect(iconBox.width).toBe(16);
    await expect(iconBox.height).toBe(16);
    await expect(iconBox.top - contentBox.top).toBe(2);
    await expect(contentBox.left - iconBox.right).toBe(12);
    // the text fills the rest, inside the padding
    await expect(iconBox.left - noteBox.left).toBe(17);
    await expect(noteBox.right - contentBox.right).toBe(17);
    await expect(contentBox.top - noteBox.top).toBe(13);
    await expect(noteBox.bottom - contentBox.bottom).toBe(13);
    await expect(content.scrollWidth).toBe(content.clientWidth);
  },
};

const TX_HASH = `0x${"3f9a2c7e".repeat(8)}`;

/** A transaction hash has no space to wrap at: it breaks inside the card, here 300px wide. */
export const UnbrokenContent: Story = {
  decorators: [
    (Story) => (
      <div className="w-[300px]">
        <Story />
      </div>
    ),
  ],
  args: {
    ...Info.args,
    variant: "warning",
    children: `Transaction ${TX_HASH} is pending.`,
  },
  play: async ({ canvasElement }) => {
    const note = await expectVariant(
      canvasElement,
      "warning",
      `Transaction ${TX_HASH} is pending.`,
    );
    const noteBox = note.getBoundingClientRect();
    await expect(noteBox.width).toBe(300);
    const content = note.querySelector("svg")
      ?.nextElementSibling as HTMLElement;
    const contentBox = content.getBoundingClientRect();
    // nothing runs past the border or out of the text column
    await expect(note.scrollWidth).toBeLessThanOrEqual(note.clientWidth);
    await expect(content.scrollWidth).toBeLessThanOrEqual(content.clientWidth);
    await expect(noteBox.right - contentBox.right).toBe(17);
    // the hash wraps onto several 20px lines
    await expect(contentBox.height).toBeGreaterThanOrEqual(60);
  },
};
