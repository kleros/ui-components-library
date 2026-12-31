import React, { useState } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";

import DropdownCascader from "../lib/dropdown/cascader";
import Modal from "../lib/container/modal";

afterEach(cleanup);

const items = [
  {
    label: "General Court",
    id: 0,
    itemValue: 0,
    children: [
      { label: "Blockchain", id: 1, itemValue: 1 },
      { label: "Marketing", id: 2, itemValue: 2 },
    ],
  },
  { label: "Curation", id: 3, itemValue: 3 },
  { label: "Closed", id: 4, itemValue: 4 },
];

const popup = () => screen.queryByRole("dialog", { name: "dropdown-dialog" });
// The open popup hides the modal from assistive technology, so look past that.
const modal = () =>
  screen.queryByRole("dialog", { name: "Stake", hidden: true });
const row = (name: string) =>
  screen.findByRole("row", {
    name: (accessibleName: string) => accessibleName.startsWith(name),
  });
const noSelection = () => screen.getByRole("button", { name: "No Selection" });

/** What the user did in the popup before Escape, and where that leaves the focus. */
const before: [string, () => Promise<void>, focus: () => Element | null][] = [
  ["opening it", async () => {}, () => rowOf("General Court")],
  [
    "picking a row without confirming",
    async () => {
      await userEvent.click(await row("General Court"));
      await userEvent.click(await row("Blockchain"));
    },
    () => rowOf("Blockchain"),
  ],
  [
    "opening a branch by its arrow",
    async () => {
      const root = await row("General Court");
      await userEvent.click(root.querySelector("button")!);
      await row("Blockchain");
    },
    () => rowOf("General Court"),
  ],
  [
    "moving to the Select button",
    async () => {
      await userEvent.click(await row("Curation"));
      await userEvent.keyboard("{Tab}");
    },
    () => screen.getByRole("button", { name: /Select\s+Curation/ }),
  ],
  [
    "a click on the disabled confirm button",
    async () => userEvent.click(noSelection(), { force: true }),
    popup,
  ],
  [
    "a click beside the confirm button",
    async () =>
      userEvent.click(noSelection().parentElement!, {
        position: { x: 4, y: 4 },
      }),
    popup,
  ],
  [
    "a click on a disabled row",
    async () => userEvent.click(await row("Closed"), { force: true }),
    () => rowOf("General Court"),
  ],
];

const rowOf = (name: string) =>
  screen
    .getAllByRole("row")
    .find(({ textContent }) => textContent!.startsWith(name))!;

function Field({ callback, ...props }: { callback: () => void }) {
  return (
    <DropdownCascader
      aria-label="Court"
      placeholder="Pick"
      disabledKeys={[4]}
      {...{ items, callback }}
      {...props}
    />
  );
}

function FieldInModal(props: React.ComponentProps<typeof Field>) {
  const [isOpen, setOpen] = useState(true);
  return (
    <Modal isOpen={isOpen} onOpenChange={setOpen} ariaLabel="Stake">
      <Field {...props} />
    </Modal>
  );
}

const open = async () => {
  const trigger = await screen.findByRole("button", { name: /Court/ });
  await userEvent.click(trigger);
  await row("General Court");
  // a forced click doesn't wait for the open animation to end
  await Promise.all(document.getAnimations().map(({ finished }) => finished));
  return trigger;
};

test.each(before)(
  "Escape after %s closes the popup and changes nothing",
  async (_, act, focus) => {
    const callback = vi.fn();
    render(<Field callback={callback} />);
    const trigger = await open();
    await act();
    await waitFor(() =>
      expect(focus()!.contains(document.activeElement)).toBe(true),
    );

    await userEvent.keyboard("{Escape}");
    await expect.poll(popup, { message: "popup closed" }).toBeNull();
    await expect.poll(() => document.activeElement).toBe(trigger);
    expect(trigger.textContent).toBe("Pick");
    expect(callback).not.toHaveBeenCalled();
  },
);

test.each(before)(
  "in a Modal, Escape after %s closes the popup only",
  async (_, act, focus) => {
    render(<FieldInModal callback={() => {}} />);
    const trigger = await open();
    await act();
    await waitFor(() =>
      expect(focus()!.contains(document.activeElement)).toBe(true),
    );

    await userEvent.keyboard("{Escape}");
    await expect.poll(popup, { message: "popup closed" }).toBeNull();
    await expect.poll(() => document.activeElement).toBe(trigger);
    expect(modal()).not.toBeNull();

    // the next one is the modal's
    await userEvent.keyboard("{Escape}");
    await expect.poll(modal, { message: "modal closed" }).toBeNull();
  },
);

test("Escape closes a popup that opens on a preset item", async () => {
  render(<Field callback={() => {}} {...{ defaultSelectedKey: 1 }} />);
  const trigger = await open();
  await waitFor(() => expect(document.activeElement).toBe(rowOf("Blockchain")));

  await userEvent.keyboard("{Escape}");
  await expect.poll(popup, { message: "popup closed" }).toBeNull();
  expect(trigger.textContent).toBe("Blockchain");
});
