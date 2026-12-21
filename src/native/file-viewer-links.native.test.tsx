import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";

import FileViewer from "../lib/file-viewer";
import {
  expectLocalWorkerScripts,
  observed,
  remoteRequests,
  startObservers,
} from "../stories/network-observer";

type ViewerProps = React.ComponentProps<typeof FileViewer> & {
  onExternalLink?: (url: string) => void;
};
const Viewer: React.FC<ViewerProps> = FileViewer;

const PDF_WORKER_URL = new URL(
  "../../node_modules/@cyntler/react-doc-viewer/dist/pdf.worker.mjs",
  import.meta.url,
).href;

const LOAD = { timeout: 5000 };
const OUTSIDE = "https://example.com/";
const PAGE = { width: 300, height: 400 };

interface OpenedTab {
  url: string;
  noopener: boolean;
  noreferrer: boolean;
}

const outcome = {
  tabs: [] as OpenedTab[],
  navigations: [] as string[],
  leftToBrowser: [] as string[],
};

const relTokens = (rel: string) => rel.toLowerCase().split(/\s+/);

const enabledFeatures = (features = "") => {
  const entries = features
    .toLowerCase()
    .replace(/\s*=\s*/g, "=")
    .split(/[\s,]+/)
    .map((feature) => feature.split("="));
  const isOn = (value = "") =>
    ["", "yes", "true"].includes(value) || Boolean(parseInt(value, 10));
  return entries.filter(([, value]) => isOn(value)).map(([name]) => name);
};

const recordTab = (url: string, flags: string[]) => {
  outcome.tabs.push({
    url,
    noopener: flags.includes("noopener"),
    noreferrer: flags.includes("noreferrer"),
  });
};

const recordBrowserDefault = (event: MouseEvent) => {
  const link = (event.target as Element).closest("a");
  if (!link || event.defaultPrevented || event.button === 2) return;
  if (link.getAttribute("href")?.startsWith("#")) return;
  event.preventDefault();
  if (link.hasAttribute("download") || !/^https?:$/.test(link.protocol)) {
    outcome.leftToBrowser.push(link.href);
  } else if (event.button === 1 || link.target === "_blank") {
    recordTab(link.href, relTokens(link.rel));
  } else {
    outcome.navigations.push(link.href);
  }
};

let stopObservers: () => void;

beforeEach(() => {
  outcome.tabs = [];
  outcome.navigations = [];
  outcome.leftToBrowser = [];
  stopObservers = startObservers();
  vi.spyOn(window, "open").mockImplementation((url, target, features) => {
    const address = new URL(String(url), document.baseURI).href;
    if (/^_(self|top|parent)$/.test(target ?? "")) {
      outcome.navigations.push(address);
    } else {
      recordTab(address, enabledFeatures(features));
    }
    return null;
  });
  window.addEventListener("click", recordBrowserDefault);
  window.addEventListener("auxclick", recordBrowserDefault);
  const { pdfjsLib } = globalThis as {
    pdfjsLib?: { GlobalWorkerOptions: { workerSrc: string } };
  };
  if (!pdfjsLib) throw new Error("pdf.js is not loaded");
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
});

afterEach(async () => {
  window.removeEventListener("click", recordBrowserDefault);
  window.removeEventListener("auxclick", recordBrowserDefault);
  vi.restoreAllMocks();
  stopObservers();
  await expectLocalWorkerScripts();
  expect(remoteRequests()).toEqual([]);
});

interface PdfLink {
  rect: [number, number, number, number];
  to: { uri: string } | { page: number };
}

