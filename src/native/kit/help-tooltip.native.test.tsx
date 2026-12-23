import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { HelpTooltip } from "../../../kit/src/app";
import { KeyValueList, StatCard } from "../../../kit/src/data";
// Last, so that the kit's classes, which the library's own stylesheets leave out, win
import "../../../.storybook/preview.css";

const LABEL = "Reward per coherent vote in this court";

/** The boxes of the "?" circle, the label's last word and the whole label. */
const boxes = (label: string) => {
  const mark = screen.getByText("?").getBoundingClientRect();
  const node = document
    .createTreeWalker(
      screen.getByText(label, { exact: false }),
      NodeFilter.SHOW_TEXT,
    )
    .nextNode() as Text;
  const range = document.createRange();
  range.selectNodeContents(node);
  const all = range.getBoundingClientRect();
  const lines = new Set(Array.from(range.getClientRects()).map((r) => r.top))
    .size;
  range.setStart(node, node.data.trimEnd().lastIndexOf(" ") + 1);
  return { mark, all, lines, last: range.getBoundingClientRect() };
};
/** The "?" is 4 px after the last word, on that word's centre line. */
const expectAfterLastWord = ({ mark, last }: ReturnType<typeof boxes>) => {
  expect(mark.width).toBe(16);
  expect(mark.height).toBe(16);
  expect(mark.left - last.right).toBeCloseTo(4, 0);
  const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
  expect(Math.abs(middle(mark) - middle(last))).toBeLessThan(1);
};

describe("a label that wraps", () => {
  // Wherever the lines break, the "?" stays with the last word, also in a
  // column too narrow for the two, where they stick out together.
  const widths = Array.from({ length: 26 }, (_, i) => 30 + i * 10);

  test.each([
    ["plain text", LABEL],
    ["a <strong>", <strong key="strong">{LABEL}</strong>],
  ])("keeps the ? after its last word: %s", (_kind, label) => {
    for (const width of widths) {
      const { container, unmount } = render(
        <div style={{ width }}>
          <HelpTooltip text="Help">{label}</HelpTooltip>
        </div>,
      );
      const found = boxes(LABEL);
      expectAfterLastWord(found);
      expect(found.lines).toBeGreaterThan(1);
      if (width >= 90)
        expect(found.mark.right).toBeLessThanOrEqual(
          container.firstElementChild!.getBoundingClientRect().right,
        );
      unmount();
    }
  });

  test("in a KeyValueList, stacked and side by side", () => {
    for (const width of [140, 400]) {
      const { unmount } = render(
        <div style={{ width }}>
          <KeyValueList
            items={[
              {
                label: <HelpTooltip text="Help">{LABEL}</HelpTooltip>,
                value: "0.05 ETH",
              },
            ]}
          />
        </div>,
      );
      const found = boxes(LABEL);
      expect(found.lines).toBeGreaterThan(1);
      expectAfterLastWord(found);
      unmount();
    }
  });

  test("in a StatCard", () => {
    render(
      <div style={{ width: 180 }}>
        <StatCard
          label="Reward"
          value={<HelpTooltip text="Help">{LABEL}</HelpTooltip>}
        />
      </div>,
    );
    const found = boxes(LABEL);
    expect(found.lines).toBeGreaterThan(1);
    expectAfterLastWord(found);
  });
});

test("a one-line label is as wide and as tall as its text, the gap and the ?", () => {
  for (const size of ["text-xs", "text-sm", "text-base", "text-xl"]) {
    const { container, unmount } = render(
      <div className={size}>
        <div className="float-left">
          <HelpTooltip text="Help">Coherence</HelpTooltip>
        </div>
      </div>,
    );
    const found = boxes("Coherence");
    expectAfterLastWord(found);
    const row = container.querySelector(".float-left")!;
    const { width, height } = row.getBoundingClientRect();
    expect(width).toBeCloseTo(found.all.width + 20, 0);
    expect(height).toBe(parseFloat(getComputedStyle(row).lineHeight));
    unmount();
  }
});

test("a label with an icon or of several parts stays one row, the ? at its end", () => {
  const icon = <svg data-testid="icon" width="16" height="16" />;
  for (const label of [
    <React.Fragment key="1">
      {icon}
      <span>Coherence</span>
    </React.Fragment>,
    <span key="2" className="flex items-center gap-1">
      {icon}Coherence
    </span>,
  ]) {
    const { unmount } = render(
      <div style={{ width: 300 }}>
        <HelpTooltip text="Help">{label}</HelpTooltip>
      </div>,
    );
    const found = boxes("Coherence");
    expectAfterLastWord(found);
    const iconBox = screen.getByTestId("icon").getBoundingClientRect();
    expect(found.all.left - iconBox.right).toBeCloseTo(4, 0);
    unmount();
  }
});
