/**
 * FileViewer with untrusted files: Markdown links and images, plain text, video,
 * and the renderers that are off unless `allow` names them.
 *
 * No external network: every file is a fetch stub with an explicit
 * Content-Type (the doc viewer types a file by its HEAD response), remote
 * image URLs point at 127.0.0.1:9 (Chromium refuses that port), and the
 * Office iframe src is captured and replaced with about:blank.
 *
 * Paths such as `ipfs/QmExample` stand for a gateway URL with no file name,
 * which a gateway serves as `text/plain; charset=utf-8` when it holds text.
 */
import React, { useState } from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import FileViewer from "../lib/file-viewer";
import {
  observed,
  remoteRequests,
  startObservers,
} from "../stories/network-observer";

// Chromium refuses port 9 (ERR_UNSAFE_PORT): nothing leaves the browser.
const REMOTE_IMAGE = "https://127.0.0.1:9/pixel.png";
const FALLBACK = "This file type can't be previewed.";

let stopObservers: () => void;

beforeEach(() => {
  stopObservers = startObservers();
});

afterEach(() => {
  stopObservers();
});

/** Serves `body` with `type` as Content-Type for any URL ending in `file`. */
const serve = (file: string, body: string, type: string) => {
  observed.stubs.set(
    file,
    async () =>
      new Response(body, { status: 200, headers: { "content-type": type } }),
  );
  return `./${file}`;
};

/** Waits until the viewer left its loading state and rendered something. */
const settled = (container: HTMLElement) =>
  expect
    .poll(
      () =>
        !container.querySelector("#loading-renderer") &&
        !!container.querySelector("#proxy-renderer")?.firstElementChild,
      { timeout: 8000 },
    )
    .toBe(true);

const renderSettled = async (ui: React.ReactElement) => {
  const { container } = render(ui);
  await settled(container);
  return container;
};

const MARKDOWN = [
  "# Untrusted markdown fixture",
  "",
  "[https link](https://evil.example/phish)",
  "",
  "[http link](http://evil.example/phish)",
  "",
  "[mailto link](mailto:victim@example.com)",
  "",
  "[irc link](irc://irc.evil.example/chan)",
  "",
  "[xmpp link](xmpp:evil@evil.example)",
  "",
  "[javascript link](javascript:alert(1))",
  "",
  "[relative link](./other.md)",
  "",
  `![tracking pixel](${REMOTE_IMAGE})`,
  "",
  "![](http://127.0.0.1:9/no-alt.png)",
  "",
].join("\n");

// Raw HTML and a javascript: link, as in the stories' malicious-markdown.md.
const RAW_HTML = [
  "# Raw HTML fixture",
  "",
  "<script>alert('script')</script>",
  "",
  `<img src="${REMOTE_IMAGE}" onerror="alert('onerror')">`,
  "",
  "[click me](javascript:alert('link'))",
  "",
  '<iframe src="https://127.0.0.1:9/frame"></iframe>',
  "",
].join("\n");

const GATEWAY_TEXT = "text/plain; charset=utf-8";

// Every text/plain file but a .txt one is Markdown, so each check on untrusted
// Markdown runs on a .md file and on a URL with no file name.
const MARKDOWN_SOURCES = [
  { label: "a .md file", file: "untrusted.md", type: "text/plain" },
  {
    label: "a bare text/plain URL",
    file: "ipfs/QmUntrusted",
    type: GATEWAY_TEXT,
  },
];

