import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, waitFor, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import { Countdown } from "../../../kit/src/time";
import { a11yExceptions } from "../a11y";
import { SECONDARY_TEXT_LIGHT } from "../a11y-defects";

const meta = {
  component: Countdown,
  title: "Kit/Time/Countdown",
  tags: ["autodocs"],
} satisfies Meta<typeof Countdown>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

// Fixed moments, with the zone: a string without one is read as local time.
const DEADLINE = "2026-10-31T16:12:00Z";
const NOW = "2026-10-29T12:00:00Z";

const timeElement = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("time");

/** A theme colour as the browser computes it, in the current theme. */
const themeColour = (name: string) => {
  const probe = document.createElement("span");
  probe.style.color = `var(--klerosUIComponents${name})`;
  document.body.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
};

/** The `time` element: the deadline as `dateTime` and as a UTC `title`. */
const expectDeadline = async (
  time: HTMLElement,
  iso: string,
  title: string,
) => {
  await expect(time.tagName).toBe("TIME");
  await expect(time).toHaveAttribute("datetime", iso);
  await expect(time).toHaveAttribute("title", title);
};

/**
 * `2d 4h 12m` from the JSDoc example: three units from the largest. Bare, with
 * no parent text colour: the text is still PrimaryText in both themes.
 */
export const Short: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    deadline: DEADLINE,
    now: NOW,
  },
  play: async ({ canvasElement }) => {
    const time = timeElement(canvasElement);
    await expect(time.textContent).toBe("2d 4h 12m");
    await expectDeadline(
      time,
      "2026-10-31T16:12:00.000Z",
      "2026-10-31 16:12 UTC",
    );
    // digits of one width, so the text does not shift as it counts. The
    // value's full name is a utility class: written here, Tailwind would scan
    // it into the library's CSS.
    await expect(getComputedStyle(time).fontVariantNumeric).toMatch(
      /^tabular-/,
    );
    // its own colour, not the browser's default black
    await expect(getComputedStyle(time).color).toBe(themeColour("PrimaryText"));
  },
};

/**
 * In a muted line, such as a `KeyValueList` hint: a colour class in
 * `className` replaces the PrimaryText default, so the time is as muted as the
 * words around it.
 */
export const InMutedLine: Story = {
  parameters: a11yExceptions(SECONDARY_TEXT_LIGHT),
  args: {
    ...Short.args,
    className: "text-klerosUIComponentsSecondaryText",
  },
  render: (args) => (
    <p className="text-klerosUIComponentsSecondaryText text-sm">
      Voting ends in <Countdown {...args} />
    </p>
  ),
  play: async ({ canvasElement }) => {
    const time = timeElement(canvasElement);
    await expect(time.textContent).toBe("2d 4h 12m");
    // one text colour class, the one given: the default is merged away
    await expect(time).not.toHaveClass("text-klerosUIComponentsPrimaryText");
    await expect(getComputedStyle(time).color).toBe(
      themeColour("SecondaryText"),
    );
  },
};

/** The same moments as milliseconds: two units, in words. */
export const Long: Story = {
  args: {
    ...Short.args,
    deadline: Date.parse(DEADLINE),
    now: Date.parse(NOW),
    format: "long",
  },
  play: async ({ canvasElement }) => {
    const time = timeElement(canvasElement);
    await expect(time.textContent).toBe("2 days 4 hours");
    await expectDeadline(
      time,
      "2026-10-31T16:12:00.000Z",
      "2026-10-31 16:12 UTC",
    );
  },
};

/** A deadline already passed: the default text, and `onEnd` on mount. */
export const Ended: Story = {
  args: {
    ...Short.args,
    deadline: "2026-10-29T11:00:00Z",
    now: NOW,
    onEnd: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const time = timeElement(canvasElement);
    await expect(time.textContent).toBe("Ended");
    await expectDeadline(
      time,
      "2026-10-29T11:00:00.000Z",
      "2026-10-29 11:00 UTC",
    );
    // called from an effect, with the fixed now too
    await waitFor(() => expect(args.onEnd).toHaveBeenCalledTimes(1));
  },
};

export const OwnEndedText: Story = {
  args: {
    ...Ended.args,
    onEnd: undefined,
    overText: "Voting closed",
  },
  play: async ({ canvasElement }) => {
    const time = timeElement(canvasElement);
    await expect(time.textContent).toBe("Voting closed");
    await expectDeadline(
      time,
      "2026-10-29T11:00:00.000Z",
      "2026-10-29 11:00 UTC",
    );
  },
};

const LIVE_MS_LEFT = (4 * 3600 + 12 * 60 + 30) * 1000;

/** Sets the deadline when it mounts, so the story starts at the same time left. */
function LiveCountdown(props: React.ComponentProps<typeof Countdown>) {
  const [deadline] = useState(() => Date.now() + LIVE_MS_LEFT);
  return <Countdown {...props} deadline={deadline} />;
}

/**
 * The live clock: no `now`, so it counts down every second, from 4h 12m 30s
 * when it mounts. Its text depends on the time it runs, so the play checks only
 * its shape, and Chromatic does not snapshot it. Ticking and the live `onEnd`
 * need fake time: a unit or browser test, not a play.
 */
export const Live: Story = {
  parameters: { chromatic: { disableSnapshot: true } },
  argTypes: { deadline: { control: false }, now: { control: false } },
  args: {
    ...Short.args,
    now: undefined,
  },
  render: (args) => <LiveCountdown {...args} />,
  play: async ({ canvasElement }) => {
    const time = timeElement(canvasElement);
    // its shape only: under a day, three units from the hours
    await expect(time.textContent).toMatch(/^\d+h \d+m \d+s$/);
    await expect(time).toHaveAttribute("datetime");
  },
};
