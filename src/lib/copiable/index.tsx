import React, { useEffect, useState } from "react";
import { BareTooltip, TooltipBaseProps } from "../tooltip";
import Copy from "../../assets/svgs/copiable/copy.svg";
import Copied from "../../assets/svgs/copiable/copied.svg";
import { cn } from "../../utils";
import { Button } from "react-aria-components";

interface CopiableBaseProps {
  /** Content that should be copied to user's clipboard. */
  copiableContent: string;
  /**
   * Optional info to display in tooltip. It is also the copy button's
   * accessible name.
   * @default Copy
   */
  info?: string;
  /** Placement of Copy Icon
   * @default right
   */
  iconPlacement?: "left" | "right";
  /** Called after the content was written to the clipboard. */
  onCopy?: () => void;
  /**
   * Called when the clipboard write fails, e.g. the permission was denied or
   * the page is not in a secure context. A "Copy failed" message is also
   * announced to screen readers.
   */
  onCopyError?: (error: unknown) => void;
  /**
   * How long, in milliseconds, the "Copied" feedback stays before the button
   * is ready again.
   * @default 2000
   */
  feedbackDuration?: number;
}

interface CopiableProps extends CopiableBaseProps {
  children?: React.ReactNode;
  /**
   * Props for the copy button's tooltip. The copy button itself is the tooltip's trigger, so `wrapperProps` has no
   * effect here.
   */
  tooltipProps?: Omit<TooltipBaseProps, "children">;
  className?: string;
}

/**
 * @description Wraps a component to make it copiable.
 * @param copiableContent The text to be copied to user's clipboard
 * @param info Modify the message displayed in the copy button's tooltip
 * @param tooltipProps Copy button's tooltip props
 * @param onCopy Called after a successful copy
 * @param onCopyError Called with the error when copying fails
 */
function Copiable({
  copiableContent,
  info,
  children,
  tooltipProps,
  iconPlacement = "right",
  className,
  onCopy,
  onCopyError,
  feedbackDuration = 2000,
  ...props
}: Readonly<CopiableProps>) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  // Counts failures, so a second failure while "Copy failed" still shows remounts the message (screen readers
  // can announce it again) and restarts the timer that clears it
  const [failures, setFailures] = useState(0);
  const isCopied = status === "copied";

  useEffect(() => {
    if (status === "idle") return;
    const timeout = setTimeout(() => setStatus("idle"), feedbackDuration);
    return () => clearTimeout(timeout);
  }, [status, failures, feedbackDuration]);

  const handleCopy = async () => {
    try {
      // `navigator.clipboard` is missing outside secure contexts, which throws here
      await navigator.clipboard.writeText(copiableContent);
    } catch (error) {
      setStatus("failed");
      setFailures((n) => n + 1);
      onCopyError?.(error);
      return;
    }
    setStatus("copied");
    onCopy?.();
  };

  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-2",
        iconPlacement === "left" ? "flex-row-reverse" : "flex-row",
        className,
      )}
      {...props}
    >
      {children}
      {/* the copy button is the tooltip's trigger itself: one tab stop, no button inside a button */}
      <BareTooltip
        text={isCopied ? "Copied!" : `${info ?? "Copy"}`}
        {...tooltipProps}
      >
        {/* a 24 px target around the 16 px icon */}
        <Button
          aria-label={info ?? "Copy"}
          onPress={isCopied ? undefined : handleCopy}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center"
        >
          {isCopied ? (
            <Copied className="copied-icon fill-klerosUIComponentsPrimaryBlue size-4" />
          ) : (
            <Copy className="copy-icon fill-klerosUIComponentsPrimaryBlue size-4" />
          )}
        </Button>
      </BareTooltip>
      <span role="status" className="sr-only">
        {status === "copied" && "Copied"}
        {status === "failed" && <span key={failures}>Copy failed</span>}
      </span>
    </div>
  );
}

export default Copiable;