describe("FileViewer, Markdown", () => {
  // Kleros' gateway serves .md as text/plain: the file name decides.
  it("renders a .md file served as text/plain as Markdown", async () => {
    const container = await renderSettled(
      <FileViewer url={serve("evidence.md", MARKDOWN, "text/plain")} />,
    );

    expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
      "Untrusted markdown fixture",
    );
  });

  // Evidence URLs are often a content id with no file name or extension.
  it("renders a bare URL served as text/plain as Markdown", async () => {
    const container = await renderSettled(
      <FileViewer
        url={serve(
          "ipfs/QmExample",
          "# Evidence heading\n\nSome *emphasis*.",
          GATEWAY_TEXT,
        )}
      />,
    );

    expect(container.querySelector("#txt-renderer")).toBeNull();
    expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
      "Evidence heading",
    );
    expect(container.querySelector("#md-renderer em")?.textContent).toBe(
      "emphasis",
    );
  });

  it("renders a bare URL with a .md or .markdown fileName as Markdown", async () => {
    for (const fileName of ["evidence.md", "evidence.MARKDOWN"]) {
      const { container, unmount } = render(
        <FileViewer
          url={serve("ipfs/QmNamed", "# Named", GATEWAY_TEXT)}
          fileName={fileName}
        />,
      );
      await settled(container);

      expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
        "Named",
      );
      unmount();
    }
  });

  it("switches from one .md file to another on a mounted viewer", async () => {
    const first = serve("first.md", "# First", "text/plain");
    const second = serve("second.md", "# Second", "text/plain");
    const { container, rerender } = render(<FileViewer url={first} />);
    await settled(container);
    expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
      "First",
    );

    rerender(<FileViewer url={second} />);
    await expect
      .poll(() => container.querySelector("#md-renderer h1")?.textContent)
      .toBe("Second");
  });

  // The doc viewer drops the loaded file whenever it gets its document list
  // or config again; the viewer must load it again, not go blank.
  it("keeps a .md file shown when only fileName changes", async () => {
    const url = serve("same.md", "# Same", "text/plain");
    const { container, rerender } = render(<FileViewer url={url} />);
    await settled(container);

    rerender(<FileViewer url={url} fileName="same.md" />);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect
      .poll(() => container.querySelector("#md-renderer h1")?.textContent)
      .toBe("Same");
  });

  it("keeps a .md file shown when the parent re-renders with an inline config", async () => {
    const url = serve("inline.md", "# Inline", "text/plain");
    let bump = () => {};
    const Parent = () => {
      const [count, setCount] = useState(0);
      bump = () => setCount((n) => n + 1);
      return (
        <div data-count={count}>
          <FileViewer url={url} config={{ pdfVerticalScrollByDefault: true }} />
        </div>
      );
    };
    const { container } = render(<Parent />);
    await settled(container);

    act(() => bump());
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect
      .poll(() => container.querySelector("#md-renderer h1")?.textContent)
      .toBe("Inline");
  });

  it.each(MARKDOWN_SOURCES)(
    "keeps a linked image as one link to the link's target ($label)",
    async ({ file, type }) => {
      const container = await renderSettled(
        <FileViewer
          url={serve(
            file,
            `[![badge](${REMOTE_IMAGE})](https://example.org/target)`,
            type,
          )}
        />,
      );
      const links = Array.from(
        container.querySelectorAll<HTMLAnchorElement>("#md-renderer a"),
      ).map((a) => [a.textContent, a.getAttribute("href")]);

      expect(links).toEqual([
        ["Image: badge (127.0.0.1:9)", "https://example.org/target"],
      ]);
      expect(container.querySelectorAll("img")).toHaveLength(0);
    },
  );

  it("renders a file served as text/markdown as Markdown", async () => {
    const container = await renderSettled(
      <FileViewer url={serve("served.md", "# Heading", "text/markdown")} />,
    );

    expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
      "Heading",
    );
  });

  it.each(MARKDOWN_SOURCES)(
    "opens http and https links in a new tab and keeps no javascript: link ($label)",
    async ({ file, type }) => {
      const container = await renderSettled(
        <FileViewer url={serve(file, MARKDOWN, type)} />,
      );
      const links = Array.from(
        container.querySelectorAll<HTMLAnchorElement>("#md-renderer a"),
      )
        .filter((a) => a.textContent?.endsWith("link"))
        .map((a) => ({
          text: a.textContent,
          href: a.getAttribute("href"),
          target: a.getAttribute("target"),
          rel: a.getAttribute("rel"),
        }));

      const newTab = { target: "_blank", rel: "noopener noreferrer" };
      const sameTab = { target: null, rel: null };
      expect(links).toEqual([
        { text: "https link", href: "https://evil.example/phish", ...newTab },
        { text: "http link", href: "http://evil.example/phish", ...newTab },
        { text: "mailto link", href: "mailto:victim@example.com", ...sameTab },
        { text: "irc link", href: "irc://irc.evil.example/chan", ...sameTab },
        { text: "xmpp link", href: "xmpp:evil@evil.example", ...sameTab },
        // FileViewer's click handler gives it a new tab
        { text: "relative link", href: "./other.md", ...sameTab },
      ]);
      expect(container.textContent).toContain("javascript link");
    },
  );

  it.each(MARKDOWN_SOURCES)(
    "shows images as a link with the alt text and host, never loads them ($label)",
    async ({ file, type }) => {
      const container = await renderSettled(
        <FileViewer url={serve(file, MARKDOWN, type)} />,
      );
      // give an <img> time to start loading if one was rendered
      await new Promise((resolve) => setTimeout(resolve, 300));
      const imageLinks = Array.from(
        container.querySelectorAll<HTMLAnchorElement>("#md-renderer a"),
      )
        .filter((a) => a.textContent?.startsWith("Image"))
        .map((a) => [a.textContent, a.getAttribute("href"), a.rel, a.target]);

      expect(container.querySelectorAll("img")).toHaveLength(0);
      expect(remoteRequests()).not.toContain(REMOTE_IMAGE);
      expect(imageLinks).toEqual([
        [
          "Image: tracking pixel (127.0.0.1:9)",
          REMOTE_IMAGE,
          "noopener noreferrer",
          "_blank",
        ],
        [
          "Image (127.0.0.1:9)",
          "http://127.0.0.1:9/no-alt.png",
          "noopener noreferrer",
          "_blank",
        ],
      ]);
    },
  );

  it.each(MARKDOWN_SOURCES)(
    "leaves raw HTML and javascript: links inert ($label)",
    async ({ file, type }) => {
      const container = await renderSettled(
        <FileViewer url={serve(file, RAW_HTML, type)} />,
      );
      // give a script, handler or frame time to run or load if one was rendered
      await new Promise((resolve) => setTimeout(resolve, 300));

      expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
        "Raw HTML fixture",
      );
      expect(
        container.querySelectorAll(
          "#proxy-renderer :is(script, iframe, img, embed, object, [onerror])",
        ),
      ).toHaveLength(0);
      const clickMe = Array.from(
        container.querySelectorAll("#md-renderer p"),
      ).find((p) => p.textContent === "click me");
      expect(clickMe?.querySelector("a")).toBeNull();
      expect(clickMe?.closest("a")).toBeNull();
      expect(observed.dialogs).toEqual([]);
      expect(remoteRequests()).toEqual([]);
    },
  );
});

