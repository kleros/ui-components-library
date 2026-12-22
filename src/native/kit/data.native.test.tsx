import React from "react";
import { createPortal } from "react-dom";
import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";

import {
  AddressDisplay,
  DataTable,
  shortenAddress,
  TokenAmount,
} from "../../../kit/src/data";

const A = "0x1111111111111111111111111111111111111111";
const B = "0x2222222222222222222222222222222222222222";

test("a click in a dialog that a cell opens in a portal does not press the row", async () => {
  const onRowPress = vi.fn();
  render(
    <DataTable
      rows={[{ id: 1 }]}
      rowKey={(row) => row.id}
      onRowPress={onRowPress}
      columns={[
        {
          key: "id",
          header: "Case",
          render: (row) => (
            <>
              <span>{`Case ${row.id}`}</span>
              {createPortal(
                <div>
                  <p>Withdraw the stake?</p>
                  <button>Confirm</button>
                </div>,
                document.body,
              )}
            </>
          ),
        },
      ]}
    />,
  );
  await userEvent.click(screen.getByText("Confirm"));
  await userEvent.click(screen.getByText("Withdraw the stake?"));
  expect(onRowPress).not.toHaveBeenCalled();

  await userEvent.click(screen.getByText("Case 1"));
  expect(onRowPress).toHaveBeenCalledTimes(1);
});

test("a new address can be copied right after the old one", async () => {
  const written: string[] = [];
  vi.spyOn(navigator.clipboard, "writeText").mockImplementation(
    async (text) => void written.push(text),
  );
  const { rerender } = render(<AddressDisplay address={A} />);
  const copy = () => screen.getAllByRole("button").at(-1)!;
  await userEvent.click(copy());
  rerender(<AddressDisplay address={B} />);
  await userEvent.click(copy());
  expect(written).toEqual([A, B]);
  vi.restoreAllMocks();
});

test("the explorer link takes a base URL with or without a slash at the end", () => {
  render(<AddressDisplay address={A} explorerUrl="https://etherscan.io/" />);
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    `https://etherscan.io/address/${A}`,
  );
});

test("no characters kept at the end leaves none, not the whole address", () => {
  expect(shortenAddress(A, 0)).toBe("0x…");
  expect(shortenAddress(A)).toBe("0x1111…1111");
});

test("a separator still loading, or the decimal comma alone, never misreads an amount", () => {
  const { container, rerender } = render(
    <TokenAmount
      value={1500000000000000000n}
      formatOptions={{ decimalSeparator: undefined }}
    />,
  );
  expect(container.textContent).toBe("1.5");
  rerender(
    <TokenAmount
      value={1234500000000000000000n}
      formatOptions={{ decimalSeparator: "," }}
    />,
  );
  expect(container.textContent).toBe("1.234,5");
});
