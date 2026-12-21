/**
 * When the viewer's code cannot be downloaded (offline, or a chunk a new
 * deploy removed), FileViewer shows a message in its own frame. It must not
 * throw: with no error boundary above it, React would unmount the whole app.
 *
 * The download is failed for real: Chromium is told to block the request for
 * the viewer's module, so the wrapper's `import()` rejects as it does offline.
 */
import React from "react";
import { render } from "@testing-library/react";
import { cdp } from "@vitest/browser/context";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FileViewer } from "../lib";

type Devtools = { send: (method: string, params?: object) => Promise<unknown> };
const devtools = () => cdp() as unknown as Devtools;

beforeAll(async () => {
  await devtools().send("Network.enable");
  await devtools().send("Network.setBlockedURLs", {
    urls: ["*/src/lib/file-viewer/index.tsx*"],
  });
});

afterAll(async () => {
  await devtools().send("Network.setBlockedURLs", { urls: [] });
});

describe("FileViewer when its code fails to load", () => {
  it("keeps the app and shows a message in the viewer's frame", async () => {
    const { container, getByText } = render(
      <div>
        <h1>App shell</h1>
        <FileViewer url="./any.txt" className="h-40" />
      </div>,
    );

    const message = "The file viewer could not be loaded.";
    await expect
      .poll(() => container.textContent?.includes(message), { timeout: 15000 })
      .toBe(true);
    expect(getByText("App shell")).toBeTruthy();
    const frame = getByText(message, { exact: false });
    expect(frame.getAttribute("role")).toBe("status");
    expect(frame.classList.contains("h-40")).toBe(true);
    expect(
      document.querySelector('style[data-vite-dev-id*="react-doc-viewer"]'),
    ).toBeNull();
  });
});
