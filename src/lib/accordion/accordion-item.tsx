import React, { ReactNode, useCallback, useId, useMemo } from "react";
import { useElementSize } from "../../hooks/useElementSize";
import Plus from "../../assets/svgs/accordion/plus.svg";
import Minus from "../../assets/svgs/accordion/minus.svg";

import { Button } from "react-aria-components";
import { cn } from "../../utils";

export interface AccordionItemProps {
  setExpanded: React.Dispatch<React.SetStateAction<number>>;
  index: number;
  /**
   * The title displayed in the accordion header.
   *
   * This is usually text, but can be any ReactNode.
   */
  title: ReactNode;
  /**
   * The body/content of the accordion section.
   * This is only visible when the item is expanded.
   */
  body: ReactNode;
  /**
   * Custom render function for the expand/collapse button.
   *
   * This function receives:
   *  - `expanded`: boolean => whether the item is currently expanded
   *  - `toggle`: function => expands/collapses this item when called
   *
   * Example:
   * ```
   * expandButton={({ expanded, toggle }) => (
   *   <button onClick={toggle}>
   *     {expanded ? "-" : "+"}
   *   </button>
   * )}
   * ```
   *
   * If not provided, a default + or − icon will be shown.
   *
   * This button does NOT need to manage its own state — calling `toggle()`
   * properly expands/collapses the item.
   */
  expandButton?: (options: {
    expanded: boolean;
    toggle: () => void;
  }) => ReactNode;
  expanded: boolean;
}

const AccordionItem: React.FC<AccordionItemProps> = ({
  title,
  body,
  expandButton,
  index,
  expanded,
  setExpanded,
}) => {
  const [ref, { height }] = useElementSize();
  const bodyId = useId();
  // A collapsed body is inert, so Tab and screen readers skip it. Set as a DOM
  // property: React 18 drops a boolean `inert` prop.
  const inertWhenCollapsed = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) node.inert = !expanded;
    },
    [expanded],
  );
  const ExpandButton = useMemo(() => {
    if (expandButton) {
      return expandButton({
        expanded,
        toggle: () => setExpanded(expanded ? -1 : index),
      });
    }
    const IconComponent = expanded ? Minus : Plus;
    return (
      <IconComponent className="fill-klerosUIComponentsPrimaryText size-4 shrink-0" />
    );
  }, [expanded, expandButton, index, setExpanded]);

  return (
    <div className="my-2">
      <Button
        aria-expanded={expanded}
        aria-controls={bodyId}
        className={cn(
          // accordion-item-button and accordion-item-body: fixed classes for
          // app CSS, on every item (an id would repeat). See Accordion's JSDoc.
          "accordion-item-button",
          "bg-klerosUIComponentsWhiteBackground border-klerosUIComponentsStroke border",
          "hover-medium-blue hover-short-transition hover:cursor-pointer",
          "rounded-[3px] px-4 py-[11.5px] md:px-8",
          "flex w-full items-center justify-between gap-4",
        )}
        onPress={() => setExpanded(expanded ? -1 : index)}
      >
        {title}
        {ExpandButton}
      </Button>
      <div
        id={bodyId}
        ref={inertWhenCollapsed}
        style={{ height: expanded ? `${height.toString()}px` : 0 }}
        className="overflow-hidden transition-[height] duration-(--klerosUIComponentsTransitionSpeed) ease-in-out"
      >
        <div className="accordion-item-body p-4 md:p-8" ref={ref}>
          {body}
        </div>
      </div>
    </div>
  );
};

export default AccordionItem;
