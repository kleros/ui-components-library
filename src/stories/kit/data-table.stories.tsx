import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import Button from "../../lib/button";
import {
  DataTable,
  TokenAmount,
  type DataTableColumn,
} from "../../../kit/src/data";
import { EmptyState } from "../../../kit/src/feedback";
import { a11yExceptions, type A11yException } from "../a11y";
import { PRIMARY_BLUE_TEXT_LIGHT, SECONDARY_TEXT_LIGHT } from "../a11y-defects";

type Case = {
  id: number;
  court: string;
  period: string;
  rewardWei: string;
};

const CASES: Case[] = [
  {
    id: 1024,
    court: "General Court",
    period: "Vote",
    rewardWei: "25000000000000000",
  },
  {
    id: 1025,
    court: "Blockchain Court",
    period: "Evidence",
    rewardWei: "1500000000000000000",
  },
  {
    id: 1026,
    court: "Curation Court",
    period: "Appeal",
    rewardWei: "50000000000000",
  },
];

const COLUMNS: DataTableColumn<Case>[] = [
  { key: "id", header: "Case" },
  { key: "court", header: "Court" },
  { key: "period", header: "Period" },
];

/** The reward in a custom cell: the kit `TokenAmount`, right-aligned. */
const REWARD: DataTableColumn<Case> = {
  key: "reward",
  header: "Reward",
  align: "right",
  render: (c) => <TokenAmount value={c.rewardWei} symbol="ETH" />,
};

/**
 * Library defect: the header text inherits SecondaryText #999999 from the
 * `thead`, 2.7:1 on its LightBackground fill. The audit reports the `th`,
 * which carries no class of its own, so the shared SECONDARY_TEXT_LIGHT
 * (matched on the class) does not cover it.
 */
const HEADER_TEXT_LIGHT = {
  rule: "color-contrast",
  selector: "thead th",
  reason:
    "Library defect: DataTable header text inherits SecondaryText #999999 from the thead, 2.7:1 on LightBackground.",
  source: "kit/src/data.tsx:241",
  themes: ["light"],
} satisfies A11yException;

const CaseTable = DataTable<Case>;

const meta = {
  component: CaseTable,
  title: "Kit/Data/DataTable",
  tags: ["autodocs"],
  parameters: a11yExceptions(HEADER_TEXT_LIGHT),
  decorators: [
    (Story) => (
      <div className="w-[800px]">
        <Story />
      </div>
    ),
  ],
  args: {
    columns: [...COLUMNS, REWARD],
    rows: CASES,
    rowKey: (c) => c.id,
  },
} satisfies Meta<typeof CaseTable>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** The table's rows without the header row. */
const bodyRows = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole("row")
    .filter((row) => row.closest("tbody"));

// Found by structure, not by class: a class named in a story file is scanned
// into the library's CSS.
const skeletonBars = (canvasElement: HTMLElement) =>
  Array.from(
    canvasElement.querySelectorAll<HTMLElement>('div[aria-hidden="true"]'),
  );

const expectHeaders = async (canvasElement: HTMLElement) => {
  const headers = within(canvasElement).getAllByRole("columnheader");
  await expect(headers.map((th) => th.textContent)).toEqual([
    "Case",
    "Court",
    "Period",
    "Reward",
  ]);
};

export const Rows: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("table")).toBeVisible();
    await expectHeaders(canvasElement);
    const rows = bodyRows(canvasElement);
    await expect(rows).toHaveLength(3);
    // a cell without `render` shows String(row[key])
    await expect(
      within(rows[0])
        .getAllByRole("cell")
        .map((td) => td.textContent),
    ).toEqual(["1024", "General Court", "Vote", "0.025 ETH"]);
    // rows are not pressable without onRowPress
    await expect(rows[0]).not.toHaveAttribute("tabindex");
    await expect(skeletonBars(canvasElement)).toHaveLength(0);
  },
};

/** While loading, three skeleton rows under the headers; `empty` is not shown. */
export const Loading: Story = {
  args: {
    ...Rows.args,
    rows: [],
    isLoading: true,
    empty: <EmptyState title="No cases" />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectHeaders(canvasElement);
    const rows = bodyRows(canvasElement);
    await expect(rows).toHaveLength(3);
    for (const row of rows) {
      // one cell across all four columns, holding one pulsing bar
      const cells = within(row).getAllByRole("cell");
      await expect(cells).toHaveLength(1);
      await expect(cells[0]).toHaveAttribute("colspan", "4");
    }
    const bars = skeletonBars(canvasElement);
    await expect(bars).toHaveLength(3);
    await expect(getComputedStyle(bars[0]).animationName).toBe("pulse");
    await expect(canvas.queryByText("No cases")).toBeNull();
  },
};

/** Loading with rows already there still shows the skeleton rows only. */
export const LoadingWithRows: Story = {
  args: {
    ...Rows.args,
    isLoading: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(bodyRows(canvasElement)).toHaveLength(3);
    await expect(skeletonBars(canvasElement)).toHaveLength(3);
    await expect(canvas.queryByText("General Court")).toBeNull();
  },
};

