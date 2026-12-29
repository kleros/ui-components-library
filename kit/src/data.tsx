import React from "react";
import { Card, Copiable, Tooltip, formatBigNumber } from "@kleros/ui-components-library";
import type { FormatOptions, FormatRounding } from "@kleros/ui-components-library";
import { Skeleton } from "./feedback.js";
import { cn } from "./cn.js";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  /** Small line under the value, e.g. "+12 this week". */
  hint?: string;
  icon?: React.ReactNode;
  /** Shows a skeleton instead of the value. */
  isLoading?: boolean;
  className?: string;
}

/**
 * One figure with a label, for dashboard stat rows. Wraps the core `Card` and resets its fixed 328x200 size.
 * @example
 * <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
 *   <StatCard label="Active cases" value={42} isLoading={isLoading} />
 * </div>
 */
export function StatCard({ label, value, hint, icon, isLoading, className }: Readonly<StatCardProps>) {
  return (
    <Card className={cn("flex h-auto w-full items-center gap-4 p-4", className)}>
      {icon}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-klerosUIComponentsSecondaryText text-sm">{label}</span>
        {isLoading ? (
          <Skeleton className="h-6 w-20" />
        ) : (
          <span className="text-klerosUIComponentsPrimaryText text-xl font-semibold">{value}</span>
        )}
        {hint && <span className="text-klerosUIComponentsSecondaryText text-xs">{hint}</span>}
      </div>
    </Card>
  );
}

/** Shortens `0x1234567890abcdef…` to `0x1234…cdef`. */
export function shortenAddress(address: string, chars = 4): string {
  return address.length <= 2 + chars * 2 ? address : `${address.slice(0, 2 + chars)}…${address.slice(address.length - chars)}`;
}

export interface AddressDisplayProps {
  address: string;
  /** Characters kept on each side. @default 4 */
  chars?: number;
  /** When set, a "↗" link to `${explorerUrl}/address/${address}` follows the address (outside the tooltip's trigger). */
  explorerUrl?: string;
  /** Tooltip on the copy icon. @default "Copy address" */
  copyInfo?: string;
  className?: string;
}

/**
 * Shortened address with a copy button (core `Copiable`), a tooltip with the full address and an optional explorer link.
 * With `explorerUrl`, a "↗" link named "View <address> on the explorer" follows the address. It sits beside the
 * tooltip's trigger, not inside it, so the link is never inside the trigger's `role="button"`.
 * @example <AddressDisplay address={juror} explorerUrl="https://etherscan.io" />
 */
export function AddressDisplay({ address, chars = 4, explorerUrl, copyInfo = "Copy address", className }: Readonly<AddressDisplayProps>) {
  const short = shortenAddress(address, chars);
  return (
    // Keyed: within two seconds of a copy, Copiable still says "copied" and ignores a press, also for a new address.
    <Copiable key={address} copiableContent={address} info={copyInfo} className={cn("font-mono text-sm", className)}>
      <span className="inline-flex items-center gap-1">
        <Tooltip text={address}>
          <span className="text-klerosUIComponentsPrimaryText">{short}</span>
        </Tooltip>
        {explorerUrl ? (
          <a
            href={`${explorerUrl.replace(/\/$/, "")}/address/${address}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${address} on the explorer`}
            className="text-klerosUIComponentsPrimaryBlue font-sans hover:underline"
          >
            ↗
          </a>
        ) : null}
      </span>
    </Copiable>
  );
}

/** The display options of `formatAmount` and `TokenAmount`. */
export interface FormatAmountOptions {
  /**
   * Digits always shown after the point, trailing zeros kept: 0.5 shows `0.5000` with 4, 6 shows `6.00` with 2. A
   * smaller `maxFractionDigits` is raised to it, so the same value in both fixes the fraction's length. @default 0
   */
  minFractionDigits?: number;
  /**
   * How the digits past `maxFractionDigits` go: `"trunc"` drops them, so the text never shows more than the amount
   * (1.23456 is `1.2345` at 4 digits, 287,936.99 is `287,936` at 0); `"halfExpand"` rounds half away from zero
   * (`1.2346`). @default "trunc"
   */
  rounding?: FormatRounding;
  /**
   * Separators, grouping, prefix and suffix: the core `BigNumberField`'s `formatOptions`, such as
   * `{ groupSeparator: ".", decimalSeparator: "," }` for `287.936,99`. @default the "1,234.5" format
   */
  formatOptions?: FormatOptions;
}

