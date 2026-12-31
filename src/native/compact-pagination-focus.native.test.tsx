import React, { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "@vitest/browser/context";

import CompactPagination from "../lib/pagination/compact";

// Keyboard focus in CompactPagination, driven with real Playwright input.
// When a press moves the pager to its first or last page, the arrow that
// reached its end must keep focus (Chromium moves focus to <body> when the
// focused button gets the native `disabled` attribute), be announced as
// unavailable, and ignore further presses.

/** A controlled pager: the callback updates currentPage. */
const Pager = ({
  start,
  numPages = 3,
  callback,
  onCloseOnLastPage,
}: {
  start: number;
  numPages?: number;
  callback: (page: number) => void;
  onCloseOnLastPage?: () => void;
}) => {
  const [currentPage, setCurrentPage] = useState(start);
  return (
    <>
      <button>before</button>
      <div data-testid="pager">
        <CompactPagination
          currentPage={currentPage}
          numPages={numPages}
          callback={(newPage) => {
            callback(newPage);
            setCurrentPage(newPage);
          }}
          onCloseOnLastPage={onCloseOnLastPage}
          label={`Page ${currentPage}`}
        />
      </div>
      <button>after</button>
    </>
  );
};

const previous = () => screen.getByRole("button", { name: "Previous page" });
const next = () => screen.getByRole("button", { name: "Next page" });
/** The pager's second button: the next arrow, or the close button that replaces it. */
const secondButton = () =>
  within(screen.getByTestId("pager")).getAllByRole("button")[1];
const pageLabel = () => screen.getByText(/^Page \d+$/).textContent;

/** Name of the focused element: its aria-label, its text, or "<body>". */
const focused = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return "<body>";
  return el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "";
};

/** Lets React commit and Chromium run its focus fixup before focus is read. */
const settle = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => setTimeout(resolve, 0)),
    ),
  );

const press = async (key: string) => {
  await userEvent.keyboard(key);
  await settle();
};

const tabFromBefore = async (stops: number) => {
  screen.getByRole("button", { name: "before" }).focus();
  for (let i = 0; i < stops; i++) await userEvent.keyboard("{Tab}");
};

/** True when the accessibility tree reports the named button as disabled. */
const unavailable = (name: string) =>
  page.getByRole("button", { name, disabled: true }).query() !== null;

describe.each([
  { key: "Enter", keys: "{Enter}" },
  { key: "Space", keys: " " },
])("$key on an arrow", ({ keys }) => {
  test("back to page 1 keeps focus on the previous arrow", async () => {
    const callback = vi.fn();
    render(<Pager start={2} callback={callback} />);
    await tabFromBefore(1);
    expect(focused()).toBe("Previous page");

    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(1);
    expect(pageLabel()).toBe("Page 1");
    expect(focused()).toBe("Previous page");
    expect(unavailable("Previous page")).toBe(true);

    await press(keys);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(pageLabel()).toBe("Page 1");
    expect(focused()).toBe("Previous page");

    await userEvent.keyboard("{Tab}");
    expect(focused()).toBe("Next page");
    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(2);
    expect(focused()).toBe("Next page");
    expect(unavailable("Previous page")).toBe(false);
  });

  test("forward to the last page keeps focus on the next arrow", async () => {
    const callback = vi.fn();
    render(<Pager start={2} callback={callback} />);
    await tabFromBefore(2);
    expect(focused()).toBe("Next page");

    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(3);
    expect(pageLabel()).toBe("Page 3");
    expect(focused()).toBe("Next page");
    expect(unavailable("Next page")).toBe(true);

    await press(keys);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(pageLabel()).toBe("Page 3");
    expect(focused()).toBe("Next page");

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(focused()).toBe("Previous page");
    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(2);
    expect(focused()).toBe("Previous page");
    expect(unavailable("Next page")).toBe(false);
  });

  test("with onCloseOnLastPage, the close button and then the previous arrow keep focus", async () => {
    const callback = vi.fn();
    const onClose = vi.fn();
    render(<Pager start={2} callback={callback} onCloseOnLastPage={onClose} />);
    await tabFromBefore(2);
    expect(focused()).toBe("Next page");

    // Onto the last page: the close button takes the next arrow's place.
    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(3);
    expect(pageLabel()).toBe("Page 3");
    expect(document.activeElement).toBe(secondButton());
    expect(secondButton().getAttribute("aria-label")).toBeNull();

    await press(keys);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(secondButton());

    // Back to page 1 from the last page.
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(focused()).toBe("Previous page");
    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(2);
    expect(focused()).toBe("Previous page");
    await press(keys);
    expect(callback).toHaveBeenLastCalledWith(1);
    expect(pageLabel()).toBe("Page 1");
    expect(focused()).toBe("Previous page");
    expect(unavailable("Previous page")).toBe(true);

    await press(keys);
    expect(callback).toHaveBeenCalledTimes(3);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(focused()).toBe("Previous page");
  });
});

test("the arrow at its end stays in the Tab order", async () => {
  render(<Pager start={1} callback={vi.fn()} />);
  expect(unavailable("Previous page")).toBe(true);
  const stops: string[] = [];
  await tabFromBefore(0);
  for (let i = 0; i < 3; i++) {
    await userEvent.keyboard("{Tab}");
    stops.push(focused());
  }
  expect(stops).toEqual(["Previous page", "Next page", "after"]);
});

test("mouse clicks page through and ignore the arrow at its end", async () => {
  const callback = vi.fn();
  render(<Pager start={1} callback={callback} />);
  expect(unavailable("Previous page")).toBe(true);

  // `force` skips Playwright's wait for an enabled element, so the click
  // reaches an arrow that is unavailable.
  await userEvent.click(previous(), { force: true });
  await settle();
  expect(callback).not.toHaveBeenCalled();

  await userEvent.click(next());
  await settle();
  expect(callback).toHaveBeenLastCalledWith(2);
  expect(focused()).toBe("Next page");
  expect(unavailable("Previous page")).toBe(false);

  await userEvent.click(next());
  await settle();
  expect(callback).toHaveBeenLastCalledWith(3);
  expect(pageLabel()).toBe("Page 3");
  expect(focused()).toBe("Next page");
  expect(unavailable("Next page")).toBe(true);

  await userEvent.click(next(), { force: true });
  await settle();
  expect(callback).toHaveBeenCalledTimes(2);

  await userEvent.click(previous());
  await settle();
  expect(callback).toHaveBeenLastCalledWith(2);
  expect(focused()).toBe("Previous page");
});

test("the arrow at its end looks disabled and shows no hover style", async () => {
  render(<Pager start={1} callback={vi.fn()} />);
  const prev = previous();
  const fill = (button: HTMLElement) =>
    getComputedStyle(button.querySelector("svg")!).fill;

  const restingFill = fill(prev);
  expect(restingFill, "end arrow's fill vs the enabled arrow's").not.toBe(
    fill(next()),
  );

  await userEvent.hover(prev, { force: true });
  // past the svg's fill transition
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(getComputedStyle(prev).cursor).toBe("default");
  expect(fill(prev)).toBe(restingFill);

  // control: the enabled arrow shows the pointer on hover
  await userEvent.hover(next());
  await expect.poll(() => getComputedStyle(next()).cursor).toBe("pointer");
});
