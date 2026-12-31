import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Container, Page } from "../../../kit/src/layout";

const meta = {
  component: Container,
  title: "Kit/Layout/Container",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Container>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** A full-width coloured row whose content sits in a Container, above a Page. */
export const AboveAPage: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
    className: "py-2",
    children: <p className="text-sm">Testnet: cases here use test tokens.</p>,
  },
  render: (args) => (
    <>
      <div className="bg-klerosUIComponentsMediumBlue">
        <Container {...args} />
      </div>
      <Page title="Cases">
        <p>Case #1024 waits for its jurors.</p>
      </Page>
    </>
  ),
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const notice = canvas.getByText("Testnet: cases here use test tokens.");
    const container = notice.parentElement as HTMLElement;
    const row = container.parentElement as HTMLElement;
    const main = canvas.getByRole("main");
    const title = within(main).getByRole("heading", { level: 1 });

    await step(
      "the row is full width, the Container sits inside it",
      async () => {
        const parent = row.parentElement as HTMLElement;
        const parentStyle = getComputedStyle(parent);
        await expect(row.getBoundingClientRect().width).toBeCloseTo(
          parent.clientWidth -
            parseFloat(parentStyle.paddingLeft) -
            parseFloat(parentStyle.paddingRight),
          1,
        );
        const rowBox = row.getBoundingClientRect();
        const containerBox = container.getBoundingClientRect();
        await expect(containerBox.left).toBeGreaterThanOrEqual(rowBox.left);
        await expect(containerBox.right).toBeLessThanOrEqual(rowBox.right);
      },
    );

    await step("lines up with the Page's content", async () => {
      const containerBox = container.getBoundingClientRect();
      const mainBox = main.getBoundingClientRect();
      await expect(containerBox.left).toBeCloseTo(mainBox.left, 1);
      await expect(containerBox.right).toBeCloseTo(mainBox.right, 1);
      const containerStyle = getComputedStyle(container);
      const mainStyle = getComputedStyle(main);
      await expect(containerStyle.paddingLeft).toBe(mainStyle.paddingLeft);
      await expect(containerStyle.paddingRight).toBe(mainStyle.paddingRight);
      // the text starts where the Page's title starts
      await expect(notice.getBoundingClientRect().left).toBeCloseTo(
        title.getBoundingClientRect().left,
        1,
      );
    });
  },
};
