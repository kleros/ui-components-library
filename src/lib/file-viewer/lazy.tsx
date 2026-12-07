import React, {
  Suspense,
  lazy,
  useSyncExternalStore,
  type ComponentProps,
} from "react";

// Type only: a value import here would put the viewer's code back in every
// bundle that imports the library.
import type Viewer from "./index";
import { cn } from "../../utils";

type FileViewerProps = ComponentProps<typeof Viewer>;

const frame = cn(
  "bg-klerosUIComponentsWhiteBackground shadow-default",
  "rounded-base max-h-[80vh] overflow-auto",
);

/** Shown in the viewer's place when its code could not be loaded. */
function LoadFailed({ className }: Readonly<FileViewerProps>) {
  return (
    <div
      role="status"
      className={cn(
        frame,
        "text-klerosUIComponentsPrimaryText p-6 text-sm",
        className,
      )}
    >
      The file viewer could not be loaded. Reload the page to try again.
    </div>
  );
}

// A failed download (offline, or a chunk a new deploy removed) resolves to the
// message above: a rejected import would throw to the app's error boundary,
// and with none React unmounts the whole app. The error is logged, since an
// error thrown while the module runs lands here too and leaves no other
// trace. An error the viewer throws while rendering still reaches the app.
const LazyViewer = lazy(() =>
  import("./index").catch((error: unknown) => {
    console.error(error);
    return { default: LoadFailed };
  }),
);

// False in a server render and in the render that hydrates it, true in every
// other render, so a viewer mounted later does not show the placeholder for a
// frame when its code is already there.
const subscribe = () => () => {};
const useInBrowser = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

/**
 * Displays a file from a URL inside the application: PDFs, images, video,
 * Markdown and plain text, plus HTML, Office and CSV files named in `allow`.
 * A `text/plain` file renders as Markdown unless its `fileName` or URL path
 * ends in `.txt`.
 *
 * The viewer's code (about 0.9 MB, 240 kB gzipped) loads in the browser on
 * first render, not when the library is imported. Until it arrives, and in a
 * server render, this is the viewer's frame with your `className` and the
 * words "Loading file".
 *
 * Security: rejects `javascript:`, `vbscript:`, `file:`, and other unlisted
 * schemes up front so a hostile `url` can't deliver code execution through
 * the underlying viewer or its fallback download link.
 */
function FileViewer(props: Readonly<FileViewerProps>) {
  // The viewer's module reads `document` when it loads, so a server render
  // must not import it.
  const inBrowser = useInBrowser();

  const placeholder = (
    <div
      role="status"
      className={cn(
        frame,
        "text-klerosUIComponentsSecondaryText p-6 text-sm",
        props.className,
      )}
    >
      Loading file
    </div>
  );

  return inBrowser ? (
    <Suspense fallback={placeholder}>
      <LazyViewer {...props} />
    </Suspense>
  ) : (
    placeholder
  );
}

export default FileViewer;
