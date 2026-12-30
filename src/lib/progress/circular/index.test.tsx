import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import CircularProgress from "./index";

const shownText = () =>
  screen.getByRole("progressbar").querySelector("text")?.textContent;

const wholeValues = Array.from({ length: 101 }, (_, value) => value);

it.each([...wholeValues, 55.56, 99.996, 12.345678901234, 99.99999999999])(
  "shows %d as it is",
  (value) => {
    render(<CircularProgress value={value} />);

    expect(shownText()).toBe(`${value}%`);
  },
);

it.each([
  { value: 15, minValue: 10, maxValue: 20, expected: "50%" },
  { value: 0.07, minValue: 0, maxValue: 1, expected: "7%" },
])(
  "shows $value between $minValue and $maxValue as $expected",
  ({ expected, ...range }) => {
    render(<CircularProgress {...range} />);

    expect(shownText()).toBe(expected);
  },
);