// formatAmount's text, or TokenAmount's with `lessThanStep`. The core formatBigNumber, through the library's entry,
// does the formatting, so the kit adds no copy of bignumber.js.
function amountText(
  value: bigint | string,
  decimals: number,
  maxFractionDigits: number,
  { minFractionDigits = 0, rounding = "trunc", formatOptions }: FormatAmountOptions,
  lessThanStep: boolean,
): string {
  // BigInt keeps the checks formatAmount always made: an amount or decimals that are not whole numbers throw, and a
  // digit string such as "6" counts as that number.
  const v = BigInt(value);
  const d = BigInt(decimals);
  if (d < 0n) throw new RangeError(`formatAmount: decimals must be a whole number from 0 up: ${decimals}`);
  // The digits kept, counted as formatAmount always counted them, with slice(0, maxFractionDigits) on the token's
  // `decimals` digits: a fraction such as 2.5 is cut to 2, NaN keeps none, Infinity keeps them all, and a negative
  // count drops that many from the end.
  const cut = Math.trunc(maxFractionDigits) || 0;
  const kept = cut < 0 ? Math.max(Number(d) + cut, 0) : Math.min(cut, Number(d));
  const min = Math.max(Math.trunc(minFractionDigits) || 0, 0);
  return formatBigNumber(v, {
    baseUnitDecimals: Number(d),
    decimalPlaces: Math.max(kept, min),
    minDecimalPlaces: min,
    rounding,
    formatOptions,
    lessThanStep,
  });
}

/**
 * Formats an integer amount in base units (wei) for display: `formatAmount(1500000000000000000n)` is `"1.5"`.
 * The text is for display only, with thousands separators ("1,234.5") and, by default, a truncated fraction without
 * trailing zeros: `Number` and `parseUnits` cannot read it back. For maths keep the bigint, or use viem's or ethers'
 * exact `formatUnits`. It formats with the core `formatBigNumber`, as the core `BigNumberField` does.
 * @param value bigint or decimal string in base units
 * @param decimals token decimals. @default 18
 * @param maxFractionDigits digits kept after the point at most: a non-zero amount that rounds to zero comes out as 0
 *   (`-0` when negative), which `TokenAmount` shows as `<0.0001` instead. @default 4
 * @param options fixed digits, rounding and separators (`minFractionDigits`, `rounding`, `formatOptions`), as on
 *   `TokenAmount`. Without them the text is as before.
 * @example
 * formatAmount(500000000000000000n, 18, 4, { minFractionDigits: 4 }); // "0.5000"
 * formatAmount(1234560000000000000n, 18, 4, { rounding: "halfExpand" }); // "1.2346"
 * formatAmount(287936990000000000000000n, 18, 0, { formatOptions: { groupSeparator: ".", decimalSeparator: "," } });
 * // "287.936"
 */
export function formatAmount(
  value: bigint | string,
  decimals = 18,
  maxFractionDigits = 4,
  options: FormatAmountOptions = {},
): string {
  return amountText(value, decimals, maxFractionDigits, options, false);
}

/**
 * Converts a decimal string in display units to base units: `parseUnits("1.5")` is `1500000000000000000n`.
 * With the core `BigNumberField`, keep the amount as a string and pass it back as `value`, so a field that remounts
 * (a chain switch under `ChainGuard`, a `WizardShell` step) shows it again. Call parseUnits on submit, not in
 * `onChange`: the field swallows a throw from `onChange`, so the app would keep the last amount that parsed. Have the
 * field reject a negative amount and more decimals than the token has (18 here; a token with other decimals passes
 * them to both `validate` and parseUnits), and don't send while parseUnits throws.
 * @example
 * const [amount, setAmount] = useState(""); // an empty field is ""
 * <BigNumberField label="Amount (ETH)" minValue="0" showFieldError value={amount}
 *   onChange={(v) => setAmount(v.toFixed())}
 *   validate={(v) => (v?.decimalPlaces() ?? 0) <= 18 || "At most 18 decimals"} />
 * // on submit: const wei = parseUnits(amount || "0");
 * @throws on more fraction digits than `decimals`, on a non-numeric string, or when `decimals` is not a whole number
 *   from 0 up (NaN, null, 6.5, -1). A digit string such as `"6"` (untyped JSON) counts as that number. An omitted or
 *   `undefined` `decimals` means 18, so wait for a token's decimals to load before calling it.
 */
export function parseUnits(value: string, decimals = 18): bigint {
  // Untyped data (a subgraph's JSON) can hold the decimals as a digit string: "6" counts as 6, as it always did.
  const d = typeof decimals === "string" && /^\d+$/.test(decimals) ? Number(decimals) : decimals;
  if (!Number.isInteger(d) || d < 0) {
    throw new Error(`parseUnits: decimals must be a whole number from 0 up: ${decimals}`);
  }
  const m = /^(-)?(\d*)(?:\.(\d*))?$/.exec(value.trim());
  if (!m || (!m[2] && !m[3])) throw new Error(`parseUnits: not a number: "${value}"`);
  const frac = m[3] ?? "";
  if (frac.length > d) throw new Error(`parseUnits: more than ${d} decimals`);
  const v = BigInt((m[2] || "0") + frac.padEnd(d, "0"));
  return m[1] ? -v : v;
}

