import React, { useEffect, useRef, useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "@vitest/browser/context";

import Button from "../lib/button";
import Copiable from "../lib/copiable";
import Tooltip from "../lib/tooltip";

const ADDRESS = "0x1234567890abcdef1234567890abcdef12345678";
const HELP = "Share of your votes that matched the final ruling in this court.";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const box = (element: Element) => element.getBoundingClientRect();
const textBox = (element: Element) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
};
/** The words of `element` that a line break cuts in two. */
const cutWords = (element: Element) => {
  const cut: string[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    for (const word of node.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const tops = Array.from(range.getClientRects()).map((rect) => rect.top);
      if (new Set(tops).size > 1) cut.push(word[0]);
    }
  }
  return cut;
};
const expectNoSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBe(window.innerWidth);

beforeEach(() => page.viewport(800, 600));

test.each([
  ["text", 390, { text: ADDRESS }],
  ["text", 320, { text: ADDRESS }],
  ["content", 390, { text: "", content: <code>{ADDRESS}</code> }],
  ["content", 320, { text: "", content: <p>Sent to {ADDRESS}</p> }],
])(
  "an address in %s stays inside the bubble on a %i px page",
  async (_prop, width, props) => {
    await page.viewport(width, 700);
    render(
      <div className="flex justify-end pt-20">
        <Tooltip isOpen {...props}>
          0x1234…5678
        </Tooltip>
      </div>,
    );
    const bubble = await screen.findByRole("tooltip");
    expect(box(bubble).width).toBe(240);
    const content = textBox(bubble.lastElementChild!);
    expect(content.left).toBeGreaterThanOrEqual(box(bubble).left + 16);
    expect(content.right).toBeLessThanOrEqual(box(bubble).right - 16);
    expectNoSidewaysScroll();
  },
);

test("ordinary text breaks between words and a short tooltip is as wide as its text", async () => {
  const { rerender } = render(
    <Tooltip isOpen text={HELP}>
      Coherence
    </Tooltip>,
  );
  const bubble = await screen.findByRole("tooltip");
  expect(box(bubble).width).toBe(240);
  expect(cutWords(bubble)).toEqual([]);

  // Two columns of words keep their words whole too.
  rerender(
    <Tooltip
      isOpen
      text=""
      content={
        <div className="flex gap-2">
          <span>Deadline</span>
          <span>in three days and four hours from now</span>
        </div>
      }
    >
      Coherence
    </Tooltip>,
  );
  expect(cutWords(bubble)).toEqual([]);

  rerender(
    <Tooltip isOpen text="Copy address">
      Coherence
    </Tooltip>,
  );
  const text = textBox(bubble.lastElementChild!);
  expect(text.height).toBeLessThan(30);
  // the padding (2 x 16) and the border (2 x 1) around the text
  expect(box(bubble).width).toBeCloseTo(text.width + 34, 0);
});

test.each([
  [390, "left"],
  [390, "right"],
  [320, "left"],
  [320, "right"],
] as const)(
  "with no room on either side of a %i px page, place=%s shows above or below",
  async (width, place) => {
    await page.viewport(width, 700);
    render(
      <div className="flex justify-center pt-60">
        <Tooltip isOpen place={place} text={HELP}>
          Coherence
        </Tooltip>
      </div>,
    );
    const bubble = await screen.findByRole("tooltip");
    await waitFor(() =>
      expect(bubble).toHaveAttribute("data-placement", "top"),
    );
    expect(box(bubble).left).toBeGreaterThanOrEqual(0);
    expect(box(bubble).right).toBeLessThanOrEqual(width);
    expectNoSidewaysScroll();
  },
);

test("a side with room is kept, on a phone too", async () => {
  await page.viewport(320, 700);
  render(
    <div className="pt-60 pl-10">
      <Tooltip
        isOpen
        place="right"
        text="Copy"
        wrapperProps={{ className: "w-fit" }}
      >
        Coherence
      </Tooltip>
    </div>,
  );
  const bubble = await screen.findByRole("tooltip");
  await waitFor(() =>
    expect(bubble).toHaveAttribute("data-placement", "right"),
  );
});

/** A button that `children` replace in the same place once it is pressed. */
function Replaced({ children }: Readonly<{ children: React.ReactNode }>) {
  const [isDone, setDone] = useState(false);
  return (
    <div className="p-10">
      {isDone ? children : <button onClick={() => setDone(true)}>Go</button>}
    </div>
  );
}
/** Presses the button near its corner and leaves the pointer there, longer than a tooltip takes to open. */
const pressAndRest = async () => {
  await userEvent.click(screen.getByText("Go"), { position: { x: 4, y: 4 } });
  await sleep(300);
};
const moveOver = (element: Element) =>
  userEvent.hover(element, { position: { x: 8, y: 6 } });
const tooltip = () => screen.queryByRole("tooltip");

