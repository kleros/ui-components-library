import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Button } from "../../lib";
import { Link } from "../../../kit/src/app";
import { AppHeader } from "../../../kit/src/layout";
import { a11yExceptions } from "../a11y";
import { PRIMARY_BLUE_TEXT_LIGHT, WHITE_ON_BLUE_LIGHT } from "../a11y-defects";

const meta = {
  component: AppHeader,
  title: "Kit/Layout/AppHeader",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AppHeader>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const brand = <a href="#home">Tidewatch</a>;

/** The header's Container: the row the slots sit in. */
const slotRow = (header: HTMLElement) =>
  header.firstElementChild as HTMLElement;

/** The right edge of the row's content box. */
const contentRight = (row: HTMLElement) =>
  row.getBoundingClientRect().right -
  parseFloat(getComputedStyle(row).paddingRight);

export const BrandNavActions: Story = {
  // The nav links are kit Links; the action is a primary core Button.
  parameters: a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT, WHITE_ON_BLUE_LIGHT),
  args: {
    themeUI: "light",
    backgroundUI: "white",
    brand,
    nav: (
      <>
        <Link href="#cases" active>
          Cases
        </Link>
        <Link href="#courts">Courts</Link>
        <Link href="#jurors">Jurors</Link>
      </>
    ),
    actions: <Button small text="Connect" />,
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole("banner");
    await expect(header.tagName).toBe("HEADER");

    await step("brand, a nav named Main, the actions", async () => {
      await expect(
        within(header).getByRole("link", { name: "Tidewatch" }),
      ).toBeVisible();
      const nav = within(header).getByRole("navigation", { name: "Main" });
      await expect(canvas.getAllByRole("navigation")).toHaveLength(1);
      await expect(
        within(nav)
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual(["Cases", "Courts", "Jurors"]);
      await expect(
        within(nav).getByRole("link", { name: "Cases" }),
      ).toHaveAttribute("aria-current", "page");
      await expect(
        within(header).getByRole("button", { name: "Connect" }),
      ).toBeVisible();
    });

    await step("the actions at the right end of the row", async () => {
      const button = within(header).getByRole("button", { name: "Connect" });
      await expect(button.getBoundingClientRect().right).toBeCloseTo(
        contentRight(slotRow(header)),
        1,
      );
    });
  },
};

export const BrandOnly: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
    brand,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole("banner");
    await expect(
      within(header).getByRole("link", { name: "Tidewatch" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("navigation")).toBeNull();
    await expect(canvas.queryByRole("button")).toBeNull();
    // no empty wrappers for the nav or the actions
    await expect(slotRow(header).children).toHaveLength(1);
  },
};

/** `nav={isSignedIn && links}` while signed out: no empty nav landmark. */
export const FalsyNav: Story = {
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    themeUI: "light",
    backgroundUI: "white",
    brand,
    nav: false,
    actions: <Button small text="Connect" />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole("banner");
    await expect(canvas.queryByRole("navigation")).toBeNull();
    // the brand and the actions, nothing between them
    const row = slotRow(header);
    await expect(row.children).toHaveLength(2);
    const button = within(header).getByRole("button", { name: "Connect" });
    await expect(row.children[1]).toContainElement(button);
    // still at the right end, on the brand's row
    const buttonBox = button.getBoundingClientRect();
    const brandBox = within(header)
      .getByRole("link", { name: "Tidewatch" })
      .getBoundingClientRect();
    await expect(buttonBox.right).toBeCloseTo(contentRight(row), 1);
    await expect(buttonBox.top).toBeLessThan(brandBox.bottom);
    await expect(buttonBox.bottom).toBeGreaterThan(brandBox.top);
  },
};
