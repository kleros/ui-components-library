import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { FormField } from "../../../kit/src/form";
import { TextField } from "../../lib";
import { a11yExceptions } from "../a11y";
import { ERROR_TEXT_LIGHT, SECONDARY_TEXT_LIGHT } from "../a11y-defects";

const HELP = "Jurors for the case are drawn from this court.";
const ERROR = "Choose a court for the case.";

// A plain native select, the kind of control FormField is for. Its classes are
// the core TextField input's own, so the story adds no class to the library's CSS.
const SELECT_CLASS = [
  "bg-klerosUIComponentsWhiteBackground rounded-base border-klerosUIComponentsStroke",
  "text-klerosUIComponentsPrimaryText h-[45px] w-[278px] border px-4 text-base",
].join(" ");

/** The control and the label's `htmlFor`, with an id of its own per story
 * (the docs page renders every story at once). */
const courtField = (id: string, className = SELECT_CLASS) => ({
  htmlFor: id,
  children: (
    <select id={id} name="court" className={className} defaultValue="">
      <option value="">Choose a court</option>
      <option value="general">General Court</option>
      <option value="blockchain">Blockchain</option>
      <option value="curation">Curation</option>
    </select>
  ),
});

const meta = {
  component: FormField,
  title: "Kit/Form/FormField",
  tags: ["autodocs"],
  // The label and the help are in the core fields' secondary text colour.
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    label: "Court",
    ...courtField("court"),
  },
} satisfies Meta<typeof FormField>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const courtLabel = (canvasElement: HTMLElement) =>
  within(canvasElement).getByText("Court", { selector: "label" });

/** Distance in px from the bottom of `above` to the top of `below`. */
const gapBetween = (above: Element, below: Element) =>
  below.getBoundingClientRect().top - above.getBoundingClientRect().bottom;

export const LabelAndControl: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole("combobox", { name: "Court" });
    const label = courtLabel(canvasElement);
    // named by the label, through aria-labelledby and through htmlFor
    await expect(select).toHaveAttribute("aria-labelledby", label.id);
    await expect(
      Array.from((select as HTMLSelectElement).labels ?? []),
    ).toEqual([label]);
    // no help and no error: nothing describes it and it is not invalid
    await expect(select).not.toHaveAttribute("aria-describedby");
    await expect(select).not.toHaveAttribute("aria-invalid");
    await expect(canvas.queryByRole("alert")).toBeNull();
    // the label sits 4 px above the control
    await expect(gapBetween(label, select)).toBe(4);
  },
};

export const WithHelp: Story = {
  args: {
    ...LabelAndControl.args,
    ...courtField("court-help"),
    help: HELP,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole("combobox", { name: "Court" });
    await expect(select).toHaveAccessibleDescription(HELP);
    const help = canvas.getByText(HELP);
    await expect(help).toBeVisible();
    // the help is under the control, 4 px below it
    await expect(gapBetween(select, help)).toBe(4);
    await expect(select).not.toHaveAttribute("aria-invalid");
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};

/** The error is shown instead of the help, and is announced. */
export const WithError: Story = {
  parameters: a11yExceptions(ERROR_TEXT_LIGHT),
  args: {
    ...LabelAndControl.args,
    ...courtField(
      "court-error",
      SELECT_CLASS.replace(
        "border-klerosUIComponentsStroke",
        "border-klerosUIComponentsError",
      ),
    ),
    help: HELP,
    error: ERROR,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole("combobox", { name: "Court" });
    await expect(select).toHaveAttribute("aria-invalid", "true");
    await expect(select).toHaveAccessibleDescription(ERROR);
    await expect(canvas.getByRole("alert")).toHaveTextContent(ERROR);
    await expect(gapBetween(select, canvas.getByRole("alert"))).toBe(4);
    await expect(canvas.queryByText(HELP)).toBeNull();
  },
};

/** One form, one label style: FormField's label matches the core TextField's. */
export const BesideTextField: Story = {
  args: {
    ...LabelAndControl.args,
    ...courtField("court-beside"),
  },
  render: (args) => (
    <div className="flex w-[278px] flex-col gap-4">
      <TextField label="Case title" />
      <FormField {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("textbox", { name: "Case title" });
    const select = canvas.getByRole("combobox", { name: "Court" });
    const coreLabel = canvas.getByText("Case title", { selector: "label" });
    const label = courtLabel(canvasElement);

    const core = getComputedStyle(coreLabel);
    const own = getComputedStyle(label);
    for (const property of [
      "color",
      "fontFamily",
      "fontSize",
      "fontWeight",
      "lineHeight",
    ] as const)
      await expect(own[property]).toBe(core[property]);

    // the same 4 px between label and control, and the same left edge
    await expect(gapBetween(coreLabel, input)).toBe(4);
    await expect(gapBetween(label, select)).toBe(4);
    await expect(label.getBoundingClientRect().left).toBe(
      coreLabel.getBoundingClientRect().left,
    );
  },
};
