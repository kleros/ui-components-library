import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Button } from "../../lib";
import { Page, Section } from "../../../kit/src/layout";
import { a11yExceptions } from "../a11y";
import { WHITE_ON_BLUE_LIGHT } from "../a11y-defects";

// The Page's max width, 72rem. The two story runners have different page
// widths, so the plays compare boxes with each other, never with a fixed offset.
const MAX_WIDTH = 1152;

/** An element's content box: its box minus its padding. */
const contentBox = (element: HTMLElement) => {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  return {
    left: box.left + parseFloat(style.paddingLeft),
    right: box.right - parseFloat(style.paddingRight),
    top: box.top + parseFloat(style.paddingTop),
  };
};

/** The page is as wide as its parent's content, up to its max width, and centred in it. */
const expectCentredColumn = async (main: HTMLElement) => {
  const parent = contentBox(main.parentElement as HTMLElement);
  const box = main.getBoundingClientRect();
  await expect(box.width).toBeLessThanOrEqual(MAX_WIDTH);
  await expect(box.width).toBeCloseTo(
    Math.min(parent.right - parent.left, MAX_WIDTH),
    1,
  );
  await expect(box.left - parent.left).toBeCloseTo(parent.right - box.right, 1);
  // the same gutter on both sides
  const style = getComputedStyle(main);
  await expect(style.paddingLeft).toBe(style.paddingRight);
};

const meta = {
  component: Page,
  title: "Kit/Layout/Page",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Page>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

export const WithTitleActionsAndSections: Story = {
  // The action is a primary core Button.
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    themeUI: "light",
    backgroundUI: "white",
    title: "Cases",
    actions: <Button small text="New case" />,
    children: (
      <>
        <Section title="Active">
          <p>Case #1024 waits for its jurors.</p>
        </Section>
        <Section title="Closed">
          <p>Case #1019 was ruled on.</p>
        </Section>
      </>
    ),
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const main = canvas.getByRole("main");
    await expect(main.tagName).toBe("MAIN");
    const title = within(main).getByRole("heading", {
      level: 1,
      name: "Cases",
    });
    const action = within(main).getByRole("button", { name: "New case" });
    await expect(
      within(main)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Active", "Closed"]);

    await step("centred, at most its max width", async () => {
      await expectCentredColumn(main);
    });

    await step(
      "the title at the start, the actions at the end of one row",
      async () => {
        const content = contentBox(main);
        const titleBox = title.getBoundingClientRect();
        const actionBox = action.getBoundingClientRect();
        await expect(titleBox.left).toBeCloseTo(content.left, 1);
        await expect(actionBox.right).toBeCloseTo(content.right, 1);
        // centred on each other
        await expect((actionBox.top + actionBox.bottom) / 2).toBeCloseTo(
          (titleBox.top + titleBox.bottom) / 2,
          0,
        );
      },
    );

    await step("the default gap of 32 px under the header row", async () => {
      const headerRow = title.parentElement as HTMLElement;
      await expect(main.children[0]).toBe(headerRow);
      const firstSection = main.children[1] as HTMLElement;
      await expect(
        within(firstSection).getByRole("heading", { level: 2 }),
      ).toHaveTextContent("Active");
      await expect(
        firstSection.getBoundingClientRect().top -
          headerRow.getBoundingClientRect().bottom,
      ).toBeCloseTo(32, 1);
    });
  },
};

/** Actions without a title still sit top-right, as in Section. */
export const ActionsWithoutTitle: Story = {
  // The action is a primary core Button.
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    themeUI: "light",
    backgroundUI: "white",
    actions: <Button small text="Export" />,
    children: (
      <Section title="Active">
        <p>Case #1024 waits for its jurors.</p>
      </Section>
    ),
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const main = canvas.getByRole("main");
    await expect(canvas.queryByRole("heading", { level: 1 })).toBeNull();
    const action = within(main).getByRole("button", { name: "Export" });

    await step("the actions at the end of the header row", async () => {
      const content = contentBox(main);
      const actionBox = action.getBoundingClientRect();
      await expect(actionBox.right).toBeCloseTo(content.right, 1);
      await expect(actionBox.top).toBeCloseTo(content.top, 1);
    });

    await step("then the children, under the header row", async () => {
      await expect(main.children).toHaveLength(2);
      const headerRow = main.children[0] as HTMLElement;
      await expect(headerRow).toContainElement(action);
      const section = main.children[1] as HTMLElement;
      await expect(
        within(section).getByRole("heading", { level: 2 }),
      ).toHaveTextContent("Active");
      await expect(
        section.getBoundingClientRect().top -
          headerRow.getBoundingClientRect().bottom,
      ).toBeCloseTo(32, 1);
    });

    await expectCentredColumn(main);
  },
};

export const NoTitle: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
    children: (
      <Section title="Active">
        <p>Case #1024 waits for its jurors.</p>
      </Section>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const main = canvas.getByRole("main");
    await expect(canvas.queryByRole("heading", { level: 1 })).toBeNull();
    // no empty header row: the children come first, at the top of the content
    await expect(main.children).toHaveLength(1);
    const section = main.children[0] as HTMLElement;
    await expect(
      within(section).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Active");
    await expect(section.getBoundingClientRect().top).toBeCloseTo(
      contentBox(main).top,
      1,
    );
    await expectCentredColumn(main);
  },
};
