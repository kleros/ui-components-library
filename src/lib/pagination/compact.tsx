import React, { ReactNode } from "react";
import usePagination from "../../hooks/pagination/use-pagination";
import Arrow from "../../assets/svgs/arrows/circle-left.svg";
import SolidErrorIcon from "../../assets/svgs/status-icons/solid-error.svg";
import { cn } from "../../utils";
import clsx from "clsx";
import { Pressable, type PressEvent } from "react-aria-components";

interface ArrowButtonProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "disabled" | "onClick" | "type"
  > {
  isDisabled?: boolean;
  onPress?: (e: PressEvent) => void;
}

/**
 * A native button inside react-aria's `Pressable`, not react-aria's `Button`:
 * `Button` sets the `disabled` attribute (and drops an `aria-disabled` prop),
 * and a focused button that gets `disabled` loses focus to `<body>`, so a
 * keyboard press that reached the first or last page dropped focus. Here an
 * arrow at its end is `aria-disabled`, ignores presses, keeps focus and stays
 * in the Tab order.
 */
const ArrowButton: React.FC<ArrowButtonProps> = ({
  children,
  isDisabled,
  className,
  onPress,
  ...props
}) => {
  return (
    <Pressable isDisabled={isDisabled} onPress={onPress}>
      <button
        {...props}
        type="button"
        className={cn(
          "size-6 rounded-full bg-none",
          "[&>svg]:ease-ease [&>svg]:size-6 [&>svg]:transition-[fill]",
          isDisabled
            ? ["cursor-default", "[&>svg]:fill-klerosUIComponentsStroke"]
            : [
                "hover:cursor-pointer",
                ":hover:enabled:[&>svg]:fill-klerosUIComponentsSecondaryBlue",
                "[&>svg]:fill-klerosUIComponentsPrimaryBlue",
              ],
          className,
        )}
        aria-disabled={isDisabled || undefined}
      >
        {children}
      </button>
    </Pressable>
  );
};

interface CompactPaginationProps {
  currentPage: number;
  numPages: number;
  callback: (newPage: number) => void;
  /** Callback function called when end of pages has been reached */
  onCloseOnLastPage?: () => void;
  label?: ReactNode;
  className?: string;
}

function CompactPagination({
  currentPage,
  numPages,
  callback,
  onCloseOnLastPage,
  label,
  className,
}: Readonly<CompactPaginationProps>) {
  const [{ incrementPage, decrementPage, minPageReached, maxPageReached }] =
    usePagination(currentPage, numPages, callback, onCloseOnLastPage);

  return (
    <div className={cn("box-border flex items-center justify-end", className)}>
      {label && (
        <small className="text-klerosUIComponentsPrimaryText text-sm">
          {label}
        </small>
      )}
      <ArrowButton
        className={clsx(label && "ml-4")}
        aria-label="Previous page"
        isDisabled={minPageReached}
        onPress={decrementPage}
      >
        <Arrow />
      </ArrowButton>
      {currentPage === numPages && onCloseOnLastPage ? (
        <ArrowButton className="ml-2" onPress={onCloseOnLastPage}>
          <SolidErrorIcon
            className={clsx(
              "fill-klerosUIComponentsPrimaryBlue",
              "hover:enabled:fill-klerosUIComponentsSecondaryBlue",
            )}
          />
        </ArrowButton>
      ) : (
        <ArrowButton
          className={"ml-2"}
          aria-label="Next page"
          isDisabled={maxPageReached}
          onPress={incrementPage}
        >
          <Arrow className="rotate-180" />
        </ArrowButton>
      )}
    </div>
  );
}

export default CompactPagination;
