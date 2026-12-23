import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import Steps from "../lib/progress/steps";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const items = [
  { title: "Terms", subitems: ["Deadline"] },
  { title: "Payment" },
  { title: "Review" },
];

// React warns about an attribute's name once per page, so these stay in a file
// of their own, where no other test can use the warning up.
test.each([
  ["horizontal", true],
  ["vertical", false],
])("%s Steps gives React nothing to warn about", (_, horizontal) => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const list = (currentItemIndex: number) => (
    <Steps {...{ items, currentItemIndex, horizontal }} />
  );
  const { rerender } = render(list(1));
  rerender(list(2));

  expect(error.mock.calls.map((args) => args.join(" "))).toEqual([]);
  expect(
    screen
      .getByRole("listitem", { current: "step" })
      .getAttribute("aria-label"),
  ).toBe("Review");
});
