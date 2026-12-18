import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { ExternalLink } from "../../../kit/src/app";
import { type A11yException, a11yExceptions } from "../a11y";
import { PRIMARY_BLUE_TEXT_LIGHT } from "../a11y-defects";

const DOCS = "https://docs.kleros.io";

/** No a11y-defects.ts constant covers it: the kit's own defect, seen in one story. */
const LINK_IN_TEXT_BY_COLOUR_DARK = {
  rule: "link-in-text-block",
  selector: "p a.text-klerosUIComponentsPrimaryBlue",
  reason:
    "Kit defect: ExternalLink has no underline at rest, and in the dark theme PrimaryBlue #6cc5ff is 1.6:1 against " +
    "PrimaryText #daf0ff, so in running text the link is told apart by colour alone.",
  source: "kit/src/app.tsx:21",
  themes: ["dark"],
} satisfies A11yException;

/** The preview's own args, which the link would spread onto its `a` as unknown attributes. */
const withoutPreviewArgs = <T extends object>({
  themeUI: _,
  backgroundUI: __,
  ...props
}: T & Partial<IPreviewArgs["args"]>) => props;

const meta = {
  component: ExternalLink,
  title: "Kit/App/ExternalLink",
  tags: ["autodocs"],
  // The link's text is PrimaryBlue.
  parameters: a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT),
  args: {
    href: DOCS,
    children: "Kleros docs",
  },
  render: (args) => <ExternalLink {...withoutPreviewArgs(args)} />,
} satisfies Meta<typeof ExternalLink>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** Asserts a new-tab link whose accessible name is `name` alone. */
const expectNewTabLink = async (canvasElement: HTMLElement, name: string) => {
  const link = within(canvasElement).getByRole("link", { name });
  await expect(link).toHaveAttribute("href", DOCS);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  return link;
};

export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const link = await expectNewTabLink(canvasElement, "Kleros docs");
    // the arrow is drawn, hidden from screen readers, in the link's colour
    const arrows = link.querySelectorAll("svg");
    await expect(arrows).toHaveLength(1);
    const arrow = arrows[0];
    await expect(arrow).toHaveAttribute("aria-hidden", "true");
    await expect(getComputedStyle(arrow).stroke).toBe(
      getComputedStyle(link).color,
    );
    await expect(link).toHaveTextContent(/^Kleros docs$/);
  },
};

/** `arrow={false}`: the text alone, for a design with its own icon. */
export const WithoutArrow: Story = {
  args: {
    ...Default.args,
    arrow: false,
  },
  play: async ({ canvasElement }) => {
    const link = await expectNewTabLink(canvasElement, "Kleros docs");
    await expect(link.querySelector("svg")).toBeNull();
  },
};

/** In running text: the link keeps the sentence's line. */
export const InsideASentence: Story = {
  parameters: a11yExceptions(LINK_IN_TEXT_BY_COLOUR_DARK),
  args: {
    ...Default.args,
  },
  render: (args) => (
    <p className="w-[300px] text-sm">
      Read the <ExternalLink {...withoutPreviewArgs(args)} /> before you stake
      in a court.
    </p>
  ),
  play: async ({ canvasElement }) => {
    const link = await expectNewTabLink(canvasElement, "Kleros docs");
    const sentence = link.closest("p") as HTMLElement;
    await expect(sentence).toHaveTextContent(
      "Read the Kleros docs before you stake in a court.",
    );
    // the arrow sits on the link's own line, no taller than the text
    const arrow = link.querySelector("svg") as SVGElement;
    const arrowBox = arrow.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(link).fontSize);
    await expect(arrowBox.height).toBeCloseTo(fontSize * 0.75, 0);
    await expect(arrowBox.height).toBeLessThan(
      parseFloat(getComputedStyle(sentence).lineHeight),
    );
  },
};
