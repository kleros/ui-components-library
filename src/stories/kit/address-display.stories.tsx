import type { Meta, StoryObj } from "@storybook/react";
import { expect, spyOn, userEvent, waitFor, within } from "@storybook/test";

import { IPreviewArgs, hoverForTooltip, waitForTooltipHidden } from "../utils";

import { AddressDisplay } from "../../../kit/src/data";

const ADDRESS = "0x1234567890abcdef1234567890abcdef12345678";

const meta = {
  component: AddressDisplay,
  title: "Kit/Data/AddressDisplay",
  tags: ["autodocs"],
  // The clipboard API needs a user permission in headless browsers, so it is
  // stubbed for every story and restored afterwards, as in the core Copiable's
  // stories.
  beforeEach: () => {
    const writeText = spyOn(navigator.clipboard, "writeText").mockResolvedValue(
      undefined,
    );
    return () => writeText.mockRestore();
  },
  args: {
    address: ADDRESS,
  },
} satisfies Meta<typeof AddressDisplay>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/**
 * Hovers the shortened address and asserts that its tooltip holds the full
 * address, then lets the tooltip close.
 */
const expectFullAddressTooltip = async (trigger: HTMLElement) => {
  const tooltip = await hoverForTooltip(userEvent, trigger);
  await expect(tooltip).toHaveTextContent(ADDRESS);
  await userEvent.unhover(trigger);
  await waitForTooltipHidden();
};

/** Clicks the copy button and asserts the full address was copied. */
const expectCopiesFullAddress = async (
  canvasElement: HTMLElement,
  copyName: string,
) => {
  const canvas = within(canvasElement);
  const copy = canvas.getByRole("button", { name: copyName });
  await userEvent.click(copy);
  await expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
  await expect(navigator.clipboard.writeText).toHaveBeenCalledWith(ADDRESS);
  await waitFor(() =>
    expect(canvas.getByRole("status")).toHaveTextContent("Copied"),
  );
  await userEvent.unhover(copy);
  // let the copy button's tooltip close before the axe check runs
  await waitForTooltipHidden();
};

export const Default: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    // four characters kept on each side; the full address is not on screen
    const trigger = canvas.getByRole("button", { name: "0x1234…5678" });
    await expect(trigger).toBeVisible();
    await expect(canvas.queryByText(ADDRESS)).toBeNull();
    // no explorerUrl, no link
    await expect(canvas.queryByRole("link")).toBeNull();

    await step("hovering the address shows the full address", async () => {
      await expectFullAddressTooltip(trigger);
    });

    await step("the copy button copies the full address", async () => {
      await expectCopiesFullAddress(canvasElement, "Copy address");
    });
  },
};

/** `chars` sets the characters kept on each side. */
export const Chars: Story = {
  args: {
    ...Default.args,
    chars: 6,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "0x123456…345678" }),
    ).toBeVisible();
  },
};

export const WithExplorerLink: Story = {
  args: {
    ...Default.args,
    explorerUrl: "https://etherscan.io",
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "0x1234…5678" });
    const link = canvas.getByRole("link", {
      name: `View ${ADDRESS} on the explorer`,
    });

    await step("the link goes to the address on the explorer", async () => {
      await expect(link).toHaveAttribute(
        "href",
        `https://etherscan.io/address/${ADDRESS}`,
      );
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
      await expect(link).toHaveTextContent("↗");
    });

    await step(
      "the link follows the address, outside its trigger",
      async () => {
        await expect(trigger).not.toContainElement(link);
        await expect(
          trigger.compareDocumentPosition(link) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        await expect(
          canvas.getByRole("button", { name: "Copy address" }),
        ).not.toContainElement(link);
      },
    );

    await step("the address keeps its tooltip and copy button", async () => {
      await expectFullAddressTooltip(trigger);
      await expectCopiesFullAddress(canvasElement, "Copy address");
    });
  },
};

/** `copyInfo` names the copy button and is its tooltip. */
export const OwnCopyText: Story = {
  args: {
    ...Default.args,
    copyInfo: "Copy juror address",
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const copy = canvas.getByRole("button", { name: "Copy juror address" });
    await expect(
      canvas.queryByRole("button", { name: "Copy address" }),
    ).toBeNull();

    await step("hovering the copy button shows the text", async () => {
      const tooltip = await hoverForTooltip(userEvent, copy);
      await expect(tooltip).toHaveTextContent("Copy juror address");
      await userEvent.unhover(copy);
      await waitForTooltipHidden();
    });

    await step("the copy button copies the full address", async () => {
      await expectCopiesFullAddress(canvasElement, "Copy juror address");
    });
  },
};
