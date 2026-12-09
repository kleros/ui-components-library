import React from "react";
import { Button, type ButtonProps, SelectValue } from "react-aria-components";
import Arrow from "../../../assets/svgs/dropdown/arrow.svg";
import { cn } from "../../../utils";

interface ISimpleButton extends Omit<ButtonProps, "className"> {
  isOpen: boolean;
  small?: boolean;
  placeholder?: string;
  className?: string;
}

const SimpleButton: React.FC<ISimpleButton> = ({
  isOpen,
  small,
  placeholder,
  className,
  ...props
}) => {
  // The selected text, or the placeholder, on one line. A word longer than 20 characters, such as
  // an address, may break anywhere, so a row short of room can narrow the button below it, along
  // with its other items, rather than the button running past the row. Shorter words don't: the
  // button is never narrower than the longest, as before, so such a row narrows its other items
  // first.
  const value = (
    <SelectValue>
      {({ isPlaceholder, selectedText }) => {
        const text = isPlaceholder ? placeholder : selectedText;
        return text?.split(/\s+/).some((word) => word.length > 20) ? (
          <span className="[overflow-wrap:anywhere]">{text}</span>
        ) : (
          text
        );
      }}
    </SelectValue>
  );

  return (
    <Button
      className={cn(
        "rounded-base p-1",
        "flex cursor-pointer items-center disabled:cursor-not-allowed",
        "focus:shadow-input outline-none",
        className,
      )}
      {...props}
    >
      {({ isHovered, isDisabled }) => (
        <>
          {small ? (
            <small
              className={cn(
                "hover-short-transition line-clamp-1 break-words",
                "text-klerosUIComponentsPrimaryBlue text-sm font-semibold",
                isHovered && "text-klerosUIComponentsSecondaryBlue",
                isDisabled && "text-klerosUIComponentsSecondaryText",
              )}
            >
              {value}
            </small>
          ) : (
            <span
              className={cn(
                "hover-short-transition line-clamp-1 break-words",
                "text-klerosUIComponentsPrimaryBlue text-2xl font-semibold",
                isHovered && "text-klerosUIComponentsSecondaryText",
                isDisabled && "text-klerosUIComponentsSecondaryText",
              )}
            >
              {value}
            </span>
          )}
          <Arrow
            className={cn(
              "hover-short-transition fill-klerosUIComponentsPrimaryBlue ease-ease ml-2 shrink-0 transition",
              small ? "size-2" : "size-4",
              isOpen && "rotate-180",
              isHovered && "fill-klerosUIComponentsSecondaryBlue",
              isDisabled && "fill-klerosUIComponentsSecondaryText",
            )}
          />{" "}
        </>
      )}
    </Button>
  );
};

export default SimpleButton;
