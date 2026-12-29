import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { cn } from "../../../kit/src/cn";
import { StatusBadge, toneClasses, type Tone } from "../../../kit/src/status";
import { readToken, type KlerosToken } from "../../../kit/src/tokens";

const TONES: Tone[] = [
  "success",
  "warning",
  "error",
  "info",
  "neutral",
  "accent",
];

const meta = {
  component: StatusBadge,
  title: "Kit/Status/StatusBadge",
  tags: ["autodocs"],
  argTypes: {
    tone: { options: TONES, control: "radio" },
    dot: { control: "boolean" },
  },
  args: {
    tone: "success",
    children: "Executed",
  },
} satisfies Meta<typeof StatusBadge>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

// The documented colours, by token name. A class name written in a story file
// is scanned into the library's CSS, so the play compares computed colours with
// the tokens' current values and names no class.
const FILL: Record<Tone, KlerosToken> = {
  success: "SuccessLight",
  warning: "WarningLight",
  error: "ErrorLight",
  info: "MediumBlue",
  neutral: "Stroke",
  accent: "MediumPurple",
};

const DOT: Record<Tone, KlerosToken> = {
  success: "Success",
  warning: "Warning",
  error: "Error",
  info: "PrimaryBlue",
  neutral: "PrimaryText",
  accent: "SecondaryPurple",
};

/**
 * The token's value in the current theme, as the browser computes a colour
 * (`rgb(...)`), so it compares with `getComputedStyle`. It follows the theme:
 * the built Storybook's runner plays every story in light and dark.
 */
const tokenColour = (name: KlerosToken) => {
  const value = readToken(name);
  const probe = document.createElement("span");
  probe.style.backgroundColor = value;
  document.body.append(probe);
  const colour = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return colour;
};

const TRANSPARENT = "rgba(0, 0, 0, 0)";

/** Asserts the tone's fill, PrimaryText text, and the dot unless `dot={false}`. */
const tonePlay: Story["play"] = async ({ canvasElement, args, step }) => {
  const label = String(args.children);
  const badge = within(canvasElement).getByText(label);
  const style = getComputedStyle(badge);

  await step("a pill in the tone's fill, with PrimaryText text", async () => {
    const fill = tokenColour(FILL[args.tone]);
    await expect(fill).not.toBe(TRANSPARENT);
    await expect(style.backgroundColor).toBe(fill);
    await expect(style.color).toBe(tokenColour("PrimaryText"));
    await expect(style.display).toBe("inline-flex");
  });

  const dot = badge.querySelector<HTMLElement>('span[aria-hidden="true"]');
  if (args.dot === false) {
    await step("no dot: the text alone", async () => {
      await expect(dot).toBeNull();
      await expect(badge.children).toHaveLength(0);
      await expect(badge.textContent).toBe(label);
    });
    return;
  }
  await step(
    "a dot in the tone's colour, hidden from screen readers",
    async () => {
      await expect(dot).not.toBeNull();
      await expect(badge.firstElementChild).toBe(dot);
      const dotStyle = getComputedStyle(dot as HTMLElement);
      const colour = tokenColour(DOT[args.tone]);
      await expect(colour).not.toBe(TRANSPARENT);
      await expect(dotStyle.backgroundColor).toBe(colour);
      await expect(dotStyle.width).toBe("8px");
      await expect(dotStyle.height).toBe("8px");
      // the dot adds no text: the badge reads as the status alone
      await expect(badge.textContent).toBe(label);
    },
  );
};

export const SuccessTone: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
    tone: "success",
    children: "Executed",
  },
  play: tonePlay,
};

export const WarningTone: Story = {
  args: {
    ...SuccessTone.args,
    tone: "warning",
    children: "Appeal",
  },
  play: tonePlay,
};

export const ErrorTone: Story = {
  args: {
    ...SuccessTone.args,
    tone: "error",
    children: "Failed",
  },
  play: tonePlay,
};

export const InfoTone: Story = {
  args: {
    ...SuccessTone.args,
    tone: "info",
    children: "Evidence",
  },
  play: tonePlay,
};

export const NeutralTone: Story = {
  args: {
    ...SuccessTone.args,
    tone: "neutral",
    children: "Commit",
  },
  play: tonePlay,
};

export const AccentTone: Story = {
  args: {
    ...SuccessTone.args,
    tone: "accent",
    children: "Voting",
  },
  play: tonePlay,
};

/** `dot={false}`, only where the text alone says enough. */
export const WithoutDot: Story = {
  args: {
    ...SuccessTone.args,
    tone: "info",
    children: "Evidence",
    dot: false,
  },
  play: tonePlay,
};

/**
 * `toneClasses(tone)` tints another element the way StatusBadge is tinted: the
 * tone's fill and PrimaryText text, nothing else. For a notice box with a
 * border and an icon, use kit `InfoCard`.
 */
export const ToneClassesOnDiv: Story = {
  args: {
    ...SuccessTone.args,
    tone: "warning",
    children: "Heads up: the evidence period ends in 2 hours.",
  },
  render: ({ tone, children }) => (
    <div className={cn("rounded-base px-4 py-3 text-sm", toneClasses(tone))}>
      {children}
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const box = within(canvasElement).getByText(String(args.children));
    await expect(box.tagName).toBe("DIV");
    const style = getComputedStyle(box);
    const fill = tokenColour(FILL[args.tone]);
    await expect(fill).not.toBe(TRANSPARENT);
    await expect(style.backgroundColor).toBe(fill);
    await expect(style.color).toBe(tokenColour("PrimaryText"));
    // the caller's own classes are kept: toneClasses adds colour only
    await expect(style.paddingTop).toBe("12px");
    await expect(style.paddingLeft).toBe("16px");
    await expect(style.borderTopLeftRadius).toBe("3px");
    await expect(style.display).toBe("block");
    await expect(box.children).toHaveLength(0);
  },
};
