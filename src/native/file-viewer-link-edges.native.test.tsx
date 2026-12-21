import React from "react";
import { createPortal } from "react-dom";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";

import FileViewer from "../lib/file-viewer";

const OUTSIDE = "https://example.com/";
const MARKDOWN = `data:text/plain,[out](${OUTSIDE})`;
const PDF = `data:application/pdf;base64,${btoa(`%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Count 1 /Kids [3 0 R] >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Annots [
<< /Type /Annot /Subtype /Link /Rect [0 0 300 400] /A << /S /URI /URI (${OUTSIDE}) >> >>
] >>
endobj
trailer
<< /Size 4 /Root 1 0 R >>
%%EOF
`)}`;
const LOAD = { timeout: 5000 };

let leftToBrowser: { target: string; rel: string }[];

const recordBrowserDefault = (event: MouseEvent) => {
  const link = (event.target as Element).closest("a");
  if (!link || event.defaultPrevented) return;
  event.preventDefault();
  leftToBrowser.push({ target: link.target, rel: link.rel });
};

const EVENTS = ["click", "auxclick", "contextmenu"] as const;

beforeEach(() => {
  const { pdfjsLib } = globalThis as unknown as {
    pdfjsLib: { GlobalWorkerOptions: { workerSrc: string } };
  };
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "../../node_modules/@cyntler/react-doc-viewer/dist/pdf.worker.mjs",
    import.meta.url,
  ).href;
  leftToBrowser = [];
  for (const type of EVENTS)
    window.addEventListener(type, recordBrowserDefault);
});

afterEach(() => {
  for (const type of EVENTS)
    window.removeEventListener(type, recordBrowserDefault);
});

const findLink = (name: string) => screen.findByRole("link", { name }, LOAD);

test("a right click does not call onExternalLink, unlike a click", async () => {
  const onExternalLink = vi.fn();
  render(<FileViewer url={MARKDOWN} onExternalLink={onExternalLink} />);
  const link = await findLink("out");

  await userEvent.click(link, { button: "right" });
  expect(onExternalLink).not.toHaveBeenCalled();
  expect(leftToBrowser).not.toEqual([]);

  await userEvent.click(link);
  expect(onExternalLink.mock.calls).toEqual([[OUTSIDE]]);
});

test.each(["Control", "Shift", "Meta"] as const)(
  "a %s click calls onExternalLink once and opens nothing",
  async (modifier) => {
    const onExternalLink = vi.fn();
    render(<FileViewer url={MARKDOWN} onExternalLink={onExternalLink} />);

    await userEvent.click(await findLink("out"), { modifiers: [modifier] });

    expect(onExternalLink.mock.calls).toEqual([[OUTSIDE]]);
    expect(leftToBrowser).toEqual([]);
  },
);

test.each(["Control", "Shift", "Meta"] as const)(
  "without onExternalLink, a %s click is left to the browser and cannot replace the page",
  async (modifier) => {
    render(<FileViewer url={MARKDOWN} />);

    await userEvent.click(await findLink("out"), { modifiers: [modifier] });

    expect(leftToBrowser).toEqual([
      { target: "_blank", rel: "noopener noreferrer" },
    ]);
  },
);

test("onExternalLink runs after the click is cancelled, so a throw cannot let it through", async () => {
  let click: MouseEvent | undefined;
  window.addEventListener("click", (event) => (click = event), {
    capture: true,
    once: true,
  });
  const onExternalLink = vi.fn(() => click?.defaultPrevented);
  render(<FileViewer url={MARKDOWN} onExternalLink={onExternalLink} />);

  await userEvent.click(await findLink("out"));

  expect(onExternalLink.mock.results).toEqual([
    { type: "return", value: true },
  ]);
});

const fileLinks = {
  PDF: async () => {
    await expect
      .poll(() => document.querySelector(".annotationLayer a"), LOAD)
      .not.toBeNull();
    return document.querySelector(".annotationLayer a") as HTMLElement;
  },
  Markdown: () => findLink("out"),
};

test.each([
  ["PDF", PDF],
  ["Markdown", MARKDOWN],
] as const)(
  "without onExternalLink, a middle click on a %s link opens a new tab",
  async (format, url) => {
    render(<FileViewer url={url} />);

    await userEvent.click(await fileLinks[format](), { button: "middle" });

    expect(leftToBrowser).toEqual([
      { target: "_blank", rel: "noopener noreferrer" },
    ]);
  },
);

test("a FileViewer rendered through a portal into a same-origin iframe still catches links", async () => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const body = frame.contentDocument?.body as HTMLElement;
  const onExternalLink = vi.fn();
  render(
    createPortal(
      <FileViewer url={MARKDOWN} onExternalLink={onExternalLink} />,
      body,
    ),
  );

  await expect
    .poll(() => body.querySelector("#md-renderer a"), LOAD)
    .not.toBeNull();
  (body.querySelector("#md-renderer a") as HTMLElement).click();

  expect(onExternalLink.mock.calls).toEqual([[OUTSIDE]]);
  frame.remove();
});

test("a link in the app's own noRenderer component is not caught, unlike one in a file", async () => {
  const onExternalLink = vi.fn();
  const AppMessage = () => <a href={OUTSIDE}>app link</a>;
  render(
    <>
      <FileViewer
        url="data:application/json,{}"
        config={{ noRenderer: { overrideComponent: AppMessage } }}
        onExternalLink={onExternalLink}
      />
      <FileViewer url={MARKDOWN} onExternalLink={onExternalLink} />
    </>,
  );

  await userEvent.click(await findLink("app link"));
  expect(onExternalLink).not.toHaveBeenCalled();
  expect(leftToBrowser).toEqual([{ target: "", rel: "" }]);

  await userEvent.click(await findLink("out"));
  expect(onExternalLink.mock.calls).toEqual([[OUTSIDE]]);
});

describe.each([true, false])("with onExternalLink: %s", (hasHandler) => {
  const onExternalLink = vi.fn();
  const handler = hasHandler ? { onExternalLink } : {};
  const renderLink = (href: string) =>
    render(
      <FileViewer
        url={`data:text/plain,${encodeURIComponent(`[link](${href})`)}`}
        {...handler}
      />,
    );

  beforeEach(() => {
    onExternalLink.mockClear();
  });

  test.each(["tel:+15550100", "sms:+15550100", "javascript:alert(1)"])(
    "a %s Markdown link, whose address is removed, is left alone",
    async (href) => {
      renderLink(href);

      await userEvent.click(await screen.findByText("link", {}, LOAD));

      expect(onExternalLink).not.toHaveBeenCalled();
      expect(leftToBrowser).toEqual([{ target: "", rel: "" }]);
    },
  );

  test("a mailto: link is left alone", async () => {
    renderLink("mailto:someone@example.com");

    await userEvent.click(await findLink("link"));

    expect(onExternalLink).not.toHaveBeenCalled();
    expect(leftToBrowser).toEqual([{ target: "", rel: "" }]);
  });

  test("a Markdown link written with an empty address is caught as the page it resolves to", async () => {
    renderLink("");

    await userEvent.click(await screen.findByText("link", {}, LOAD));

    expect(onExternalLink.mock.calls).toEqual(
      hasHandler ? [[window.location.href]] : [],
    );
    expect(leftToBrowser).toEqual(
      hasHandler ? [] : [{ target: "_blank", rel: "noopener noreferrer" }],
    );
  });
});
