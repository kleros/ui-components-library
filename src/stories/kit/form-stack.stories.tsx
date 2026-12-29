import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { FormStack } from "../../../kit/src/layout";
import { Button, Form, TextField } from "../../lib";
import { a11yExceptions } from "../a11y";
import {
  PRIMARY_BLUE_TEXT_LIGHT,
  SECONDARY_TEXT_LIGHT,
  WHITE_ON_BLUE_LIGHT,
} from "../a11y-defects";

const meta = {
  component: FormStack,
  title: "Kit/Layout/FormStack",
  tags: ["autodocs"],
  // The field labels are the core TextField's secondary text.
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    // A fixed width: the preview sizes a block to its content.
    className: "w-[400px]",
    children: [
      <TextField key="title" name="title" label="Case title" />,
      <TextField key="court" name="court" label="Court" />,
    ],
  },
  // Inside the core Form, as the doc asks.
  render: (args) => (
    <Form aria-label="New case">
      <FormStack {...args} />
    </Form>
  ),
} satisfies Meta<typeof FormStack>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const box = (element: Element) => element.getBoundingClientRect();

/** The FormStack: the form's only child. */
const formStack = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("form", { name: "New case" })
    .firstElementChild as HTMLElement;

/** Asserts the two fields, 16 px apart, at the top of the stack. */
const expectFields = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const stack = formStack(canvasElement);
  await expect(box(stack).width).toBe(400);
  const [title, court] = Array.from(stack.children);
  await expect(title).toContainElement(
    canvas.getByRole("textbox", { name: "Case title" }),
  );
  await expect(court).toContainElement(
    canvas.getByRole("textbox", { name: "Court" }),
  );
  await expect(box(title).top).toBe(box(stack).top);
  await expect(box(court).top - box(title).bottom).toBe(16);
  return stack;
};

/** Asserts Cancel then Save, in one row at the right end, 16 px under the
 * fields. */
const actionsPlay: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const stack = await expectFields(canvasElement);
  const cancel = canvas.getByRole("button", { name: "Cancel" });
  const save = canvas.getByRole("button", { name: "Save" });
  // primary last: in the order they are read and tabbed through
  const actions = stack.lastElementChild as HTMLElement;
  await expect(
    within(actions)
      .getAllByRole("button")
      .map((button) => button.textContent),
  ).toEqual(["Cancel", "Save"]);
  await expect(save).toHaveAttribute("type", "submit");
  // right-aligned, in one row, 8 px apart
  await expect(box(save).right).toBe(box(stack).right);
  await expect(box(cancel).top).toBe(box(save).top);
  await expect(box(save).left - box(cancel).right).toBe(8);
  // under the last field
  const court = stack.children[1];
  await expect(box(actions).top - box(court).bottom).toBe(16);
  await expect(box(stack).bottom).toBe(box(actions).bottom);
};

export const WithActions: Story = {
  parameters: a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT, WHITE_ON_BLUE_LIGHT),
  args: {
    themeUI: "light",
    backgroundUI: "light",
    actions: (
      <>
        <Button variant="secondary" text="Cancel" />
        <Button text="Save" type="submit" />
      </>
    ),
  },
  play: actionsPlay,
};

/** No `actions`: the fields alone, and no empty actions row. */
export const NoActions: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const stack = await expectFields(canvasElement);
    await expect(stack.children).toHaveLength(2);
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
    await expect(box(stack).bottom).toBe(box(stack.children[1]).bottom);
  },
};
