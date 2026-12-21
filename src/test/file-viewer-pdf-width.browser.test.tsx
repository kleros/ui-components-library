// G5.3: FileViewer draws a PDF page at the viewer's width minus the doc
// viewer's 100 px margin (zoom 1), on a phone and on a desktop, and an app's
// own `config.pdfZoom` still wins. The doc viewer reads its width once at
// mount, so each test sets the viewport before it renders.
import React from "react";
import { render } from "@testing-library/react";
import { page } from "@vitest/browser/context";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { IConfig } from "@cyntler/react-doc-viewer";

import FileViewer from "../lib/file-viewer";
import Modal from "../lib/container/modal";

const PDF_URL = "/src/stories/fixtures/sample.pdf";

const restore = { width: window.innerWidth, height: window.innerHeight };

beforeAll(() => {
  // react-doc-viewer points pdf.js at unpkg.com; use the same-version worker
  // it ships, so the test stays offline.
  const { pdfjsLib } = globalThis as {
    pdfjsLib?: { GlobalWorkerOptions: { workerSrc: string } };
  };
  if (!pdfjsLib) throw new Error("globalThis.pdfjsLib missing");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "../../node_modules/@cyntler/react-doc-viewer/dist/pdf.worker.mjs",
    import.meta.url,
  ).href;
});

afterEach(async () => {
  await page.viewport(restore.width, restore.height);
});

/** Opens the PDF in a FileViewer inside a fluid Modal with a width class, as
 * an app shows evidence, and returns the viewer's and the first page's width. */
const openPdf = async (viewport: [number, number], config?: IConfig) => {
  await page.viewport(...viewport);
  render(
    <Modal isOpen fluid className="w-full max-w-xl p-4">
      <FileViewer url={PDF_URL} config={config} />
    </Modal>,
  );
  const firstPage = () =>
    document.querySelector<HTMLCanvasElement>("#pdf-renderer canvas");
  await expect
    .poll(() => firstPage()?.getBoundingClientRect().width ?? 0, {
      timeout: 10000,
    })
    .toBeGreaterThan(0);
  // FileViewer's own box: the width the app gave the viewer.
  const viewer = document.querySelector("#react-doc-viewer")!.parentElement!;
  const sizes = {
    viewer: Math.round(viewer.getBoundingClientRect().width),
    page: Math.round(firstPage()!.getBoundingClientRect().width),
  };
  console.info(`PDF width at ${viewport.join("x")}: ${JSON.stringify(sizes)}`);
  return sizes;
};

describe("FileViewer PDF width", () => {
  it("is the viewer's width minus 100 px on a 390 px phone", async () => {
    expect(await openPdf([390, 844])).toEqual({ viewer: 326, page: 226 });
  });

  it("is the viewer's width minus 100 px on a 1280 px desktop", async () => {
    expect(await openPdf([1280, 800])).toEqual({ viewer: 544, page: 444 });
  });

  it("follows an app's own config.pdfZoom", async () => {
    const config = { pdfZoom: { defaultZoom: 0.5, zoomJump: 0.1 } };
    expect(await openPdf([1280, 800], config)).toEqual({
      viewer: 544,
      page: 222,
    });
  });
});
