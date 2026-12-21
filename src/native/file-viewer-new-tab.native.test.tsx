import React from "react";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import { commands } from "@vitest/browser/context";

import FileViewer from "../lib/file-viewer";

interface OpenedTab {
  url: string;
  hasOpener: boolean;
  referrer: string;
}

declare module "@vitest/browser/context" {
  interface BrowserCommands {
    openTabsFromLink: (
      href: string,
      how: "click" | "Enter",
    ) => Promise<OpenedTab[]>;
  }
}

const OUTSIDE = "https://example.com/";

const PDF = `%PDF-1.4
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
`;

const files = {
  PDF: `data:application/pdf;base64,${btoa(PDF)}`,
  Markdown: `data:text/plain,[out](${OUTSIDE})`,
};

beforeEach(() => {
  const { pdfjsLib } = globalThis as unknown as {
    pdfjsLib: { GlobalWorkerOptions: { workerSrc: string } };
  };
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "../../node_modules/@cyntler/react-doc-viewer/dist/pdf.worker.mjs",
    import.meta.url,
  ).href;
});

describe.each(["PDF", "Markdown"] as const)("a link in a %s file", (format) => {
  test.each(["click", "Enter"] as const)(
    "%s opens one real browser tab that cannot reach the app",
    async (how) => {
      render(<FileViewer url={files[format]} />);

      const tabs = await commands.openTabsFromLink(OUTSIDE, how);

      expect(tabs).toEqual([{ url: OUTSIDE, hasOpener: false, referrer: "" }]);
    },
  );
});