export interface TokenAmountProps extends FormatAmountOptions {
  /** Amount in base units (wei), as bigint or decimal string. */
  value: bigint | string;
  /** e.g. "ETH", "PNK". */
  symbol?: string;
  /** @default 18 */
  decimals?: number;
  /**
   * Digits kept after the point at most (truncated unless `rounding` is `"halfExpand"`; trailing zeros dropped unless
   * `minFractionDigits` keeps them). A non-zero amount that rounds to zero shows as `<0.0001` (`-<0.0001` when
   * negative), built from this value: `<0.01` for 2, `<1` for 0. @default 4
   */
  maxFractionDigits?: number;
  className?: string;
}

/**
 * Displays a token amount held in base units. By default the fraction is cut at 4 digits, never rounded up, and its
 * trailing zeros are dropped; `minFractionDigits` keeps them, `rounding="halfExpand"` rounds, and `formatOptions`
 * sets the separators, as on the core `BigNumberField`. A non-zero amount that rounds to zero shows as `<0.0001`, not
 * `0`, with the same decimal separator (`<0,0001`).
 * @example
 * <TokenAmount value={stakeWei} symbol="PNK" />
 * <TokenAmount value={feeWei} symbol="xDAI" minFractionDigits={2} maxFractionDigits={2} /> // 6.00 xDAI
 * <TokenAmount value={rewardWei} symbol="ETH" minFractionDigits={4} rounding="halfExpand" /> // 1.2346 ETH for 1.23456
 * <TokenAmount value={stakeWei} symbol="PNK" maxFractionDigits={0}
 *   formatOptions={{ groupSeparator: ".", decimalSeparator: "," }} /> // 287.936 PNK
 */
export function TokenAmount({
  value,
  symbol,
  decimals = 18,
  maxFractionDigits = 4,
  minFractionDigits,
  rounding,
  formatOptions,
  className,
}: Readonly<TokenAmountProps>) {
  // Rounding reads 0.00005 ETH as 0 at 4 digits (Sparkline's default format handles the same case): the core
  // formatter shows the smallest step instead, decided by the amount, not by the text.
  const text = amountText(value, decimals, maxFractionDigits, { minFractionDigits, rounding, formatOptions }, true);
  return (
    <span className={cn("tabular-nums", className)}>
      {text}
      {symbol && ` ${symbol}`}
    </span>
  );
}

export interface DataTableColumn<T> {
  /** Unique column id. */
  key: string;
  header: React.ReactNode;
  /** Cell content; defaults to `String(row[key])`. */
  render?: (row: T) => React.ReactNode;
  align?: "left" | "right";
  /**
   * Width of the column, set on its header cell: a number is px, a string any CSS width ("8rem", "20%"). Unset, the
   * column sizes to its content, so it moves when rows arrive after the loading or empty table (whose widths come from
   * the headers alone). Give every column but one a width to keep them in place. A cell wider than this still widens
   * the column.
   */
  width?: number | string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  /** Stable key per row. */
  rowKey: (row: T) => string | number;
  /** Shows skeleton rows. */
  isLoading?: boolean;
  /** Shown when `rows` is empty and not loading, e.g. an `EmptyState`. */
  empty?: React.ReactNode;
  /**
   * Called on a click on the row, or on Enter or Space while the row has focus (the row joins the tab order).
   * A click on a link, button or field inside the row is left to that element.
   */
  onRowPress?: (row: T) => void;
  className?: string;
}

// A click on one of these inside a pressable row is that element's own action, not a row press.
const ROW_INTERACTIVE = "a, button, input, select, textarea, label, [role=button], [role=link]";
// The same for a core Slider: a role="group" around a hidden range input, so a click on its track or thumb lands on
// divs. Found without :has(), which closest() throws on in Firefox before 121.
function isOwnAction(target: Element, row: Element): boolean {
  // A menu or dialog a cell opens in a portal: React passes its clicks up to the row, but it is not in the row.
  if (!row.contains(target)) return true;
  const hit = target.closest(ROW_INTERACTIVE);
  if (hit && row.contains(hit)) return true;
  const group = target.closest("[role=group]");
  return !!group && row.contains(group) && group.querySelector("input[type=range]") !== null;
}
// A pressable row: the hover highlight, and on keyboard focus the same highlight with a ring inside the row.
// MediumBlue is the core's hover colour for Select options and shows in both themes; LightGrey (#fafafa) did not show
// on a light page or card.
const ROW_PRESSABLE = cn(
  "hover:bg-klerosUIComponentsMediumBlue cursor-pointer focus-visible:bg-klerosUIComponentsMediumBlue",
  "focus-visible:outline-klerosUIComponentsPrimaryBlue focus-visible:outline-2 focus-visible:-outline-offset-2",
);

