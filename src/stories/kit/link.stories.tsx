import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, userEvent, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Link } from "../../../kit/src/app";
import { a11yExceptions } from "../a11y";
import { PRIMARY_BLUE_TEXT_LIGHT } from "../a11y-defects";

/** The preview's own args, which the link would spread onto its `a` as unknown attributes. */
const withoutPreviewArgs = <T extends object>({
  themeUI: _,
  backgroundUI: __,
  ...props
}: T & Partial<IPreviewArgs["args"]>) => props;

const meta = {
  component: Link,
  title: "Kit/App/Link",
  tags: ["autodocs"],
  // The link's text is PrimaryBlue.
  parameters: a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT),
  // Hash links: no play follows one, so the story never navigates.
  args: {
    href: "#cases",
    children: "Cases",
  },
  render: (args) => <Link {...withoutPreviewArgs(args)} />,
} satisfies Meta<typeof Link>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const decoration = (link: HTMLElement) =>
  getComputedStyle(link).textDecorationLine;

/** Moves keyboard focus onto `link` with Tab and asserts the kit's ring. */
const expectFocusRingAfterTab = async (link: HTMLElement) => {
  await userEvent.tab();
  await expect(link).toHaveFocus();
  await expect(link.matches(":focus-visible")).toBe(true);
  const style = getComputedStyle(link);
  await expect(style.outlineStyle).toBe("solid");
  await expect(style.outlineWidth).toBe("2px");
  await expect(style.outlineOffset).toBe("2px");
  // the ring is PrimaryBlue, the link's own text colour
  await expect(style.outlineColor).toBe(style.color);
};

export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement, step }) => {
    const link = within(canvasElement).getByRole("link", { name: "Cases" });
    await expect(link).toHaveAttribute("href", "#cases");
    await expect(link).not.toHaveAttribute("aria-current");
    await expect(decoration(link)).toBe("none");

    await step("Tab shows the focus ring", async () => {
      (document.activeElement as HTMLElement | null)?.blur();
      await expect(getComputedStyle(link).outlineStyle).not.toBe("solid");
      await expectFocusRingAfterTab(link);
      link.blur();
    });
  },
};

/** `active`: the current page, told apart by the underline, not by colour. */
export const Active: Story = {
  args: {
    ...Default.args,
    active: true,
  },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole("link", { name: "Cases" });
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(decoration(link)).toBe("underline");
    await expect(getComputedStyle(link).textUnderlineOffset).toBe("4px");
  },
};

/** A nav row with the current page marked. */
export const NavRow: Story = {
  args: {
    ...Default.args,
  },
  render: () => (
    <nav aria-label="Main" className="flex gap-4">
      <Link href="#cases">Cases</Link>
      <Link href="#courts" active>
        Courts
      </Link>
      <Link href="#jurors">Jurors</Link>
    </nav>
  ),
  play: async ({ canvasElement, step }) => {
    const nav = within(canvasElement).getByRole("navigation", {
      name: "Main",
    });
    const links = within(nav).getAllByRole("link");
    await expect(links.map((link) => link.textContent)).toEqual([
      "Cases",
      "Courts",
      "Jurors",
    ]);

    await step("only the current page is marked and underlined", async () => {
      const current = within(nav).getByRole("link", { current: "page" });
      await expect(current).toHaveAccessibleName("Courts");
      await expect(links.map(decoration)).toEqual([
        "none",
        "underline",
        "none",
      ]);
      // the active one keeps the colour and weight of the others
      for (const property of ["color", "fontWeight"] as const)
        await expect(getComputedStyle(current)[property]).toBe(
          getComputedStyle(links[0])[property],
        );
    });

    await step("Tab walks the row in order, each with a ring", async () => {
      (document.activeElement as HTMLElement | null)?.blur();
      for (const link of links) await expectFocusRingAfterTab(link);
      links[2].blur();
    });
  },
};
