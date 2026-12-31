import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { ExternalLink, Link } from "../../../kit/src/app";
import { AppFooter, AppHeader, Page, Stack } from "../../../kit/src/layout";
import { A11yException, a11yExceptions } from "../a11y";
import { PRIMARY_BLUE_TEXT_LIGHT } from "../a11y-defects";

// SECONDARY_TEXT_LIGHT matches only an element that carries the class itself;
// the footer's text items inherit it from the footer.
const FOOTER_TEXT_LIGHT = {
  rule: "color-contrast",
  selector: "footer > div > span",
  reason:
    "Library defect: AppFooter's text items inherit SecondaryText #999999, 2.7-2.8:1 on the light backgrounds.",
  source: "kit/src/layout.tsx:283",
  themes: ["light"],
} satisfies A11yException;

const meta = {
  component: AppFooter,
  title: "Kit/Layout/AppFooter",
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    // The links are kit Links and ExternalLinks.
    ...a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT, FOOTER_TEXT_LIGHT),
  },
  args: {
    children: (
      <>
        <span>© 2026 Kleros</span>
        <ExternalLink href="https://docs.kleros.io">Docs</ExternalLink>
        <ExternalLink href="https://github.com/kleros">GitHub</ExternalLink>
        <Link href="#terms">Terms</Link>
      </>
    ),
  },
} satisfies Meta<typeof AppFooter>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

export const LinksRow: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const footer = canvas.getByRole("contentinfo");
    await expect(footer.tagName).toBe("FOOTER");
    await expect(
      within(footer)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Docs", "GitHub", "Terms"]);
    await expect(
      within(footer).getByRole("link", { name: "Docs" }),
    ).toHaveAttribute("target", "_blank");
    // one row: every item centred on the same line
    const items = Array.from(
      (footer.firstElementChild as HTMLElement).children,
    ).map((item) => {
      const box = item.getBoundingClientRect();
      return (box.top + box.bottom) / 2;
    });
    await expect(items).toHaveLength(4);
    for (const middle of items) await expect(middle).toBeCloseTo(items[0], 0);
  },
};

/** In a full-height column (the starter's shell), the footer sits at the bottom of a short page. */
export const ShortPage: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
  },
  render: (args) => (
    <Stack gap={0} style={{ minHeight: 480 }}>
      <AppHeader brand="Tidewatch" />
      <Page title="Cases">
        <p>No cases yet.</p>
      </Page>
      <AppFooter {...args} />
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const footer = canvas.getByRole("contentinfo");
    const column = footer.parentElement as HTMLElement;
    const columnBox = column.getBoundingClientRect();
    const footerBox = footer.getBoundingClientRect();
    await expect(columnBox.height).toBe(480);
    await expect(footerBox.bottom).toBeCloseTo(columnBox.bottom, 1);
    // the free space is above the footer, under the page
    const main = canvas.getByRole("main");
    const mainBox = main.getBoundingClientRect();
    await expect(footerBox.top).toBeGreaterThan(mainBox.bottom);
    // its row lines up with the Page
    const row = (
      footer.firstElementChild as HTMLElement
    ).getBoundingClientRect();
    await expect(row.left).toBeCloseTo(mainBox.left, 1);
    await expect(row.right).toBeCloseTo(mainBox.right, 1);
  },
};
