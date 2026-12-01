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

  // One test, in this order: the first mount needs the code not loaded yet,
  // and the second needs it loaded.
  it("shows a placeholder first, then the file; a later mount shows no placeholder", async () => {
    const serve = (file: string, body: string) =>
      observed.stubs.set(
        file,
        async () =>
          new Response(body, {
            status: 200,
            headers: { "content-type": "text/plain" },
          }),
      );
    serve("lazy.txt", "Hello from the lazy viewer");
    serve("again.txt", "Second viewer");

    const first = render(<FileViewer url="./lazy.txt" className="h-40" />);
    const box = first.container.firstElementChild as HTMLElement;
    expect(box.getAttribute("role")).toBe("status");
    expect(box.textContent).toBe("Loading file");
    expect(box.classList.contains("h-40")).toBe(true);

    await expect
      .poll(
        () =>
          first.container.textContent?.includes("Hello from the lazy viewer"),
        { timeout: 15000 },
      )
      .toBe(true);
    expect(viewerLoaded()).toBe(true);
    expect(first.queryByText("Loading file")).toBeNull();

    // The code is loaded now. Every node the second mount adds is recorded,
    // so a placeholder committed for one frame and replaced still counts.
    const host = document.createElement("div");
    document.body.appendChild(host);
    const added: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records)
        record.addedNodes.forEach((node) => added.push(node.textContent ?? ""));
    });
    observer.observe(host, { childList: true, subtree: true });
    const second = render(<FileViewer url="./again.txt" />, {
      container: host,
    });
    await expect
      .poll(() => host.textContent?.includes("Second viewer"), {
        timeout: 15000,
      })
      .toBe(true);
    observer.disconnect();
    expect(added.filter((text) => text === "Loading file")).toEqual([]);
    second.unmount();
    host.remove();
  });
});
