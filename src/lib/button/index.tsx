import React, { useCallback, useEffect, useRef } from "react";
import { cn } from "../../utils";
import { useIsomorphicLayoutEffect } from "usehooks-ts";
import { hasContent } from "../../utils/has-content";
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import ButtonText from "./ButtonText";
import KlerosSymbol from "./KlerosSymbol";
import ButtonIcon from "./ButtonIcon";

export interface BaseButtonProps {
  /** @default primary */
  variant?: "primary" | "secondary" | "tertiary";
  /**
   * Reduce the paddings on button
   * @default false
   */
  small?: boolean;
  /**
   * Show the loading mark in place of the label. Until it is false again,
   * presses do nothing and a `type="submit"` button does not submit its form.
   * The button keeps focus and its accessible name, and is marked busy.
   * @default false
   */
  isLoading?: boolean;
}

export interface ButtonProps
  extends AriaButtonProps,
    Omit<BaseButtonProps, "$loading"> {
  /**
   * The button label. Pass the label here; it is shown unless `children` is
   * set, and then it is the accessible name instead (unless `aria-label` is
   * passed), so keep it a plain-text description of the button.
   * Use `onPress` (react-aria) for clicks and `isDisabled` to disable.
   * @example <Button text="Submit" onPress={submit} isLoading={pending} />
   */
  text: string;
  /**
   * Content shown instead of `text`, for a rich label or an icon-only button.
   * @example <Button text="Close" children={<CloseIcon />} onPress={close} />
   */
  children?: AriaButtonProps["children"];
  /** The native tooltip of the button. Set on the element by the library: react-aria drops `title`. */
  title?: string;
  /** A React svg element to show as icon on button */
  Icon?: React.FC<React.SVGAttributes<SVGElement>>;
  /** A React node element to show as is on button */
  icon?: React.ReactNode;
  className?: string;
}

/** The events that begin a press, and those that end one. */
const PRESS_START = ["pointerdown", "mousedown", "touchstart", "keydown"];
const PRESS_END = ["pointerup", "mouseup", "touchend", "keyup"];
/** Escape, Tab and the like go through: a dialog around the button needs them. */
const isPressKey = (event: Event) =>
  !(event instanceof KeyboardEvent) || [" ", "Enter"].includes(event.key);

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    text,
    children,
    title,
    variant,
    Icon,
    icon,
    isLoading,
    className,
    isDisabled,
    ...props
  },
  forwardedRef,
): React.ReactElement {
  // react-aria-components filters DOM props down to id, data-* and labelling
  // attributes, so `title` is set on the element after render instead.
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const setRefs = useCallback(
    (element: HTMLButtonElement | null) => {
      buttonRef.current = element;
      if (typeof forwardedRef === "function") forwardedRef(element);
      else if (forwardedRef) forwardedRef.current = element;
    },
    [forwardedRef],
  );
  useEffect(() => {
    const element = buttonRef.current;
    if (!element || title === undefined) return;
    element.title = title;
    return () => element.removeAttribute("title");
  }, [title]);

  // isLoading does not set react-aria's isPending, which turns a submit button into a plain one: the click that started
  // the loading then submits nothing, and Enter in a field submits through the form's next button, or through none
  // when it is the only field. It also announces the button's name, without saying that it is busy. Here the button
  // keeps its type, and what would press it stops at the element, before react-aria hears it. An app that sets
  // isPending gets the same.
  const isBusy = isLoading || props.isPending;
  const { type } = props;
  useIsomorphicLayoutEffect(() => {
    const element = buttonRef.current;
    if (!element || !isBusy) return;
    // Space calls onPress on key up, right before the browser's click, which submits. When that onPress starts the
    // loading, this one click still goes through.
    let isStartingClick = window.event?.type === "keyup";
    const timer = setTimeout(() => {
      isStartingClick = false;
    });
    // A press that began before the loading may end, or react-aria would think the button is still held down.
    let isBlocked = false;
    const onStart = (event: Event) => {
      if (!isPressKey(event)) return;
      isBlocked = true;
      event.stopImmediatePropagation();
    };
    const onEnd = (event: Event) => {
      if (isBlocked && isPressKey(event)) event.stopImmediatePropagation();
    };
    const onClick = (event: Event) => {
      event.stopImmediatePropagation();
      if (!isStartingClick) event.preventDefault();
      isStartingClick = false;
    };
    const listeners: [string, (event: Event) => void][] = [
      ...PRESS_START.map((name) => [name, onStart] as [string, typeof onStart]),
      ...PRESS_END.map((name) => [name, onEnd] as [string, typeof onEnd]),
      ["click", onClick],
    ];
    for (const [name, listener] of listeners)
      element.addEventListener(name, listener, true);
    return () => {
      clearTimeout(timer);
      for (const [name, listener] of listeners)
        element.removeEventListener(name, listener, true);
    };
  }, [isBusy]);
  // react-aria-components drops aria-busy and aria-disabled too. It writes the type and aria-disabled itself when
  // isPending changes, so they are set after every render.
  useIsomorphicLayoutEffect(() => {
    const element = buttonRef.current;
    if (!element || !isBusy) return;
    element.setAttribute("aria-busy", "true");
    element.setAttribute("aria-disabled", "true");
    if (type) element.type = type;
    return () => {
      element.removeAttribute("aria-busy");
      element.removeAttribute("aria-disabled");
    };
  });

  const isPrimary = variant === "primary" || variant === undefined;
  const isSecondary = variant === "secondary";
  const isTertiary = variant === "tertiary";
  return (
    <AriaButton
      className={cn(
        "relative box-border size-fit",
        "flex flex-row items-center justify-center",
        "rounded-base hover:cursor-pointer",
        "ease-ease transition-[background] duration-(--klerosUIComponentsTransitionSpeed)",
        "pressed:scale-95 transform transition-transform",

        props.small ? "px-6 py-1.5" : "px-8 py-[11.5px]",
        isPrimary && [
          "bg-klerosUIComponentsPrimaryBlue hover:bg-klerosUIComponentsSecondaryBlue",
        ],
        isSecondary && [
          "bg-klerosUIComponentsWhiteBackground hover:bg-klerosUIComponentsMediumBlue",
          "border-klerosUIComponentsPrimaryBlue border",
          props.small ? "px-[23px] py-[5px]" : "px-[31px] py-[10.5px]",
        ],
        isTertiary && [
          "bg-klerosUIComponentsSecondaryPurple hover:bg-klerosUIComponentsPrimaryPurple",
        ],
        isDisabled && [
          "bg-klerosUIComponentsLightGrey hover:bg-klerosUIComponentsLightGrey hover:cursor-not-allowed",
          isSecondary && "border-klerosUIComponentsStroke border",
        ],
        className,
      )}
      {...{ variant, isLoading, isDisabled, ...props }}
      ref={setRefs}
      aria-label={
        // the label that isLoading hides cannot name the button
        props["aria-label"] ??
        (isLoading || hasContent(children) ? text : undefined)
      }
    >
      {(values) => (
        <>
          {isLoading && <KlerosSymbol {...{ isDisabled, variant }} />}
          <ButtonIcon {...{ icon, Icon, isDisabled, isLoading, variant }} />
          <ButtonText {...{ isLoading, isDisabled, variant, text }}>
            {typeof children === "function" ? children(values) : children}
          </ButtonText>
        </>
      )}
    </AriaButton>
  );
});

export default Button;