describe("FileViewer, plain text", () => {
  const TEXT = [
    "# Not a heading",
    "",
    "**not bold** [not a link](https://evil.example/txt)",
    `![not an image](${REMOTE_IMAGE})`,
    "x".repeat(400),
  ].join("\n");

  it("shows a .txt file as escaped text with its line breaks, wrapped", async () => {
    const container = await renderSettled(
      <div style={{ width: 400 }}>
        <FileViewer url={serve("notes.txt", TEXT, "text/plain")} />
      </div>,
    );
    const text = container.querySelector("#txt-renderer") as HTMLElement;

    expect(text).not.toBeNull();
    expect(container.querySelector("#md-renderer")).toBeNull();
    expect(
      container.querySelectorAll("#proxy-renderer h1, strong, a, img"),
    ).toHaveLength(0);
    expect(text.textContent).toBe(TEXT);
    // line breaks are kept and the long line wraps inside the viewer
    expect(text.innerText.split("\n").slice(0, 4)).toEqual(
      TEXT.split("\n").slice(0, 4),
    );
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    expect(remoteRequests()).not.toContain(REMOTE_IMAGE);
  });

  // A .txt name, from fileName or the URL path, in any case.
  it.each([
    {
      label: "fileName notes.txt",
      file: "ipfs/QmNotes",
      fileName: "notes.txt",
    },
    {
      label: "fileName NOTES.TXT",
      file: "ipfs/QmNotes",
      fileName: "NOTES.TXT",
    },
    { label: "a URL path ending .txt before ?", file: "notes.txt?download=1" },
    {
      label: "a URL path ending .TXT before #",
      file: "ipfs/QmNotes/NOTES.TXT#top",
    },
  ])(
    "shows text/plain as plain text for $label",
    async ({ file, fileName }) => {
      const container = await renderSettled(
        <FileViewer
          url={serve(file, TEXT, GATEWAY_TEXT)}
          fileName={fileName}
        />,
      );

      expect(container.querySelector("#md-renderer")).toBeNull();
      expect(container.querySelector("#txt-renderer")?.textContent).toBe(TEXT);
    },
  );

  // What follows "data:" is the file, not a path: its last words are no name.
  it("renders a data: URI whose text ends in .txt as Markdown", async () => {
    const container = await renderSettled(
      <FileViewer url="data:text/plain,%23%20Summary%0A%0ASee%20log.txt" />,
    );

    expect(container.querySelector("#txt-renderer")).toBeNull();
    expect(container.querySelector("#md-renderer h1")?.textContent).toBe(
      "Summary",
    );
  });
});

