import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { ChainGuard } from "../../../kit/src/app";
import { a11yExceptions } from "../a11y";
import { WHITE_ON_BLUE_LIGHT } from "../a11y-defects";

const ARBITRUM_ONE = 42161;
const ETHEREUM = 1;
const GUARDED = "Stake form";

const meta = {
  component: ChainGuard,
  title: "Kit/App/ChainGuard",
  tags: ["autodocs"],
  // The prompt card fills its container.
  decorators: [
    (Story) => (
      <div className="w-[400px]">
        <Story />
      </div>
    ),
  ],
  args: {
    isConnected: false,
    requiredChainId: ARBITRUM_ONE,
    chainName: "Arbitrum One",
    children: <p>{GUARDED}</p>,
  },
} satisfies Meta<typeof ChainGuard>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

/** Fresh spies for each story (kept out of `meta`, whose inferred type must stay nameable). */
const handlers = () => ({ onConnect: fn(), onSwitchChain: fn() });

const expectNoChildren = async (canvasElement: HTMLElement) =>
  expect(within(canvasElement).queryByText(GUARDED)).toBeNull();

/** The prompt's one button calls `called` on click and on Enter, never `other`. */
const expectButtonCalls = async (
  button: HTMLElement,
  called: () => void,
  other: () => void,
) => {
  await userEvent.click(button);
  await expect(called).toHaveBeenCalledTimes(1);
  button.blur();
  await userEvent.tab();
  await expect(button).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect(called).toHaveBeenCalledTimes(2);
  await expect(other).not.toHaveBeenCalled();
  button.blur();
};

export const NotConnected: Story = {
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    themeUI: "light",
    backgroundUI: "light",
    ...handlers(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Connect a wallet to continue."),
    ).toBeVisible();
    const buttons = canvas.getAllByRole("button");
    await expect(buttons).toHaveLength(1);
    await expect(buttons[0]).toHaveAccessibleName("Connect wallet");
    await expectNoChildren(canvasElement);
    await expectButtonCalls(buttons[0], args.onConnect, args.onSwitchChain);
  },
};

export const WrongChain: Story = {
  parameters: a11yExceptions(WHITE_ON_BLUE_LIGHT),
  args: {
    ...NotConnected.args,
    isConnected: true,
    chainId: ETHEREUM,
    ...handlers(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Switch your wallet to Arbitrum One to continue."),
    ).toBeVisible();
    const buttons = canvas.getAllByRole("button");
    await expect(buttons).toHaveLength(1);
    await expect(buttons[0]).toHaveAccessibleName("Switch to Arbitrum One");
    await expectNoChildren(canvasElement);
    await expectButtonCalls(buttons[0], args.onSwitchChain, args.onConnect);
  },
};

/** While the wallet connects, a spinner takes the prompt's place. */
export const Connecting: Story = {
  args: {
    ...NotConnected.args,
    isConnecting: true,
    ...handlers(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("status", { name: "Connecting wallet" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(canvas.queryByText(/to continue\.$/)).toBeNull();
    await expectNoChildren(canvasElement);
  },
};

/** Connected on the required chain: the children alone, no card. */
export const ConnectedOnRightChain: Story = {
  args: {
    ...NotConnected.args,
    isConnected: true,
    chainId: ARBITRUM_ONE,
    ...handlers(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const guarded = canvas.getByText(GUARDED);
    await expect(guarded).toBeVisible();
    // rendered as given, straight into the container
    await expect(guarded.tagName).toBe("P");
    await expect(guarded.parentElement?.childElementCount).toBe(1);
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(canvas.queryByRole("status")).toBeNull();
    await expect(canvas.queryByText(/to continue\.$/)).toBeNull();
    await expect(args.onConnect).not.toHaveBeenCalled();
    await expect(args.onSwitchChain).not.toHaveBeenCalled();
  },
};
