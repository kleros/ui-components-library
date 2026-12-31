import React, { createContext, useContext } from "react";
import { type DocRenderer } from "@cyntler/react-doc-viewer";
import ReactMarkdown, {
  defaultUrlTransform,
  type Components,
  type UrlTransform,
} from "react-markdown";

import { cn } from "../../utils";

// The file is untrusted, and every text/plain file but a .txt one is rendered
// as Markdown here. Raw HTML shows as its text. A link whose address is not
// safe, such as javascript:, is its plain text; an http or https one opens in a
// new tab, and FileViewer's own click handler covers a relative one. Images are
// never loaded, so a tracking pixel sends nothing: each shows as a link with
// its alt text and host.
const markUnsafeUrl: UrlTransform = (url, _attribute, node) => {
  const safeUrl = defaultUrlTransform(url);
  if (safeUrl !== url) node.properties.dataUrlRemoved = "";
  return safeUrl;
};

const isWebUrl = (url: string) => /^https?:/i.test(url);

const hostOf = (url: string) => {
  try {
    return isWebUrl(url) ? new URL(url).host : "";
  } catch {
    return "";
  }
};

const newTab = { target: "_blank", rel: "noopener noreferrer" };

// An image inside a link is that link's text, so links never nest.
const InLink = createContext(false);

const components: Components = {
  a: ({ node, href = "", children }) =>
    node?.properties.dataUrlRemoved === undefined ? (
      <a href={href} {...(isWebUrl(href) ? newTab : {})}>
        <InLink.Provider value>{children}</InLink.Provider>
      </a>
    ) : (
      <>{children}</>
    ),
  img: function MarkdownImage({ src, alt }) {
    const inLink = useContext(InLink);
    const host = hostOf(src ?? "");
    const label = `${alt ? `Image: ${alt}` : "Image"}${host ? ` (${host})` : ""}`;
    return host && !inLink ? (
      <a href={src} {...newTab}>
        {label}
      </a>
    ) : (
      <>{label}</>
    );
  },
};

const decodeBase64Utf8 = (base64: string): string => {
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
  return new TextDecoder("utf-8").decode(bytes);
};

const MarkdownDocRenderer: DocRenderer = ({
  mainState: { currentDocument },
}) => {
  if (!currentDocument?.fileData) return null;

  const { fileData } = currentDocument;
  let text: string;

  if (fileData instanceof ArrayBuffer) {
    text = new TextDecoder("utf-8").decode(fileData);
  } else if (fileData.startsWith("data:")) {
    // RFC 2397: `data:[<mediatype>][;base64],<payload>` — the payload is
    // base64 only when `;base64` is the last parameter before the comma;
    // otherwise it's percent-encoded. Dispatching on `atob` success would
    // mis-decode payloads that happen to be valid base64 by coincidence
    // (e.g. the literal string "test" atob's into garbage bytes).
    const commaIdx = fileData.indexOf(",");
    const header =
      commaIdx === -1 ? "" : fileData.slice("data:".length, commaIdx);
    const payload = commaIdx === -1 ? "" : fileData.slice(commaIdx + 1);
    const isBase64 = header.toLowerCase().endsWith(";base64");
    try {
      text = isBase64 ? decodeBase64Utf8(payload) : decodeURIComponent(payload);
    } catch {
      text = "";
    }
  } else {
    text = fileData;
  }

  // Gateways (Kleros' among them) serve Markdown as text/plain, often at a URL
  // with no file name (`/ipfs/<CID>`), so text/plain renders as Markdown. Only
  // a file whose fileName or URL path ends in .txt is shown as plain text. A
  // data: or blob: URI has no path: what follows "data:" is the file itself.
  const urlPath = /^(?:data|blob):/i.test(currentDocument.uri)
    ? undefined
    : currentDocument.uri.split(/[?#]/)[0];
  const isPlainText =
    currentDocument.fileType === "text/plain" &&
    [currentDocument.fileName, urlPath].some(
      (name) => name && /\.txt$/i.test(name),
    );
  if (isPlainText)
    return (
      <div
        id="txt-renderer"
        className="text-klerosUIComponentsPrimaryText p-4 [overflow-wrap:anywhere] whitespace-pre-wrap"
      >
        {text}
      </div>
    );

  return (
    <div
      id="md-renderer"
      className={cn(
        "text-klerosUIComponentsPrimaryText [&_code]:text-klerosUIComponentsSecondaryText p-4",
        "[&_a]:text-base [&_a]:underline",
      )}
    >
      <ReactMarkdown urlTransform={markUnsafeUrl} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
};

MarkdownDocRenderer.fileTypes = ["text/plain", "text/markdown"];
MarkdownDocRenderer.weight = 1;

export default MarkdownDocRenderer;
