import BigNumber from "bignumber.js";

export interface FormatOptions {
  /** String to prepend */
  prefix?: string;
  /** Decimal separator */
  decimalSeparator?: string;
  /** Grouping separator of the integer part */
  groupSeparator?: string;
  /** Primary grouping size of the integer part */
  groupSize?: number;
  /** Secondary grouping size of the integer part */
  secondaryGroupSize?: number;
  /** Grouping separator of the fraction part */
  fractionGroupSeparator?: string;
  /** Grouping size of the fraction part */
  fractionGroupSize?: number;
  /** String to append */
  suffix?: string;
}

// Default format configuration
export const DEFAULT_FORMAT = {
  prefix: "",
  decimalSeparator: ".",
  groupSeparator: ",",
  groupSize: 3,
  secondaryGroupSize: 0,
  fractionGroupSeparator: " ",
  fractionGroupSize: 0,
  suffix: "",
};

/**
 * The default format with the caller's options over it. A key set to `undefined` (a locale still loading) keeps its
 * default, and one separator set to the other's default swaps the two: with the same character for both, 1234.5 would
 * read "1,234,5".
 */
export const resolveFormat = (
  formatOptions: FormatOptions = {},
): Required<FormatOptions> => {
  const set = Object.fromEntries(
    Object.entries(formatOptions).filter(([, value]) => value !== undefined),
  ) as FormatOptions;
  const format = { ...DEFAULT_FORMAT, ...set };
  if (format.decimalSeparator === format.groupSeparator) {
    if (set.groupSeparator === undefined)
      format.groupSeparator = DEFAULT_FORMAT.decimalSeparator;
    else if (set.decimalSeparator === undefined)
      format.decimalSeparator = DEFAULT_FORMAT.groupSeparator;
  }
  return format;
};

/**
 * How `formatBigNumber` cuts the digits past `decimalPlaces`, named as in `Intl.NumberFormat`'s `roundingMode`:
 * `"halfExpand"` rounds half away from zero, `"trunc"` drops them (toward zero), so the text never shows more than
 * the value.
 */
export type FormatRounding = "trunc" | "halfExpand";

export interface FormatBigNumberOptions {
  /**
   * The value is in base units of a token with this many decimals (18 for wei, 6 for USDC): it is shifted by that
   * many places before formatting, with no rounding. @default 0 (the value is already in display units)
   */
  baseUnitDecimals?: number;
  /**
   * Digits after the decimal separator. The value is cut to this many with `rounding`, and they all show,
   * trailing zeros included (0.5 shows "0.5000" at 4). Unset: every digit the value has, none added, none cut.
   */
  decimalPlaces?: number;
  /**
   * With `decimalPlaces`: the zeros at the end of the cut fraction go, down to this many digits, and the
   * decimal separator with them at 0 (0.5 shows "0.5" at 4 places with 0, "0.50" with 2). Unset: none go.
   */
  minDecimalPlaces?: number;
  /** With `decimalPlaces`: how the digits past it are cut. @default "halfExpand" */
  rounding?: FormatRounding;
  /**
   * With `decimalPlaces`: a non-zero value that rounds to zero shows as "<" and the smallest step, written with the
   * same options ("<0.0001" at 4 places, "-<0.0001" when negative, "<1" at 0), not as zero.
   */
  lessThanStep?: boolean;
  /**
   * Separators, grouping, prefix and suffix, over the default "1,234.5": the BigNumberField `formatOptions`.
   * Set only `decimalSeparator: ","` and the groups take the ".".
   */
  formatOptions?: FormatOptions;
}

// A constructor of its own: settings an app or the field give the shared one with BigNumber.config never reach it.
const Big = BigNumber.clone();

/**
 * Formats a number for display with bignumber.js's `toFormat`, as the BigNumberField does: no precision is lost,
 * and the text is never in exponential notation. Every setting comes with the call; no global BigNumber setting is
 * read or changed. The text is for display only: keep the number for maths.
 * @param value a BigNumber, a bigint, a number or a decimal string; in base units when `baseUnitDecimals` is set
 * @example
 * formatBigNumber("1234567.891"); // "1,234,567.891"
 * formatBigNumber(1234560000000000000n, { baseUnitDecimals: 18, decimalPlaces: 4 }); // "1.2346"
 * formatBigNumber(6000000000000000000n, { baseUnitDecimals: 18, decimalPlaces: 2 }); // "6.00"
 * formatBigNumber("287936.99", { decimalPlaces: 0, rounding: "trunc",
 *   formatOptions: { groupSeparator: ".", decimalSeparator: "," } }); // "287.936"
 */
export function formatBigNumber(
  value: BigNumber.Value | bigint,
  options: FormatBigNumberOptions = {},
): string {
  const {
    baseUnitDecimals = 0,
    decimalPlaces,
    minDecimalPlaces,
    rounding = "halfExpand",
    lessThanStep,
    formatOptions,
  } = options;
  const format = resolveFormat(formatOptions);
  const number = new Big(
    typeof value === "bigint" ? String(value) : value,
  ).shiftedBy(-baseUnitDecimals);
  if (decimalPlaces === undefined) return number.toFormat(format);

  const roundingMode =
    rounding === "trunc" ? Big.ROUND_DOWN : Big.ROUND_HALF_UP;
  const cut = number.decimalPlaces(decimalPlaces, roundingMode);
  if (lessThanStep && !number.isZero() && cut.isZero()) {
    const step = new Big(1)
      .shiftedBy(-decimalPlaces)
      .toFormat(decimalPlaces, roundingMode, format);
    return (number.isNegative() ? "-<" : "<") + step;
  }
  // The cut value's own digits, at least minDecimalPlaces: formatting the value at fewer places than
  // decimalPlaces gives the same digits, and keeps the sign of a negative value that rounds to zero.
  const places =
    minDecimalPlaces === undefined
      ? decimalPlaces
      : Math.min(
          decimalPlaces,
          Math.max(minDecimalPlaces, cut.decimalPlaces() ?? 0),
        );
  return number.toFormat(places, roundingMode, format);
}