const pdfWith = (pages: PdfLink[][]) => {
  const pageId = (index: number) => 3 + index;
  const annotation = ({ rect, to }: PdfLink) => {
    const action =
      "uri" in to
        ? `/A << /S /URI /URI (${to.uri}) >>`
        : `/Dest [${pageId(to.page - 1)} 0 R /Fit]`;
    return `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${rect.join(" ")}] ${action} >>`;
  };
  const kids = pages.map((_, index) => `${pageId(index)} 0 R`).join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`,
    ...pages.map(
      (links) =>
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ` +
        `/Annots [${links.map(annotation).join(" ")}] >>`,
    ),
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  return (
    `${body}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}` +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF\n`
  );
};

const row = (index: number): PdfLink["rect"] => [
  20,
  340 - index * 50,
  200,
  370 - index * 50,
];

const serve = (file: string, body: string, type: string) => {
  observed.stubs.set(
    file,
    async () => new Response(body, { headers: { "content-type": type } }),
  );
  return `./${file}`;
};

const servePdf = (pages: PdfLink[][]) =>
  serve("links.pdf", pdfWith(pages), "application/pdf");

const serveMarkdown = (body: string) => serve("links.md", body, "text/plain");

const findLink = async (container: HTMLElement, href: string) => {
  const find = () =>
    Array.from(container.querySelectorAll("a")).find(
      (link) => link.getAttribute("href") === href,
    );
  await expect.poll(find, LOAD).toBeDefined();
  return find()!;
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

const activations = {
  click: (link: HTMLElement) => userEvent.click(link),
  Enter: async (link: HTMLElement) => {
    link.focus();
    expect(document.activeElement).toBe(link);
    await userEvent.keyboard("{Enter}");
  },
  "middle click": (link: HTMLElement) =>
    userEvent.click(link, { button: "middle" }),
};
type Activation = keyof typeof activations;

const activate = async (link: HTMLElement, how: Activation = "click") => {
  await activations[how](link);
  await settle();
};

const newTab = (url: string): OpenedTab => ({
  url,
  noopener: true,
  noreferrer: true,
});

const expectPageStayed = () => {
  expect(outcome.navigations).toEqual([]);
  expect(observed.unloads).toBe(0);
  expect(window.location.href).toBe(observed.startHref);
};

const expectNoDialog = () => {
  expect(observed.dialogs).toEqual([]);
  expect(screen.queryAllByRole("dialog")).toEqual([]);
  expect(screen.queryAllByRole("alertdialog")).toEqual([]);
};

const addressesGiven = (onExternalLink: ReturnType<typeof vi.fn>) =>
  onExternalLink.mock.calls.map(([address]) => address);

const formats = {
  PDF: (href: string) => servePdf([[{ rect: row(0), to: { uri: href } }]]),
  Markdown: (href: string) => serveMarkdown(`Read [**the** source](${href}).`),
};
const formatNames = Object.keys(formats) as (keyof typeof formats)[];

describe.each(formatNames)("a link in a %s file", (format) => {
  describe.each([OUTSIDE, "http://example.org/page?x=1"])("to %s", (href) => {
    test.each<Activation>(["click", "Enter"])(
      "A1: %s opens one new tab with no dialog and keeps the app's page",
      async (how) => {
        const { container } = render(<Viewer url={formats[format](href)} />);

        await activate(await findLink(container, href), how);

        expectPageStayed();
        expect(outcome.tabs).toEqual([newTab(href)]);
        expectNoDialog();
      },
    );

    test.each<Activation>(["click", "Enter", "middle click"])(
      "A3: %s calls onExternalLink once and opens no tab",
      async (how) => {
        const onExternalLink = vi.fn();
        const { container } = render(
          <Viewer
            url={formats[format](href)}
            onExternalLink={onExternalLink}
          />,
        );

        await activate(await findLink(container, href), how);

        expectPageStayed();
        expect(outcome.tabs).toEqual([]);
        expect(addressesGiven(onExternalLink)).toEqual([href]);
        expectNoDialog();
      },
    );
  });
});

test("A2: a click on blank space under a full-page PDF link keeps the app's page", async () => {
  const url = servePdf([
    [{ rect: [0, 0, PAGE.width, PAGE.height], to: { uri: OUTSIDE } }],
  ]);
  const { container } = render(<Viewer url={url} />);
  await findLink(container, OUTSIDE);
  const page = container.querySelector<HTMLElement>(".react-pdf__Page")!;

  await userEvent.click(page, { position: { x: 30, y: 60 } });
  await settle();

  expectPageStayed();
  expect(outcome.tabs).toEqual([newTab(OUTSIDE)]);
  expectNoDialog();
});

describe.each([true, false])("with onExternalLink: %s", (hasHandler) => {
  const onExternalLink = vi.fn();
  const handler = hasHandler ? { onExternalLink } : {};

  beforeEach(() => {
    onExternalLink.mockClear();
  });

  const expectNothingCaught = () => {
    expect(outcome.tabs).toEqual([]);
    expect(outcome.navigations).toEqual([]);
    expect(onExternalLink).not.toHaveBeenCalled();
  };

  const expectOutsideLinkCaught = async (container: HTMLElement) => {
    await activate(await findLink(container, OUTSIDE));
    expect(outcome.navigations).toEqual([]);
    expect(outcome.tabs).toEqual(hasHandler ? [] : [newTab(OUTSIDE)]);
    expect(addressesGiven(onExternalLink)).toEqual(hasHandler ? [OUTSIDE] : []);
    expectNoDialog();
  };

  test("A4: a PDF link to another page shows that page, unlike an outside link", async () => {
    const url = servePdf([
      [
        { rect: row(0), to: { page: 3 } },
        { rect: row(1), to: { uri: OUTSIDE } },
      ],
      [],
      [],
    ]);
    const { container } = render(<Viewer url={url} {...handler} />);
    const link = await findLink(container, "#");
    await expect
      .poll(() => container.querySelectorAll("canvas").length, LOAD)
      .toBe(3);
    const target = container.querySelector('[data-page-number="3"]')!;
    const isShown = () => {
      const { top, bottom } = target.getBoundingClientRect();
      const view = container.firstElementChild!.getBoundingClientRect();
      return top < view.bottom && bottom > view.top;
    };
    expect(isShown()).toBe(false);

    await activate(link);

    await expect.poll(isShown).toBe(true);
    expectNothingCaught();
    await expectOutsideLinkCaught(container);
  });

  test("A4: a # link in Markdown stays in the document, unlike an outside link", async () => {
    const url = serveMarkdown(`[down](#details) and [out](${OUTSIDE})`);
    const { container } = render(<Viewer url={url} {...handler} />);

    await activate(await findLink(container, "#details"));

    expect(window.location.hash).toBe("#details");
    expectNothingCaught();
    await expectOutsideLinkCaught(container);
  });

  test("A4: the PDF download button still downloads, unlike an outside link", async () => {
    const url = servePdf([[{ rect: row(0), to: { uri: OUTSIDE } }]]);
    const { container } = render(<Viewer url={url} {...handler} />);
    await findLink(container, OUTSIDE);
    const download =
      container.querySelector<HTMLAnchorElement>("#pdf-download")!;

    await activate(download);

    expect(outcome.leftToBrowser).toEqual([download.href]);
    expectNothingCaught();
    await expectOutsideLinkCaught(container);
  });

  test("A4: the unsupported-file link is not caught, unlike a link in a file", async () => {
    const unsupported = serve("data.json", "{}", "application/json");
    const { container } = render(
      <>
        <Viewer url={unsupported} {...handler} />
        <Viewer url={serveMarkdown(`[out](${OUTSIDE})`)} {...handler} />
      </>,
    );
    const link = await screen.findByRole<HTMLAnchorElement>(
      "link",
      { name: "Open in a new tab" },
      LOAD,
    );

    await activate(link);

    expect(outcome.leftToBrowser).toEqual([link.href]);
    expectNothingCaught();
    await expectOutsideLinkCaught(container);
  });

  test("only the http link of a PDF with other link types is caught", async () => {
    const others = ["mailto:a@example.com", "ftp://example.com/a"];
    const url = servePdf([
      [...others, OUTSIDE].map((uri, index) => ({
        rect: row(index),
        to: { uri },
      })),
    ]);
    const { container } = render(<Viewer url={url} {...handler} />);

    for (const href of others) await activate(await findLink(container, href));

    expect(outcome.leftToBrowser).toEqual(others);
    expectNothingCaught();
    await expectOutsideLinkCaught(container);
  });

  test("property: only links that resolve to http or https are caught, by absolute address", async () => {
    const links = generatedLinks(20261215, 48);
    const url = serveMarkdown(
      links.map(({ href }, index) => `- [link ${index}](${href})`).join("\n"),
    );
    render(<Viewer url={url} {...handler} />);
    await screen.findByRole("link", { name: "link 0" }, LOAD);

    for (const [index, { href, outside }] of links.entries()) {
      outcome.tabs = [];
      onExternalLink.mockClear();
      await activate(
        screen.getByRole("link", { name: `link ${index}` }),
        index % 2 ? "Enter" : "click",
      );
      const caught = outside ? [outside] : [];
      expect(outcome.navigations, href).toEqual([]);
      expect(outcome.tabs, href).toEqual(hasHandler ? [] : caught.map(newTab));
      expect(addressesGiven(onExternalLink), href).toEqual(
        hasHandler ? caught : [],
      );
    }
  }, 60000);
});