describe("FileViewer, renderers off by default", () => {
  const types = [
    { file: "page.html", body: "<h1>Untrusted HTML</h1>", type: "text/html" },
    {
      file: "evidence.docx",
      body: "PK-not-a-docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
    // the Office renderer also claims octet-stream, a common gateway type
    { file: "blob.bin", body: "bytes", type: "application/octet-stream" },
    { file: "data.csv", body: "name,amount\nalice,1\n", type: "text/csv" },
  ];
  // each type at a URL with no file name too: the Content-Type alone decides
  const bare = types.map((t, i) => ({ ...t, file: `ipfs/QmBare${i}` }));

  it.each([...types, ...bare])(
    "shows the fallback for $type at $file",
    async ({ file, body, type }) => {
      const container = await renderSettled(
        <FileViewer url={serve(file, body, type)} />,
      );

      expect(container.textContent).toContain(FALLBACK);
      expect(container.querySelector("iframe, table, video")).toBeNull();
    },
  );
});

describe("FileViewer, video", () => {
  // The doc viewer's video renderer: mp4, QuickTime and AVI.
  it.each(["video/mp4", "video/quicktime", "video/x-msvideo"])(
    "plays a bare URL served as %s with no props",
    async (type) => {
      const url = serve("ipfs/QmVideo", "not-a-real-video", type);
      const container = await renderSettled(<FileViewer url={url} />);
      const video = container.querySelector<HTMLVideoElement>(
        "#video-renderer video",
      );

      expect(container.textContent).not.toContain(FALLBACK);
      expect(video).not.toBeNull();
      // a player with controls that waits for the user: no autoplay, no loop
      expect(Array.from(video?.attributes ?? [], (a) => a.name).sort()).toEqual(
        ["class", "controls", "src"],
      );
      expect(video?.getAttribute("src")).toBe(url);
      expect(video?.autoplay).toBe(false);
      expect(video?.paused).toBe(true);
      expect(remoteRequests()).toEqual([]);
    },
  );
});

describe("FileViewer, allow", () => {
  it("does not re-render the doc viewer when the parent re-renders", async () => {
    let renders = 0;
    const Fallback = () => {
      renders += 1;
      return <p>{FALLBACK}</p>;
    };
    // stable config; `allow` is a new array on each render, as written inline
    const config = { noRenderer: { overrideComponent: Fallback } };
    const url = serve("thing.foo", "x", "application/x-foo");
    let bump = () => {};
    const Parent = () => {
      const [count, setCount] = useState(0);
      bump = () => setCount((n) => n + 1);
      return (
        <div data-count={count}>
          <FileViewer url={url} config={config} allow={["csv"]} />
        </div>
      );
    };
    const { container } = render(<Parent />);
    await settled(container);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const before = renders;

    for (let i = 0; i < 5; i++) act(() => bump());
    expect(renders).toBe(before);
  });

  it("html renders the file in the doc viewer's sandboxed iframe", async () => {
    const container = await renderSettled(
      <FileViewer
        url={serve("page.html", "<h1 id='heading'>Opted in</h1>", "text/html")}
        allow={["html"]}
      />,
    );
    const iframe = container.querySelector<HTMLIFrameElement>("#html-body");

    expect(iframe?.getAttribute("sandbox")).toBe("allow-same-origin");
    await expect
      .poll(
        () => iframe?.contentDocument?.getElementById("heading")?.textContent,
      )
      .toBe("Opted in");
  });

  it("csv renders a table", async () => {
    const container = await renderSettled(
      <FileViewer
        url={serve("data.csv", "name,amount\nalice,1", "text/csv")}
        allow={["csv"]}
      />,
    );

    expect(
      Array.from(container.querySelectorAll("th, td")).map(
        (el) => el.textContent,
      ),
    ).toEqual(["name", "amount", "alice", "1"]);
  });

  it("applies a change after mount", async () => {
    const url = serve("data.csv", "name,amount\nalice,1", "text/csv");
    const { container, rerender } = render(<FileViewer url={url} />);
    await settled(container);
    expect(container.textContent).toContain(FALLBACK);

    rerender(<FileViewer url={url} allow={["csv"]} />);
    await expect.poll(() => container.querySelector("table")).not.toBeNull();
  });

  it("has no video value: video plays without it", async () => {
    const url = serve("ipfs/QmVideo", "not-a-real-video", "video/mp4");
    const container = await renderSettled(
      <FileViewer
        url={url}
        // @ts-expect-error -- "video" is not a value of allow: video is always on
        allow={["video"]}
      />,
    );

    expect(container.querySelector("#video-renderer video")).not.toBeNull();
  });

  it("office sends the file URL to view.officeapps.live.com", async () => {
    // Capture the iframe src and load about:blank instead.
    const officeSrcs: string[] = [];
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLIFrameElement.prototype,
      "src",
    ) as PropertyDescriptor;
    const setAttribute = Element.prototype.setAttribute;
    const swap = (el: Element, value: string) => {
      if (el instanceof HTMLIFrameElement && value.includes("officeapps")) {
        officeSrcs.push(value);
        return "about:blank";
      }
      return value;
    };
    Element.prototype.setAttribute = function (name, value) {
      return setAttribute.call(
        this,
        name,
        name.toLowerCase() === "src" ? swap(this, String(value)) : value,
      );
    };
    Object.defineProperty(HTMLIFrameElement.prototype, "src", {
      ...descriptor,
      set(this: HTMLIFrameElement, value: string) {
        descriptor.set?.call(this, swap(this, String(value)));
      },
    });
    try {
      const fileUrl = `${window.location.origin}/evidence.docx`;
      serve(
        "evidence.docx",
        "PK-not-a-docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      );
      const container = await renderSettled(
        <FileViewer url={fileUrl} allow={["office"]} />,
      );

      expect(container.querySelector("#msdoc-renderer")).not.toBeNull();
      expect(officeSrcs).toEqual([
        `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`,
      ]);
    } finally {
      Element.prototype.setAttribute = setAttribute;
      Object.defineProperty(HTMLIFrameElement.prototype, "src", descriptor);
    }
  });
});
