import React, { useState } from "react";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { page, userEvent } from "@vitest/browser/context";

import { AddressDisplay } from "../../../kit/src/data";
// Last, so that the kit's classes, which the library's own stylesheets leave out, win
import "../../../.storybook/preview.css";

const ADDRESS = "0x1234567890abcdef1234567890abcdef12345678";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.each([390, 320])(
  "the full address stays inside its tooltip at the edge of a %i px page",
  async (width) => {
    await page.viewport(width, 700);
    render(
      <div className="flex justify-end pt-20">
        <AddressDisplay address={ADDRESS} />
      </div>,
    );
    // react-aria opens on hover only when a pointer was the last thing used
    await userEvent.click(document.body, { position: { x: 4, y: 4 } });
    await userEvent.hover(screen.getByText("0x1234…5678"));
    const bubble = await screen.findByRole("tooltip");
    const range = document.createRange();
    range.selectNodeContents(bubble.lastElementChild!);
    const text = range.getBoundingClientRect();
    expect(text.right).toBeLessThanOrEqual(
      bubble.getBoundingClientRect().right,
    );
    expect(document.documentElement.scrollWidth).toBe(width);
  },
);

test("an address that takes the place of a pressed button opens no tooltip by itself", async () => {
  function Wallet() {
    const [isConnected, setConnected] = useState(false);
    return (
      <div className="p-10">
        {isConnected ? (
          <AddressDisplay address={ADDRESS} />
        ) : (
          <button onClick={() => setConnected(true)}>Connect wallet</button>
        )}
      </div>
    );
  }
  await page.viewport(800, 600);
  const { unmount } = render(<Wallet />);
  await userEvent.click(screen.getByText("Connect wallet"));
  await sleep(300);
  const address = screen.getByText("0x1234…5678");
  expect(address.matches(":hover")).toBe(true);
  expect(screen.queryByRole("tooltip")).toBeNull();
  await userEvent.hover(address, { position: { x: 6, y: 6 } });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(ADDRESS);
  unmount();
});
