import React, {
  Suspense,
  lazy,
  useEffect,
  useState,
  type ComponentProps,
} from "react";

// Type only: a value import here would put the viewer's code back in every
// bundle that imports the library.
import type Viewer from "./index";
import { cn } from "../../utils";

type FileViewerProps = ComponentProps<typeof Viewer>;

const LazyViewer = lazy(() => import("./index"));

/**
 * Displays a file from a URL inside the application: PDFs, images, Markdown
 * and plain text, plus HTML, Office, CSV and video files named in `allow`.
 *
 * The viewer's code (about 1.4 MB) loads in the browser on first render, not
 * when the library is imported. Until it arrives, and in a server render, this
 * is an empty box with the same frame and your `className`.
 *
 * Security: rejects `javascript:`, `vbscript:`, `file:`, and other unlisted
 * schemes up front so a hostile `url` can't deliver code execution through
 * the underlying viewer or its fallback download link.
 */
function FileViewer(props: Readonly<FileViewerProps>) {
  // The viewer's module reads `document` when it loads, so it is imported
  // after mount only: a server render, and the first client render that has
  // to match it, show the placeholder.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const placeholder = (
    <div
      aria-busy="true"
      className={cn(
        "bg-klerosUIComponentsWhiteBackground shadow-default",
        "rounded-base max-h-[80vh] overflow-auto",
        props.className,
      )}
    />
  );

  return mounted ? (
    <Suspense fallback={placeholder}>
      <LazyViewer {...props} />
    </Suspense>
  ) : (
    placeholder
  );
}

export default FileViewer;