/**
 * Plain typed table (the core has none). Pair it with the core `StandardPagination` below it.
 * Columns size to their content; set `width` on the columns to keep them in place while loading and when rows arrive.
 * @example
 * <DataTable rows={cases} rowKey={(c) => c.id} isLoading={isLoading} empty={<EmptyState title="No cases" />}
 *   columns={[{ key: "id", header: "Case" }, { key: "court", header: "Court" },
 *     { key: "reward", header: "Reward", align: "right", render: (c) => <TokenAmount value={c.rewardWei} symbol="ETH" /> }]} />
 */
export function DataTable<T>({ columns, rows, rowKey, isLoading, empty, onRowPress, className }: Readonly<DataTableProps<T>>) {
  const cell = (c: DataTableColumn<T>) => cn("px-4 py-3", c.align === "right" ? "text-right" : "text-left");
  return (
    <div className={cn("border-klerosUIComponentsStroke rounded-base overflow-x-auto border", className)}>
      <table className="text-klerosUIComponentsPrimaryText w-full text-sm">
        <thead className="bg-klerosUIComponentsLightBackground text-klerosUIComponentsSecondaryText">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={cn(cell(c), "font-semibold")} style={{ width: c.width }}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading
            ? Array.from({ length: 3 }, (_, i) => (
                <tr key={i} className="border-klerosUIComponentsStroke border-t">
                  <td colSpan={columns.length} className="px-4 py-3">
                    <Skeleton className="h-5" />
                  </td>
                </tr>
              ))
            : rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  tabIndex={onRowPress ? 0 : undefined}
                  onClick={
                    onRowPress
                      ? (e) => {
                          if (!isOwnAction(e.target as Element, e.currentTarget)) onRowPress(row);
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowPress
                      ? (e) => {
                          // Only while the row itself has focus: Enter on a link inside it is the link's.
                          if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                          e.preventDefault();
                          onRowPress(row);
                        }
                      : undefined
                  }
                  className={cn("border-klerosUIComponentsStroke border-t", onRowPress && ROW_PRESSABLE)}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cell(c)}>
                      {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!isLoading && rows.length === 0 && empty}
    </div>
  );
}

export interface KeyValueItem {
  /** The fact's name, e.g. "Deadline". A `HelpTooltip` works here for a label that needs explaining. */
  label: React.ReactNode;
  /** The fact: text, a `TokenAmount`, an `AddressDisplay`, a `StatusBadge`, a `Countdown`. */
  value: React.ReactNode;
  /** Muted line under the value, e.g. "Locked in escrow". */
  hint?: React.ReactNode;
  /** Stable React key for lists that reorder. @default the row's index */
  id?: string | number;
}

export interface KeyValueListProps {
  /** Rows in display order. */
  items: KeyValueItem[];
  className?: string;
}

/**
 * Facts as label and value rows (a `dl`) with a divider between rows, inside a `Card` or alone.
 * Label left and value right when the list is at least 384px wide; label above value when it is narrower. The width is
 * the list's own (a container query), not the screen's, so a narrow card on a desktop stacks too. Long values wrap.
 * It fills the width of its container. Put a paragraph of free text under the list, not in a row.
 * @intent key value, facts, details list, properties, definition list, label value, details, summary, review step, info rows
 * @example
 * <Card fluid className="p-6">
 *   <KeyValueList items={[
 *     { label: "Court", value: "General Court" },
 *     { label: "Amount", value: <TokenAmount value={amountWei} symbol="ETH" />, hint: "Locked in escrow" },
 *     { label: "Seller", value: <AddressDisplay address={seller} /> },
 *   ]} />
 * </Card>
 */
export function KeyValueList({ items, className }: Readonly<KeyValueListProps>) {
  return (
    <dl className={cn("divide-klerosUIComponentsStroke @container flex w-full flex-col divide-y text-sm", className)}>
      {items.map((item, i) => (
        <div
          key={item.id ?? i}
          className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 @sm:flex-row @sm:items-baseline @sm:justify-between @sm:gap-4"
        >
          <dt className="text-klerosUIComponentsSecondaryText @sm:max-w-1/2 @sm:shrink-0">{item.label}</dt>
          <dd className="text-klerosUIComponentsPrimaryText min-w-0 break-words @sm:text-right">
            {item.value}
            {item.hint !== undefined && <span className="text-klerosUIComponentsSecondaryText block text-xs">{item.hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
