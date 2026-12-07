import React, { ReactNode, useState } from "react";
import AccordionItem from "./accordion-item";
import { cn, isUndefined } from "../../utils";

export interface AccordionItemProps {
  title: string;
  body: ReactNode;
  Icon?: React.FC<React.SVGAttributes<SVGElement>>;
  icon?: ReactNode;
}

export interface AccordionProps {
  /**
   * Array of accordion items.
   */
  items: AccordionItemProps[];
  /**
   * Index of the item to expand by default.
   *
   * - Set to a number (0-based index) to expand an item on mount
   * - Leave undefined to start with all items collapsed
   */
  defaultExpanded?: number;
  /**
   * Class on the accordion's root. To style every item, scope a rule under it
   * to `.accordion-item-button` (the header button) or `.accordion-item-body`
   * (the padded div around the body).
   */
  className?: string;
}

const DefaultTitle: React.FC<{ item: AccordionItemProps }> = ({ item }) => (
  <>
    {item.icon ?? (item.Icon && <item.Icon />)}
    <p className="w-fit text-center text-base font-semibold">{item.title}</p>
  </>
);

/**
 * @description This component manages a list of collapsible accordion items,
 * where only one item can be expanded at a time.
 *
 * Each item is a header `<button>` with the class `accordion-item-button`,
 * followed by its body, whose padded inner `<div>` has the class
 * `accordion-item-body`. Both classes repeat on every item and are kept for
 * app CSS. A rule scoped under the accordion's `className` overrides the
 * default padding (`px-4 py-[11.5px] md:px-8` on the button, `p-4 md:p-8` on
 * the body), from plain CSS or styled-components, for example
 * `.votes .accordion-item-body { padding: 12px 16px 8px; }`, or from a
 * Tailwind arbitrary variant on `className` that targets the class.
 * @param props - AccordionProps
 * @returns JSX.Element
 */
function Accordion({
  items,
  defaultExpanded,
  className,
  ...props
}: Readonly<AccordionProps>) {
  const [expanded, setExpanded] = useState(
    isUndefined(defaultExpanded) ? -1 : defaultExpanded,
  );
  return (
    <div
      className={cn(
        "box-border flex w-full max-w-[1000px] flex-col",
        className,
      )}
      {...props}
    >
      {items.map((item, index) => (
        <AccordionItem
          key={index}
          index={index}
          title={<DefaultTitle {...{ item }} />}
          body={item.body}
          setExpanded={setExpanded}
          expanded={expanded === index}
        />
      ))}
    </div>
  );
}

export default Accordion;
