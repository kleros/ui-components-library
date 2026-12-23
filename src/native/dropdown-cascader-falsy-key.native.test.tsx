import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";

import DropdownCascader from "../lib/dropdown/cascader";

afterEach(cleanup);

// Kleros courts count from 0, so the General Court's id is the number 0.
const courts = (id: number | string) => [
  {
    label: "General Court",
    id,
    itemValue: 0,
    children: [
      { label: "Blockchain", id: "blockchain", itemValue: 1 },
      { label: "Marketing", id: "marketing", itemValue: 2 },
    ],
  },
  { label: "Curation", id: "curation", itemValue: 3 },
];

test.each([
  ["defaultSelectedKey", 0],
  ["selectedKey", 0],
  ["defaultSelectedKey", ""],
  ["selectedKey", ""],
])("opens on the branch of a preset %s of %j", async (prop, id) => {
  const callback = vi.fn();
  render(
    <DropdownCascader
      aria-label="Court"
      items={courts(id)}
      callback={callback}
      {...{ [prop]: id }}
    />,
  );
  const trigger = screen.getByRole("button", { name: /Court/ });
  expect(trigger.textContent).toBe("General Court");
  await userEvent.click(trigger);

  const root = await screen.findByRole("row", { name: /^General Court/ });
  await waitFor(() =>
    expect(root.getAttribute("aria-expanded"), "branch open").toBe("true"),
  );
  expect(root.getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("row", { name: "Blockchain" })).toBeTruthy();

  await userEvent.click(
    screen.getByRole("button", { name: /Select\s+General Court/ }),
  );
  expect(callback).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id, label: "General Court" }),
  );
});
