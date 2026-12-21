import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Collection,
  Tree,
  TreeItem,
  Popover,
  Dialog,
  SelectStateContext,
  type Key,
} from "react-aria-components";
import clsx from "clsx";
import SelectButton from "./select-button";
import Item, { IItem } from "./item";
import { cn } from "../../../utils";
import { IDropdownCascader } from ".";

interface IDropdownContainer
  extends Pick<
    IDropdownCascader,
    "disabledKeys" | "defaultSelectedKey" | "items" | "callback"
  > {
  isOpen?: boolean;
  className?: string;
}

const DropdownContainer: React.FC<IDropdownContainer> = ({
  items,
  isOpen,
  disabledKeys,
  defaultSelectedKey,
  callback,
  className,
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const [selectedKey, setSelectedKey] = useState<Key | null>(
    defaultSelectedKey ?? null,
  );
  const [expandedKeys, setExpandedKeys] = useState<Set<Key>>(new Set());
  const confirmedKey = useContext(SelectStateContext)?.selectedKey;

  useEffect(() => {
    if (confirmedKey !== undefined) setSelectedKey(confirmedKey);
  }, [confirmedKey]);

  const keyToLevelMap = useRef<
    Map<Key, { level: number; parentKey: Key | null }>
  >(new Map());

  useEffect(() => {
    if (defaultSelectedKey && isOpen)
      setExpandedKeys(new Set(getParentKeys(defaultSelectedKey)));
  }, [defaultSelectedKey, isOpen]);

  const scrollToLevel = useCallback(
    (level: number) => {
      const columnWidth = 239; // 238 + 1 for column gap
      const target = columnWidth * (level + 1);

      requestAnimationFrame(() => {
        if (gridRef.current) {
          gridRef.current?.scrollBy({
            left: target,
            behavior: "smooth",
          });
        }
      });
    },
    [gridRef],
  );

  const getParentKeys = (selectedKey: Key | null): Key[] => {
    const parentKeys: Key[] = [];
    let currentKey = selectedKey;

    // Traverse up the tree to find all parent keys until reaching null
    while (currentKey !== null) {
      const entry = keyToLevelMap.current.get(currentKey);
      if (!entry) break;

      parentKeys.push(currentKey);
      currentKey = entry.parentKey;
    }

    return parentKeys.reverse();
  };

  return (
    // The popover is no taller than the space the page leaves it. When that is
    // less than the tree and the button need, the tree gives up rows to the
    // button and scrolls, so the button stays in view on a short phone.
    <Popover
      className={cn(
        "bg-klerosUIComponentsWhiteBackground rounded-base border-klerosUIComponentsStroke box-border border",
        "shadow-default focus-visible:outline-klerosUIComponentsPrimaryBlue overflow-hidden",
        "w-60 origin-top transform transition lg:w-max lg:max-w-6xl",
        "flex flex-col",
        isOpen
          ? "entering:animate-scale-in scale-y-100"
          : "exiting:animate-scale-out scale-y-0",
        className,
      )}
    >
      <Dialog aria-label="dropdown-dialog" className="flex min-h-0 flex-col">
        <Tree
          id="dropdown-tree"
          ref={gridRef}
          autoFocus="first"
          items={items}
          aria-label="dropdown-selection"
          selectionMode="single"
          selectionBehavior="toggle"
          disallowEmptySelection
          className={clsx(
            "scrollbar-styled box-border max-h-87.5 min-w-59.5 overflow-x-auto overflow-y-scroll",
            "grid auto-cols-auto grid-flow-row-dense auto-rows-auto gap-x-0.25 gap-y-0.5 py-4",
            "relative",
          )}
          selectedKeys={selectedKey === null ? [] : [selectedKey]}
          expandedKeys={expandedKeys}
          disabledKeys={disabledKeys}
          onSelectionChange={(selection) => {
            const key = Array.from(selection)[0];

            setExpandedKeys(new Set(getParentKeys(key)));
            scrollToLevel(expandedKeys.size);
            setSelectedKey(key);
          }}
          onExpandedChange={(keys) => {
            scrollToLevel(keys.size);
          }}
        >
          {function renderItem(
            item: IItem,
            level = 1,
            parentKey: Key | null = null,
          ) {
            keyToLevelMap.current.set(item.id, { level, parentKey });
            return (
              <TreeItem
                className={({ isFocusVisible, level }) =>
                  cn(
                    "w-59.5",
                    isFocusVisible &&
                      "bg-klerosUIComponentsMediumBlue outline-none",
                    "selected:bg-klerosUIComponentsMediumBlue hover:bg-klerosUIComponentsMediumBlue",
                    // This adds border between columns
                    level !== 1 && [
                      "before:absolute before:w-0.25",
                      "before:top-0 before:bottom-0 before:left-[calc(var(--tree-item-level))_*_239px]",
                      // Draws the line and extends it 10000px past the visible list, which clips it.
                      "before:[border-image:linear-gradient(var(--klerosUIComponentsStroke)_0_0)_0_fill/0/10000px_0]",
                    ],
                  )
                }
                style={{
                  gridArea: `auto / var(--tree-item-level)`,
                }}
                textValue={item.label}
              >
                <Item {...item} />
                <Collection items={item.children}>
                  {(childrenItem) =>
                    renderItem(childrenItem, level + 1, item.id)
                  }
                </Collection>
              </TreeItem>
            );
          }}
        </Tree>
        <SelectButton {...{ selectedKey, callback }} />
      </Dialog>
    </Popover>
  );
};

export default DropdownContainer;