interface GeneratedLink {
  href: string;
  outside?: string;
}

function generatedLinks(seed: number, count: number): GeneratedLink[] {
  let state = seed;
  const next = (limit: number) => {
    state = (state * 48271) % 2147483647;
    return state % limit;
  };
  const word = () => `w${next(1e6).toString(36)}`;
  const { origin, protocol, pathname } = window.location;
  const folder = origin + pathname.slice(0, pathname.lastIndexOf("/") + 1);
  const kinds: ((host: string, path: string) => GeneratedLink)[] = [
    (host, path) => ({
      href: `https://${host}/${path}`,
      outside: `https://${host}/${path}`,
    }),
    (host, path) => ({
      href: `HTTP://${host.toUpperCase()}/${path}`,
      outside: `http://${host}/${path}`,
    }),
    (host, path) => ({
      href: `//${host}/${path}`,
      outside: `${protocol}//${host}/${path}`,
    }),
    (_host, path) => ({ href: `/${path}`, outside: `${origin}/${path}` }),
    (_host, path) => ({ href: path, outside: folder + path }),
    (_host, path) => ({ href: `#${path}` }),
    (host, path) => ({ href: `mailto:${path}@${host}` }),
    (host, path) => ({ href: `irc://${host}/${path}` }),
  ];
  const suffixes = ["", "?q=1", "#part", "?q=1#part"];
  return Array.from({ length: count }, (_, index) =>
    kinds[index % kinds.length](
      `${word()}.example`,
      word() + suffixes[next(suffixes.length)],
    ),
  );
}
