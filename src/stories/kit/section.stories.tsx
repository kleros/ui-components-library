import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Section } from "../../../kit/src/layout";
import { Button } from "../../lib";
import { a11yExceptions } from "../a11y";
import {
  PRIMARY_BLUE_TEXT_LIGHT,
  SECONDARY_TEXT_LIGHT,
  WHITE_ON_BLUE_LIGHT,
} from "../a11y-defects";

/** The filler's look: library classes only (a class named in a story file is
 * scanned into the library's CSS). */
const FILLER = [
  "border-klerosUIComponentsStroke bg-klerosUIComponentsWhiteBackground",
  "text-klerosUIComponentsPrimaryText rounded-base border p-2 text-sm",
].join(" ");

const meta = {
  component: Section,
  title: "Kit/Layout/Section",
  tags: ["autodocs"],
  args: {
    // A fixed width: the preview sizes a block to its content.
    className: "w-[500px]",
    // the section's content: a filler of fixed height
    children: (
      <div style={{ height: 80 }} className={FILLER}>
        Case list
      </div>
    ),
  },
} satisfies Meta<typeof Section>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const box = (element: Element) => element.getBoundingClientRect();
const middle = (rect: DOMRect) => rect.top + rect.height / 2;

export const TitleOnly: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    title: "Active cases",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole("heading", {
      level: 2,
      name: "Active cases",
    });
    const content = canvas.getByText("Case list");
    const section = box(content.parentElement as HTMLElement);
    await expect(section.width).toBe(500);
    await expect(box(heading).top).toBe(section.top);
    await expect(box(heading).left).toBe(section.left);
    // the content 16 px under the heading, the section's full width
    await expect(box(content).top - box(heading).bottom).toBe(16);
    await expect(box(content).width).toBe(500);
    // no description, no actions
    await expect(canvasElement.querySelector("p")).toBeNull();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const WithDescriptionAndActions: Story = {
  parameters: a11yExceptions(
    SECONDARY_TEXT_LIGHT,
    PRIMARY_BLUE_TEXT_LIGHT,
    WHITE_ON_BLUE_LIGHT,
  ),
  args: {
    ...TitleOnly.args,
    description: "Cases where you were drawn as a juror.",
    actions: (
      <>
        <Button variant="secondary" text="Filter" small />
        <Button text="New" small />
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole("heading", { name: "Active cases" });
    const filter = canvas.getByRole("button", { name: "Filter" });
    const add = canvas.getByRole("button", { name: "New" });
    const description = canvas.getByText(
      "Cases where you were drawn as a juror.",
    );
    const content = canvas.getByText("Case list");
    const section = box(content.parentElement as HTMLElement);
    await expect(section.width).toBe(500);

    // heading at the left, the actions at the right, on one row and centred on
    // each other
    await expect(box(heading).left).toBe(section.left);
    await expect(box(add).right).toBe(section.right);
    await expect(box(filter).right).toBeLessThan(box(add).left);
    await expect(middle(box(filter))).toBeCloseTo(middle(box(heading)), 1);
    await expect(middle(box(add))).toBeCloseTo(middle(box(heading)), 1);

    // the description under that row, the section's full width
    const headingRow = box(heading.parentElement as HTMLElement);
    await expect(box(description).top - headingRow.bottom).toBe(4);
    await expect(box(description).left).toBe(section.left);
    await expect(box(description).width).toBe(500);

    // then the content, 16 px lower
    await expect(box(content).top - box(description).bottom).toBe(16);
  },
};

/** Actions without a title still sit at the right. */
export const ActionsWithoutTitle: Story = {
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    ...TitleOnly.args,
    title: undefined,
    actions: <Button text="New" small />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const add = canvas.getByRole("button", { name: "New" });
    const content = canvas.getByText("Case list");
    const section = box(content.parentElement as HTMLElement);
    await expect(section.width).toBe(500);
    await expect(canvas.queryByRole("heading")).toBeNull();
    await expect(box(add).top).toBe(section.top);
    await expect(box(add).right).toBe(section.right);
    await expect(box(content).top - box(add).bottom).toBe(16);
  },
};
