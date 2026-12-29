import React, { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "../../utils";
import clsx from "clsx";
import { useEventListener, useIsomorphicLayoutEffect } from "usehooks-ts";
import {
  TooltipTrigger,
  Focusable,
  OverlayArrow,
  Tooltip as AriaTooltip,
  TooltipContext,
  useSlottedContext,
  type TooltipTriggerComponentProps,
  type TooltipProps as AriaTooltipProps,
  type OverlayArrowProps,
} from "react-aria-components";

export interface TooltipBaseProps extends TooltipTriggerComponentProps {
  /**
   * The preferred side. With no room there the tooltip takes the opposite one,
   * and "left" or "right" with no room on either side, as often on a phone,
   * shows above or below.
   * @default top
   */
  place?: "left" | "right" | "top" | "bottom";
  small?: boolean;
  /** Props for Tooltip popup.
   * [See Tooltip Props](https://react-spectrum.adobe.com/react-aria/Tooltip.html#tooltip-1)
   */
  tooltipProps?: AriaTooltipProps;
  /** Props for Tooltip arrow.
   * [See  OverlayArrow Props](https://react-spectrum.adobe.com/react-aria/Tooltip.html#overlayarrow)
   */
  overlayArrowProps?: OverlayArrowProps;
  /**
   * Props for children wrapper. The wrapper is the focusable trigger and has
   * `role="button"` unless `wrapperProps.role` says otherwise. Set it when the
   * children are links or other controls of their own, so a button does not
   * wrap them: `wrapperProps={{ role: "group" }}`.
   */
  wrapperProps?: React.HTMLAttributes<HTMLDivElement>;
}

interface TooltipProps extends TooltipBaseProps {
  /** The tooltip text. */
  text: string;
  /**
   * Rich tooltip content, shown instead of `text`. Keep `text` as the plain
   * version of the same message.
   */
  content?: React.ReactNode;
  /** @description Applies to Tooltip container. */
  className?: string;
}

function Tooltip({ children, ...props }: Readonly<TooltipProps>) {
  return (
    <BareTooltip {...props}>
      <Focusable>
        <div
          {...props.wrapperProps}
          role={props?.wrapperProps?.role ?? "button"}
        >
          {children}
        </div>
      </Focusable>
    </BareTooltip>
  );
}

/** Puts the trigger's element in `trigger`. Only what renders inside a TooltipTrigger can read it. */
function TriggerRef({
  trigger,
}: Readonly<{ trigger: React.MutableRefObject<HTMLElement | null> }>) {
  const triggerRef = useSlottedContext(TooltipContext)?.triggerRef;
  useIsomorphicLayoutEffect(() => {
    trigger.current = (triggerRef?.current as HTMLElement | null) ?? null;
  }, [trigger, triggerRef]);
  return null;
}

/**
 * The open state, less the hovers nobody made: the browser also reports a hover when the page changes or scrolls under
 * a still pointer. Only a real move sends a `pointermove`, so a hover opens the tooltip once the pointer has moved over
 * the trigger. react-aria decides everything else: touch, focus, the delays, and when to close.
 */
function useOpenState(
  trigger: React.RefObject<HTMLElement>,
  {
    isOpen,
    defaultOpen = false,
    onOpenChange,
  }: Pick<
    TooltipTriggerComponentProps,
    "isOpen" | "defaultOpen" | "onOpenChange"
  >,
) {
  const [open, setOpen] = useState(defaultOpen);
  // "unused": the user has done nothing at the trigger since the pointer or the focus last left it.
  // "waiting": react-aria asked to open while it was unused.
  const phase = useRef<"unused" | "waiting" | "used">("unused");

  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const markUsed = () => {
    phase.current = "used";
  };
  const markUnused = () => {
    phase.current = "unused";
  };
  useEventListener(
    "pointermove",
    () => {
      const isWaiting = phase.current === "waiting";
      markUsed();
      // Rendered at once: a press right behind the move must find an open tooltip to close.
      if (isWaiting) flushSync(() => change(true));
    },
    trigger,
  );
  // A press closes a tooltip, so it drops an opening that waits.
  useEventListener("pointerdown", markUsed, trigger);
  useEventListener("focusin", markUsed, trigger);
  useEventListener("pointerleave", markUnused, trigger);
  useEventListener("focusout", markUnused, trigger);

  return {
    isOpen: isOpen ?? open,
    onOpenChange: (next: boolean) => {
      // A trigger focused as it appears, before the listeners above are there, opens by the keyboard focus it has.
      const isUsed =
        phase.current === "used" || trigger.current?.matches(":focus-visible");
      if (next && !isUsed) phase.current = "waiting";
      else change(next);
    },
  };
}

/**
 * @internal Not exported from the package. A Tooltip without the wrapper: `children` is the trigger itself and must be
 * one react-aria focusable component, such as a react-aria `Button` (Copiable's copy button). `wrapperProps` is unused.
 */
export function BareTooltip({
  place = "top",
  text,
  content,
  children,
  small,
  className,
  delay = 0,
  isOpen,
  defaultOpen,
  onOpenChange,
  ...props
}: Readonly<TooltipProps>) {
  const trigger = useRef<HTMLElement | null>(null);
  const openState = useOpenState(trigger, {
    isOpen,
    defaultOpen,
    onOpenChange,
  });

  // react-aria moves a left or right tooltip to the other side when its own has no room, but never above or below. On a
  // phone often neither side has room, and the tooltip would widen the page.
  const placement = props.tooltipProps?.placement ?? place;
  const offset = props.tooltipProps?.offset ?? 8;
  const [fitsBeside, setFitsBeside] = useState(true);
  const measure = (bubble: HTMLElement | null) => {
    if (!bubble || !trigger.current) return;
    const { left, right } = trigger.current.getBoundingClientRect();
    const room = Math.max(left, document.documentElement.clientWidth - right);
    setFitsBeside(bubble.offsetWidth + offset <= room);
  };

  const contentClassName = clsx(
    // min-w-0: a flex item is else at least as wide as its longest word, here a whole address or hash
    "text-klerosUIComponentsPrimaryText min-w-0 text-base font-thin break-words",
    small ? "text-center" : "text-left",
  );
  return (
    <TooltipTrigger {...{ delay }} {...props} {...openState}>
      {children}
      <TriggerRef trigger={trigger} />
      <AriaTooltip
        ref={measure}
        {...props.tooltipProps}
        offset={offset}
        placement={
          fitsBeside || /^(top|bottom)/.test(placement) ? placement : "top"
        }
        className={cn(
          "bg-klerosUIComponentsLightBlue w-max max-w-60",
          "border-klerosUIComponentsStroke box-border rounded-[7px] border",
          "flex items-center justify-center px-4 py-[13px]",
          "entering:animate-fade-in exiting:animate-fade-out",
          className,
        )}
      >
        <OverlayArrow
          {...props.overlayArrowProps}
          className={({ placement }) =>
            cn(
              "absolute border-8 border-solid content-['']",
              "after:absolute after:border-7 after:border-solid after:content-['']",
              placement === "top" && [
                "top-full left-1/2",
                "after:-top-[8.5px] after:-left-[7px]",
                "border-t-klerosUIComponentsStroke after:border-t-klerosUIComponentsLightBlue",
                "border-r-transparent border-b-transparent border-l-transparent",
                "after:border-r-transparent after:border-b-transparent after:border-l-transparent",
              ],
              placement === "right" && [
                "top-1/2 right-full",
                "after:-top-[7px] after:-left-[5.5px]",
                "border-r-klerosUIComponentsStroke after:border-r-klerosUIComponentsLightBlue",
                "border-t-transparent border-b-transparent border-l-transparent",
                "after:border-t-transparent after:border-b-transparent after:border-l-transparent",
              ],
              placement === "bottom" && [
                "bottom-full left-1/2",
                "after:-top-[5.5px] after:-left-[7px]",
                "border-b-klerosUIComponentsStroke after:border-b-klerosUIComponentsLightBlue",
                "border-t-transparent border-r-transparent border-l-transparent",
                "after:border-t-transparent after:border-r-transparent after:border-l-transparent",
              ],
              placement === "left" && [
                "top-1/2 left-full",
                "after:-top-[7px] after:-left-[8.5px]",
                "border-l-klerosUIComponentsStroke after:border-l-klerosUIComponentsLightBlue",
                "border-t-transparent border-r-transparent border-b-transparent",
                "after:border-t-transparent after:border-r-transparent after:border-b-transparent",
              ],
              props.overlayArrowProps?.className,
            )
          }
        />
        {content === undefined ? (
          <small className={contentClassName}>{text}</small>
        ) : (
          // not a <small>: rich content may hold block elements
          <div className={contentClassName}>{content}</div>
        )}
      </AriaTooltip>
    </TooltipTrigger>
  );
}

export default Tooltip;
