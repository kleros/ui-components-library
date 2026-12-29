import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { AppHeader, Band, Page, Section } from "../../../kit/src/layout";

const meta = {
  component: Band,
  title: "Kit/Layout/Band",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  // Between the header and the page, as the doc places it.
  render: (args) => (
    <>
      <AppHeader brand="Tidewatch" />
      <Band {...args} />
      <Page>
        <Section title="Courts">
          <p>Jurors stake in a court to be drawn for its cases.</p>
        </Section>
      </Page>
    </>
  ),
} satisfies Meta<typeof Band>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

// The doc asks for the text token on each heading and paragraph on a coloured surface.
const hero = (
  <>
    <h1 className="text-klerosUIComponentsPrimaryText text-2xl font-semibold">
      Stake in a court
    </h1>
    <p className="text-klerosUIComponentsPrimaryText">
      Jurors who stake are drawn to rule on cases.
    </p>
  </>
);

/** Band, its content box and the Page, found by structure. */
const parts = (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const band = canvasElement.querySelector("section") as HTMLElement;
  const heading = within(band).getByRole("heading", { level: 1 });
  return {
    band,
    content: heading.parentElement as HTMLElement,
    heading,
    header: canvas.getByRole("banner"),
    main: canvas.getByRole("main"),
  };
};

/** A full-width section between the header and the page, its content lined up with the Page's. */
const bandPlay =
  (paddingY: string): Story["play"] =>
  async ({ canvasElement, step }) => {
    const { band, content, heading, header, main } = parts(canvasElement);

    await step(
      "a full-width section between the header and the page",
      async () => {
        await expect(band.tagName).toBe("SECTION");
        const parent = band.parentElement as HTMLElement;
        const parentStyle = getComputedStyle(parent);
        const bandBox = band.getBoundingClientRect();
        await expect(bandBox.width).toBeCloseTo(
          parent.clientWidth -
            parseFloat(parentStyle.paddingLeft) -
            parseFloat(parentStyle.paddingRight),
          1,
        );
        await expect(bandBox.top).toBeCloseTo(
          header.getBoundingClientRect().bottom,
          1,
        );
        await expect(main.getBoundingClientRect().top).toBeCloseTo(
          bandBox.bottom,
          1,
        );
        await expect(getComputedStyle(band).backgroundColor).not.toBe(
          "rgba(0, 0, 0, 0)",
        );
      },
    );

    await step("vertical padding on the full-width row", async () => {
      const style = getComputedStyle(band);
      await expect(style.paddingTop).toBe(paddingY);
      await expect(style.paddingBottom).toBe(paddingY);
    });

    await step("the content lines up with the Page's", async () => {
      const contentBox = content.getBoundingClientRect();
      const mainBox = main.getBoundingClientRect();
      await expect(contentBox.left).toBeCloseTo(mainBox.left, 1);
      await expect(contentBox.right).toBeCloseTo(mainBox.right, 1);
      const sectionTitle = within(main).getByRole("heading", { level: 2 });
      await expect(heading.getBoundingClientRect().left).toBeCloseTo(
        sectionTitle.getBoundingClientRect().left,
        1,
      );
    });
  };

/** The default padding, 32 px above and below. */
export const BetweenHeaderAndPage: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "white",
    className: "bg-klerosUIComponentsMediumBlue",
    children: hero,
  },
  play: bandPlay("32px"),
};

/** A className padding replaces the default one, not adds to it. */
export const OwnPadding: Story = {
  args: {
    ...BetweenHeaderAndPage.args,
    className: "bg-klerosUIComponentsMediumBlue py-4",
  },
  play: bandPlay("16px"),
};
