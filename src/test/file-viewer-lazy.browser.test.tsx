/**
 * The package's `FileViewer` export loads the viewer's code on first render.
 *
 * Importing the library must not load that code (about 1.4 MB, and it reads
 * `document` when it loads, which fails a server render). A first render shows
 * an empty box with the caller's class, and the file then appears.
 *
 * "Loaded" is read from the page: the viewer's module imports the doc viewer's
 * stylesheet, which Vite adds to the document as a `<style>` tag when the
 * module runs.
 */
import React from "react";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { FileViewer } from "../lib";
import { observed, startObservers } from "../stories/network-observer";

const viewerLoaded = () =>
  !!document.querySelector('style[data-vite-dev-id*="react-doc-viewer"]');

let stopObservers: () => void;

beforeEach(() => {
  stopObservers = startObservers();
});

afterEach(() => {
  stopObservers();
});

describe("FileViewer, as the package exports it", () => {
  // First in the file: nothing has rendered the viewer yet.
  it("is not loaded by importing the library", () => {
    expect(viewerLoaded()).toBe(false);
  });

  it("shows an empty box with the caller's class, then the file", async () => {
    observed.stubs.set(
      "lazy.txt",
      async () =>
        new Response("Hello from the lazy viewer", {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
    );
    const { container } = render(
      <FileViewer url="./lazy.txt" className="h-40" />,
    );

    const box = container.firstElementChild as HTMLElement;
    expect(box.childElementCount).toBe(0);
    expect(box.classList.contains("h-40")).toBe(true);
    expect(box.getAttribute("aria-busy")).toBe("true");

    await expect
      .poll(
        () => container.textContent?.includes("Hello from the lazy viewer"),
        { timeout: 15000 },
      )
      .toBe(true);
    expect(viewerLoaded()).toBe(true);
    expect(container.querySelector("[aria-busy]")).toBeNull();
  });
});
