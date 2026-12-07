// Copiable keyboard and screen reader behaviour (pilot finding G6.3): the copy button is the tooltip trigger itself,
// so a Copiable is one tab stop with no button inside a button, and it is a 24 px target whose icon follows the theme.
import React from "react";
import { render, waitFor } from "@testing-library/react";
import { userEvent } from "@vitest/browser/context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Copiable from "../lib/copiable";
import Tooltip from "../lib/tooltip";

/** Tabs from `start` until `end` gets focus; returns every element focused in between. */
const tabStopsBetween = async (start: HTMLElement, end: HTMLElement) => {
  start.focus();
  const stops: Element[] = [];
  for (let i = 0; i < 12; i++) {
    await userEvent.keyboard("{Tab}");
    const el = document.activeElement;
    if (!el || el === end) break;
    stops.push(el);
  }
  return stops;
};

const renderBetween = (node: React.ReactNode) =>
  render(
    <div style={{ padding: 40 }}>
      <button>before</button> {node} <button>after</button>
    </div>,
  );

const renderCopiable = () =>
  renderBetween(
    <Copiable copiableContent="I can be copied!" info="Copy this text.">
      <span>I can be copied!</span>
    </Copiable>,
  );

/** The kit's AddressDisplay shape (kit/src/data.tsx): an address Tooltip, an optional link and the copy button. */
const renderAddress = (withLink: boolean) =>
  renderBetween(
    <Copiable
      copiableContent="0x5aAe0000000000000000000000000000eAed"
      info="Copy address"
    >
      <span className="inline-flex items-center gap-1">
        <Tooltip text="0x5aAe0000000000000000000000000000eAed">
          <span>0x5aAe…eAed</span>
        </Tooltip>
        {withLink ? (
          <a
            href="https://etherscan.io/address/0x5aAe"
            aria-label="View on the explorer"
          >
            ↗
          </a>
        ) : null}
      </span>
    </Copiable>,
  );

const copyButton = (container: HTMLElement) =>
  container.querySelector("button[aria-label]") as HTMLElement;

beforeEach(() => {
  vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.classList.remove("dark");
  document.documentElement.style.removeProperty(
    "--klerosUIComponentsPrimaryBlue",
  );
});

describe("Copiable", () => {
  it("is one tab stop: the copy button", async () => {
    const { container, getByText } = renderCopiable();
    const stops = await tabStopsBetween(
      getByText("before"),
      getByText("after"),
    );
    expect(stops).toEqual([copyButton(container)]);
  });

  it("has no role=button wrapper around the copy button", () => {
    const { container } = renderCopiable();
    expect(
      copyButton(container).parentElement?.closest('[role="button"], button'),
    ).toBeNull();
  });

  it("adds one tab stop next to an address Tooltip and an explorer link (kit AddressDisplay)", async () => {
    const withLink = renderAddress(true);
    expect(
      await tabStopsBetween(
        withLink.getByText("before"),
        withLink.getByText("after"),
      ),
    ).toHaveLength(3);
    withLink.unmount();
    const withoutLink = renderAddress(false);
    expect(
      await tabStopsBetween(
        withoutLink.getByText("before"),
        withoutLink.getByText("after"),
      ),
    ).toHaveLength(2);
  });

  it("closes the copy tooltip when focus moves on", async () => {
    const { container, getByText } = renderCopiable();
    copyButton(container).focus();
    await waitFor(() =>
      expect(document.querySelector('[role="tooltip"]')).not.toBeNull(),
    );
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(getByText("after"));
    await waitFor(() =>
      expect(document.querySelector('[role="tooltip"]')).toBeNull(),
    );
  });

  it("is at least a 24 x 24 px target with a 16 px icon", () => {
    const { container } = renderCopiable();
    const button = copyButton(container).getBoundingClientRect();
    const icon = copyButton(container)
      .querySelector("svg")!
      .getBoundingClientRect();
    expect([button.width, button.height]).toEqual([24, 24]);
    expect(Math.max(icon.width, icon.height)).toBe(16);
  });

  it("colours the icon with the primary blue token (light, dark and an app re-theme)", async () => {
    const { container } = renderCopiable();
    const fill = () =>
      getComputedStyle(copyButton(container).querySelector("svg path")!).fill;
    expect(fill()).toBe("rgb(0, 154, 255)");
    document.documentElement.classList.add("dark");
    // the dark token is #6cc5ff
    expect(fill()).toBe("rgb(108, 197, 255)");
    document.documentElement.classList.remove("dark");
    document.documentElement.style.setProperty(
      "--klerosUIComponentsPrimaryBlue",
      "#653887",
    );
    expect(fill()).toBe("rgb(101, 56, 135)");
    // the "copied" icon too
    copyButton(container).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(container.querySelector(".copied-icon")).not.toBeNull(),
    );
    expect(fill()).toBe("rgb(101, 56, 135)");
  });

  it("announces 'Copied' in the polite live region that was in the page before the copy", async () => {
    const { container } = renderCopiable();
    const status = container.querySelector('[role="status"]');
    expect(status).toBeEmptyDOMElement();
    copyButton(container).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(status).toHaveTextContent(/^Copied$/));
    expect(
      container.querySelectorAll(
        '[role="status"], [role="alert"], [aria-live]',
      ),
    ).toHaveLength(1);
  });
});
