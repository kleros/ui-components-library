/**
 * The package's `FileViewer` export loads the viewer's code on first render.
 *
 * Importing the library must not load that code: it is large, and it reads
 * `document` when it loads, which fails a server render. A first render shows
 * a placeholder with the caller's class, and the file then appears.
 *
 * "Loaded" is read from the page: the viewer's module imports the doc viewer's
 * stylesheet, which Vite adds to the document as a `<style>` tag when the
 * module runs. This relies on each test file running in its own frame.
 */
import React from "react";
import { render } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { FileViewer } from "../lib";
import { observed, startObservers } from "../stories/network-observer";

const viewerLoaded = () =>
  !!document.querySelector('style[data-vite-dev-id*="react-doc-viewer"]');

// Read before any test renders a viewer, whatever order the tests run in. The
// second reading catches an import the library starts by itself: such a
// download is still under way when the file's imports have finished.
const loadedAtImport = viewerLoaded();
let loadedSoonAfter = false;

let stopObservers: () => void;

beforeAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  loadedSoonAfter = viewerLoaded();
});

beforeEach(() => {
  stopObservers = startObservers();
});

afterEach(() => {
  stopObservers();
});

describe("FileViewer, as the package exports it", () => {
  it("is not loaded by importing the library", () => {
    expect(loadedAtImport).toBe(false);
    expect(loadedSoonAfter).toBe(false);
  });

  it("shows a placeholder with the caller's class, then the file", async () => {
    observed.stubs.set(
      "lazy.txt",
      async () =>
        new Response("Hello from the lazy viewer", {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
    );
    const { container, queryByText } = render(
      <FileViewer url="./lazy.txt" className="h-40" />,
    );

    const box = container.firstElementChild as HTMLElement;
    expect(box.getAttribute("role")).toBe("status");
    expect(box.textContent).toBe("Loading file");
    expect(box.classList.contains("h-40")).toBe(true);

    await expect
      .poll(
        () => container.textContent?.includes("Hello from the lazy viewer"),
        { timeout: 15000 },
      )
      .toBe(true);
    expect(viewerLoaded()).toBe(true);
    expect(queryByText("Loading file")).toBeNull();
  });

  it("shows the file at once when mounted again", async () => {
    observed.stubs.set(
      "again.txt",
      async () =>
        new Response("Second viewer", {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
    );
    // The code is loaded by now, so no placeholder is committed first.
    const { queryByText, container } = render(<FileViewer url="./again.txt" />);
    expect(queryByText("Loading file")).toBeNull();
    await expect
      .poll(() => container.textContent?.includes("Second viewer"), {
        timeout: 15000,
      })
      .toBe(true);
  });
});