/** No rows and not loading: the headers, then `empty` under the table. */
export const Empty: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    ...Rows.args,
    rows: [],
    empty: <EmptyState title="No cases" description="Try another court." />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectHeaders(canvasElement);
    await expect(bodyRows(canvasElement)).toHaveLength(0);
    const title = canvas.getByText("No cases");
    await expect(title).toBeVisible();
    await expect(canvas.getByText("Try another court.")).toBeVisible();
    // under the table, inside its bordered box
    const table = canvas.getByRole("table");
    await expect(table).not.toContainElement(title);
    await expect(table.parentElement).toContainElement(title);
    await expect(title.getBoundingClientRect().top).toBeGreaterThan(
      table.getBoundingClientRect().bottom,
    );
  },
};

const openCase = fn();
const openDetails = fn();

/** A link, button or field inside a pressable row keeps its own action. */
const DETAILS: DataTableColumn<Case> = {
  key: "details",
  header: "Actions",
  align: "right",
  render: (c) => (
    <Button
      small
      variant="secondary"
      text={`Details of case ${c.id}`}
      onPress={() => openDetails(c.id)}
    />
  ),
};

/** `onRowPress`: a click on the row, or Enter or Space on the focused row. */
export const PressableRows: Story = {
  parameters: a11yExceptions(PRIMARY_BLUE_TEXT_LIGHT),
  args: {
    ...Rows.args,
    columns: [...COLUMNS, DETAILS],
    onRowPress: (c) => openCase(c.id),
  },
  play: async ({ canvasElement, step }) => {
    openCase.mockClear();
    openDetails.mockClear();
    const canvas = within(canvasElement);
    const rows = bodyRows(canvasElement);
    // each row joins the tab order
    for (const row of rows) await expect(row).toHaveAttribute("tabindex", "0");

    await step("a click on a row presses it", async () => {
      await userEvent.click(
        within(rows[1]).getByRole("cell", { name: "1025" }),
      );
      await expect(openCase).toHaveBeenCalledTimes(1);
      await expect(openCase).toHaveBeenLastCalledWith(1025);
    });

    await step("Enter and Space on the focused row press it", async () => {
      (document.activeElement as HTMLElement | null)?.blur();
      await userEvent.tab();
      await expect(rows[0]).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect(openCase).toHaveBeenCalledTimes(2);
      await expect(openCase).toHaveBeenLastCalledWith(1024);
      await userEvent.keyboard(" ");
      await expect(openCase).toHaveBeenCalledTimes(3);
      await expect(openCase).toHaveBeenLastCalledWith(1024);
    });

    await step("a button in the row is left to the button", async () => {
      const details = canvas.getByRole("button", {
        name: "Details of case 1026",
      });
      await userEvent.click(details);
      await expect(openDetails).toHaveBeenCalledTimes(1);
      await expect(openDetails).toHaveBeenLastCalledWith(1026);
      await expect(openCase).toHaveBeenCalledTimes(3);
      // Enter on the focused button is the button's too
      await expect(details).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect(openDetails).toHaveBeenCalledTimes(2);
      await expect(openCase).toHaveBeenCalledTimes(3);
    });
  },
};

/**
 * `align: "right"` on the reward column; `width` on all columns but the court,
 * which takes the rest of the row.
 */
export const AlignedAndFixedWidths: Story = {
  args: {
    ...Rows.args,
    columns: [
      { key: "id", header: "Case", width: 96 },
      { key: "court", header: "Court" },
      { key: "period", header: "Period", width: "8rem" },
      { ...REWARD, width: 160 },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const headers = canvas.getAllByRole("columnheader");
    const widths = headers.map((th) => th.getBoundingClientRect().width);
    await expect(widths[0]).toBe(96);
    await expect(widths[2]).toBe(128);
    await expect(widths[3]).toBe(160);
    // the table fills the 800 px box, less its 1 px border on each side
    await expect(widths.reduce((sum, w) => sum + w, 0)).toBe(798);
    // the reward column's header and cells are right-aligned, the others left
    const rewardCells = bodyRows(canvasElement).map(
      (row) => within(row).getAllByRole("cell")[3],
    );
    for (const el of [headers[3], ...rewardCells])
      await expect(getComputedStyle(el).textAlign).toBe("right");
    await expect(getComputedStyle(headers[1]).textAlign).toBe("left");
  },
};

/** `render` puts any node in a cell: here a kit `TokenAmount`. */
export const CustomCell: Story = {
  args: {
    ...Rows.args,
    columns: [{ key: "id", header: "Case" }, REWARD],
  },
  play: async ({ canvasElement }) => {
    const rewards = bodyRows(canvasElement).map(
      (row) => within(row).getAllByRole("cell")[1],
    );
    await expect(rewards.map((td) => td.textContent)).toEqual([
      "0.025 ETH",
      "1.5 ETH",
      "<0.0001 ETH",
    ]);
    // the cell holds the rendered element, not a string of it
    await expect(rewards[0].firstElementChild?.tagName).toBe("SPAN");
  },
};
