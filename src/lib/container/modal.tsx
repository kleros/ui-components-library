import React from "react";
import { cn } from "../../utils";
import {
  Modal as AriaModal,
  Dialog,
  ModalOverlay,
  type DialogProps,
  type ModalOverlayProps,
} from "react-aria-components";

interface ModalProps
  extends Omit<ModalOverlayProps, "children">,
    React.RefAttributes<HTMLDivElement> {
  /** classname that applies to the modal overlay. */
  modalOverlayClassname?: ModalOverlayProps["className"];
  children?: DialogProps["children"];
  ariaLabel?: string;
  /** Size to the content, up to the viewport, instead of the fixed 328×200. */
  fluid?: boolean;
}

/** A modal is an overlay element which blocks interaction with elements outside it. */
function Modal({
  className,
  modalOverlayClassname,
  children,
  ariaLabel,
  fluid,
  ...props
}: Readonly<ModalProps>) {
  return (
    <ModalOverlay
      className={cn(
        "fixed top-0 left-0 isolate",
        "z-20 h-(--visual-viewport-height) w-full bg-black/[50%] backdrop-blur-md",
        "flex items-center justify-center",
        "entering:animate-[fadeIn_100ms_ease-out] exiting:animate-[fadeOut_100ms_ease-in]",
        modalOverlayClassname,
      )}
      {...props}
    >
      {/* The props are the overlay's. react-aria warns when the nested Modal also
          gets isOpen or onOpenChange, and DOM events on both would fire twice. */}
      {/* Spans the overlay so a width class on the dialog (w-full max-w-xl)
          resolves against the screen minus a 1rem gutter each side. It lets
          clicks through, so a click beside the dialog still dismisses it, and
          keeps react-aria's default class. A one-column grid, not flex: a
          content-sized dialog wraps inside the gutter, a fixed width keeps
          its size. */}
      <AriaModal className="react-aria-Modal pointer-events-none grid w-full grid-cols-1 justify-items-center px-4">
        <Dialog
          aria-label={ariaLabel ?? "Modal"}
          className={cn(
            "bg-klerosUIComponentsWhiteBackground pointer-events-auto outline-none",
            fluid
              ? "h-auto max-h-[90dvh] w-auto max-w-[calc(100vw-2rem)] overflow-auto"
              : "h-[200px] w-[328px]",
            "rounded-base box-border",
            className,
          )}
        >
          {children}
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}
export default Modal;
