import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { userEvent } from "@vitest/browser/context";

import { ListBox, ListBoxItem } from "react-aria-components";

import DropdownCascader from "../lib/dropdown/cascader";
import { DropdownCascader as dropdownCascaderStory } from "../stories/dropdown-cascader.stories";

afterEach(cleanup);

const probeItems = [
  {
    label: "Courts",
    id: "courts",
    itemValue: 0,
    children: [1, 2, 3].map((n) => ({
      label: `Court ${n}`,
      id: `court-${n}`,
      itemValue: n,
    })),
  },
  ...[1, 2, 3, 4].map((n) => ({
    label: `Root ${n}`,
    id: `root-${n}`,
    itemValue: 10 + n,
  })),
];

const focusedKey = () =>
  document.activeElement?.closest("[data-key]")?.getAttribute("data-key");

async function openProbe() {
  render(
    <DropdownCascader
      aria-label="Court"
      items={probeItems}
      callback={() => {}}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: /Court/ }));
  await userEvent.click(await screen.findByRole("row", { name: /^Courts/ }));
  await screen.findByRole("row", { name: /^Court 3/ });
}

const TIME_LIMIT_MS = 2000;

async function pressWithinTime(key: string) {
  const original = Element.prototype.getBoundingClientRect;
  const start = performance.now();
  Element.prototype.getBoundingClientRect = function (this: Element) {
    if (performance.now() - start > TIME_LIMIT_MS)
      throw new Error("key handler did not end");
    return original.call(this);
  };
  const swallow = (e: ErrorEvent) => e.preventDefault();
  window.addEventListener("error", swallow);
  try {
    await userEvent.keyboard(key);
  } finally {
    window.removeEventListener("error", swallow);
    Element.prototype.getBoundingClientRect = original;
  }
  return performance.now() - start;
}

async function press(key: string, times = 1) {
  const keys: (string | null | undefined)[] = [];
  for (let i = 0; i < times; i++) {
    await userEvent.keyboard(key);
    keys.push(focusedKey());
  }
  return keys;
}

test("ArrowDown walks past the last child of an open branch to the next top-level row", async () => {
  await openProbe();
  await userEvent.keyboard("{Home}");
  const walked = [focusedKey(), ...(await press("{ArrowDown}", 5))];
  expect(walked).toEqual([
    "courts",
    "court-1",
    "court-2",
    "court-3",
    "root-1",
    "root-2",
  ]);
});

test("ArrowUp walks back past the first top-level row into the open branch", async () => {
  await openProbe();
  await userEvent.keyboard("{Home}");
  await press("{ArrowDown}", 5);
  expect(await press("{ArrowUp}", 3)).toEqual(["root-1", "court-3", "court-2"]);
});

test("PageUp moves focus from the last row within 2 s", async () => {
  await openProbe();
  await userEvent.keyboard("{End}");
  expect(focusedKey()).toBe("root-4");
  const ms = await pressWithinTime("{PageUp}");
  expect(ms).toBeLessThan(TIME_LIMIT_MS);
  expect(focusedKey()).toBeTruthy();
  expect(focusedKey()).not.toBe("root-4");
});

test("PageDown moves focus in the story's items within 2 s", async () => {
  render(
    <DropdownCascader
      aria-label="Court"
      items={dropdownCascaderStory.args!.items!}
      callback={() => {}}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: /Court/ }));
  await userEvent.click(
    await screen.findByRole("row", { name: /^General Court/ }),
  );
  await userEvent.click(
    await screen.findByRole("row", { name: /^Blockchain/ }),
  );
  await screen.findByRole("row", { name: /^Technical/ });
  await userEvent.keyboard("{Home}");
  const before = focusedKey();
  const ms = await pressWithinTime("{PageDown}");
  expect(ms).toBeLessThan(TIME_LIMIT_MS);
  expect(focusedKey()).toBeTruthy();
  expect(focusedKey()).not.toBe(before);
});

test("a column-reverse list still reads as reversed: ArrowUp goes to the next item, which sits above", async () => {
  render(
    <ListBox
      aria-label="Reversed"
      autoFocus="first"
      style={{ display: "flex", flexDirection: "column-reverse" }}
    >
      {["a", "b", "c"].map((id) => (
        <ListBoxItem key={id} id={id}>
          {id}
        </ListBoxItem>
      ))}
    </ListBox>,
  );
  await screen.findByRole("option", { name: "a" });
  expect(await press("{ArrowUp}", 2)).toEqual(["b", "c"]);
  expect(await press("{ArrowDown}", 1)).toEqual(["b"]);
});