test("a trigger that appears under a still pointer opens on the first move over it", async () => {
  const onOpenChange = vi.fn();
  render(
    <Replaced>
      <Tooltip text="Full text" onOpenChange={onOpenChange}>
        Trigger
      </Tooltip>
    </Replaced>,
  );
  await pressAndRest();
  const trigger = screen.getByText("Trigger");
  expect(trigger.matches(":hover")).toBe(true);
  expect(tooltip()).toBeNull();
  expect(onOpenChange).not.toHaveBeenCalled();

  await moveOver(trigger);
  await screen.findByRole("tooltip");
  expect(onOpenChange.mock.calls).toEqual([[true]]);
  await userEvent.unhover(trigger);
  await waitFor(() => expect(tooltip()).toBeNull());
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  // and from then on, as any tooltip
  await userEvent.hover(trigger);
  await screen.findByRole("tooltip");
});

test("a trigger the page scrolls under a still pointer stays closed until a move", async () => {
  render(
    <div className="h-40 overflow-y-auto" data-testid="scroller">
      <p className="h-60">Above</p>
      <Tooltip text="Full text" wrapperProps={{ className: "h-60" }}>
        Trigger
      </Tooltip>
    </div>,
  );
  await userEvent.hover(screen.getByText("Above"), {
    position: { x: 20, y: 20 },
  });
  screen.getByTestId("scroller").scrollTop = 240;
  const trigger = screen.getByText("Trigger");
  await waitFor(() => expect(trigger.matches(":hover")).toBe(true));
  await sleep(300);
  expect(tooltip()).toBeNull();
  await moveOver(trigger);
  await screen.findByRole("tooltip");
});

test("keyboard focus opens the tooltip under a still pointer", async () => {
  render(
    <Replaced>
      <Tooltip text="Full text">Trigger</Tooltip>
    </Replaced>,
  );
  await pressAndRest();
  expect(tooltip()).toBeNull();
  await userEvent.keyboard("{Tab}");
  expect(screen.getByText("Trigger")).toHaveFocus();
  await screen.findByRole("tooltip");
});

test("a trigger that gets the keyboard focus as it appears opens its tooltip", async () => {
  // as the first control of a dialog opened by keyboard
  const FocusOnMount = () => {
    const ref = useRef<HTMLSpanElement>(null);
    useEffect(() => {
      ref.current?.closest<HTMLElement>("[role=button]")?.focus();
    }, []);
    return <span ref={ref}>Trigger</span>;
  };
  const Opener = () => {
    const [isOpen, setIsOpen] = useState(false);
    return isOpen ? (
      <Tooltip text="Full text">
        <FocusOnMount />
      </Tooltip>
    ) : (
      <Button text="Open" onPress={() => setIsOpen(true)} />
    );
  };
  render(<Opener />);
  await userEvent.keyboard("{Tab}{Enter}");
  await screen.findByText("Trigger");
  await screen.findByRole("tooltip");
});

test("a press keeps the tooltip closed, also when the pointer moves only after it", async () => {
  vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  const { container } = render(
    <Replaced>
      <Copiable copiableContent={ADDRESS} iconPlacement="left" />
    </Replaced>,
  );
  await pressAndRest();
  const copy = screen.getByRole("button", { name: "Copy" });
  expect(copy.matches(":hover")).toBe(true);
  expect(tooltip()).toBeNull();
  await userEvent.click(copy, { position: { x: 4, y: 4 } });
  await waitFor(() =>
    expect(container.querySelector(".copied-icon")).not.toBeNull(),
  );
  await moveOver(copy);
  await sleep(300);
  expect(tooltip()).toBeNull();
  vi.restoreAllMocks();
});

test("a press right behind the first move closes the tooltip", async () => {
  render(
    <Replaced>
      <Tooltip text="Full text">Trigger</Tooltip>
    </Replaced>,
  );
  await pressAndRest();
  const trigger = screen.getByText("Trigger");
  // in one task, with no time to render between the two
  for (const type of ["pointermove", "pointerdown"])
    trigger.dispatchEvent(new PointerEvent(type, { bubbles: true }));
  // past the fade-out
  await waitFor(() => expect(tooltip()).toBeNull());
});

test("a delay counts from the hover, with the pointer at rest after it", async () => {
  render(
    <div className="p-10">
      <Tooltip text="Full text" delay={400}>
        Trigger
      </Tooltip>
    </div>,
  );
  // Right after another tooltip the delay is skipped: open and leave one, then
  // wait that time out.
  const trigger = screen.getByText("Trigger");
  await userEvent.hover(trigger);
  await screen.findByRole("tooltip");
  await userEvent.unhover(trigger);
  await waitFor(() => expect(tooltip()).toBeNull());
  await sleep(600);
  await userEvent.hover(trigger);
  await sleep(150);
  expect(tooltip()).toBeNull();
  await screen.findByRole("tooltip");
});

test("a disabled button inside the trigger still shows the tooltip on hover", async () => {
  render(
    <div className="p-10">
      <Tooltip text="Connect a wallet first">
        <Button text="Vote" isDisabled />
      </Tooltip>
    </div>,
  );
  await userEvent.hover(screen.getByText("Vote").closest("[role=button]")!);
  await screen.findByRole("tooltip");
});
