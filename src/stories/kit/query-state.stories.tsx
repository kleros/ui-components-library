import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { QueryState } from "../../../kit/src/state";
import { a11yExceptions } from "../a11y";
import {
  ERROR_TEXT_LIGHT,
  PRIMARY_BLUE_TEXT_LIGHT,
  SECONDARY_TEXT_LIGHT,
} from "../a11y-defects";

const CASES = ["Case #1024", "Case #1025", "Case #1026"];

const CaseQuery = QueryState<string[]>;

const clearFilters = fn();

const meta = {
  component: CaseQuery,
  title: "Kit/State/QueryState",
  tags: ["autodocs"],
  // The skeleton and the empty state fill their container.
  decorators: [
    (Story) => (
      <div className="w-[500px]">
        <Story />
      </div>
    ),
  ],
  args: {
    isLoading: false,
    data: undefined,
    children: (cases) => (
      <ul className="flex flex-col gap-2">
        {cases.map((name) => (
          <li key={name} className="text-klerosUIComponentsPrimaryText text-sm">
            {name}
          </li>
        ))}
      </ul>
    ),
  },
} satisfies Meta<typeof CaseQuery>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

// Found by structure, not by class: a class named in a story file is scanned
// into the library's CSS.
const skeletonBars = (canvasElement: HTMLElement) =>
  Array.from(
    canvasElement.querySelectorAll<HTMLElement>('div[aria-hidden="true"]'),
  );

/** Asserts the default loading view: three full-width pulsing bars, 8px apart, and nothing else. */
const loadingPlay: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const bars = skeletonBars(canvasElement);
  await expect(bars).toHaveLength(3);
  for (const [i, bar] of bars.entries()) {
    const style = getComputedStyle(bar);
    await expect(style.animationName).toBe("pulse");
    await expect(style.height).toBe("32px");
    await expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await expect(bar).toHaveAttribute("aria-hidden", "true");
    await expect(bar.getBoundingClientRect().width).toBe(500);
    if (i > 0)
      await expect(bar.getBoundingClientRect().top).toBe(
        bars[i - 1].getBoundingClientRect().bottom + 8,
      );
  }
  await expect(canvas.queryByRole("list")).toBeNull();
  await expect(canvas.queryByRole("alert")).toBeNull();
};

export const Loaded: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    data: CASES,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.getByText("Case #1025")).toBeVisible();
    await expect(skeletonBars(canvasElement)).toHaveLength(0);
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};

export const Loading: Story = {
  args: {
    ...Loaded.args,
    isLoading: true,
    data: undefined,
  },
  play: loadingPlay,
};

/** A query that has not started (`enabled: false`): pending, with no data. */
export const PendingWithoutData: Story = {
  args: {
    ...Loaded.args,
    isPending: true,
    data: undefined,
  },
  play: loadingPlay,
};

export const Failed: Story = {
  parameters: a11yExceptions(ERROR_TEXT_LIGHT, PRIMARY_BLUE_TEXT_LIGHT),
  args: {
    ...Loaded.args,
    data: undefined,
    isError: true,
    error: new Error("The subgraph did not answer."),
    errorTitle: "Cases not loaded",
    onRetry: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const alert = canvas.getByRole("alert");
    await expect(
      within(alert).getByRole("heading", { name: "Cases not loaded" }),
    ).toBeVisible();
    // the Error's own message
    await expect(
      within(alert).getByText("The subgraph did not answer."),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
};

/** A refetch that fails after a load keeps the loaded data on screen. */
export const FailedRefetchKeepsData: Story = {
  args: {
    ...Loaded.args,
    isError: true,
    error: new Error("The subgraph did not answer."),
    onRetry: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.queryByRole("alert")).toBeNull();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const Empty: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT, PRIMARY_BLUE_TEXT_LIGHT),
  args: {
    ...Loaded.args,
    data: [],
    empty: {
      title: "No cases",
      description: "Try another court.",
      action: { text: "Clear filters", onPress: clearFilters },
    },
  },
  play: async ({ canvasElement }) => {
    clearFilters.mockClear();
    const canvas = within(canvasElement);
    const title = canvas.getByText("No cases");
    await expect(title).toBeVisible();
    await expect(canvas.getByText("Try another court.")).toBeVisible();
    // the empty state's own padding and centring
    const block = title.parentElement as HTMLElement;
    const style = getComputedStyle(block);
    await expect(style.paddingTop).toBe("48px");
    await expect(style.paddingBottom).toBe("48px");
    await expect(style.textAlign).toBe("center");
    await expect(canvas.queryByRole("list")).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", { name: "Clear filters" }),
    );
    await expect(clearFilters).toHaveBeenCalledTimes(1);
  },
};

/** Without `empty`, the generic text. */
export const EmptyDefault: Story = {
  args: {
    ...Loaded.args,
    data: [],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nothing here yet")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
