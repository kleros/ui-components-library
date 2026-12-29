import React, {
  useState,
  useEffect,
  KeyboardEvent,
  WheelEvent,
  ChangeEvent,
  FocusEvent,
  useRef,
  useCallback,
  useId,
} from "react";
import BigNumber from "bignumber.js";
import {
  resolveFormat,
  formatBigNumber as formatNumber,
  type FormatOptions,
} from "./format";

export type { FormatOptions };

export interface BigNumberFieldProps {
  /** The current value (controlled). `null` or `""` empties the field; `undefined` leaves the field
   * uncontrolled. Pass each change back in the same update: a value relayed later, from an effect or
   * a transition, can lose a leading `.` or `-`. While the field holds only `-`, `.` or `-.`, the
   * value the parent held, given again, keeps that text, whether it is a string or a new BigNumber:
   * the number the text was typed over, or an empty value. So setting the value to empty again keeps
   * that text too: a parent wired through `onValueChange` already holds an empty value then, and
   * `new BigNumber("")` is the NaN that `onChange` reported for `.`. Remount the field with a `key` to
   * clear it. */
  value?: string | BigNumber | null;
  /** The default value (uncontrolled). */
  defaultValue?: string | BigNumber;
  /** The minimum allowed value. */
  minValue?: string | BigNumber;
  /** The maximum allowed value. */
  maxValue?: string | BigNumber;
  /** The amount to increment or decrement by. */
  step?: string | BigNumber;
  /** Handler that is called when the value changes. The value is a bignumber.js `BigNumber` in display
   * units (for example ETH, not wei). Keep it as a decimal string with `value.toFixed()` and pass it
   * back as `value`, so a field that remounts shows it again; convert to wei in your own code.
   *
   * An emptied input is reported as 0, and `.` or
   * `-.` as NaN; a lone `-` is not reported. Blur empties a `-`, `.` or `-.`, which is then
   * reported as 0. `onValueChange` reports each of these as `null`. An error it throws for a number,
   * typed or set by a stepper, the wheel, Home or End, rejects the number and reaches the app; one
   * thrown for these is logged instead.
   * @example
   * <BigNumberField label="Deposit (ETH)" placeholder="0.0"
   *   value={deposit} onChange={(v) => setDeposit(v.toFixed())} /> */
  onChange?: (value: BigNumber) => void;
  /** Handler that is called when the value changes, with the same number as `onChange`, or `null`
   * when the input holds none: when it is emptied (where `onChange` gets 0) or holds only `-`, `.`
   * or `-.`. */
  onValueChange?: (value: BigNumber | null) => void;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input is read only. */
  isReadOnly?: boolean;
  /** Whether the input is required. */
  isRequired?: boolean;
  /** Whether the wheel scrolling is disabled. */
  isWheelDisabled?: boolean;
  /** ID for the input element. */
  id?: string;
  /** Label for the input. */
  label?: string;
  /** Description for the input. */
  description?: string;
  /** Error message for the input. */
  errorMessage?: string;
  /** Placeholder text for the input. */
  placeholder?: string;
  /** Format options for the BigNumber.toFormat method */
  formatOptions?: FormatOptions;
  /** Additional props for the input element. */
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  /** A function that returns an error message if a given value is invalid.
   * Return a string to denote invalid.*/
  validate?: (value: BigNumber | null) => true | null | undefined | string;
  /** Flag to enable field errors, alternative to `message`
   * This will show the validation errors from browser, or custom error in case `validate` is setup on Field.
   */
  showFieldError?: boolean;
  /** ClassName for field error message. */
  fieldErrorClassName?: string;
}

/** Parses a value, returning null for text BigNumber reads as NaN, such as "". */
const parseValue = (value: string | BigNumber): BigNumber | null => {
  const parsed = new BigNumber(value.toString());
  return parsed.isNaN() ? null : parsed;
};

/** Whether the text is the start of a number that holds none yet: "-", "." or "-.". */
const isNumberStart = (text: string) =>
  text === "-" || text === "." || text === "-.";

/**
 * Whether a value is the one given before: the same string, or a BigNumber that holds the same
 * number or, like it, none, as value={new BigNumber(amount)} gives on every render. No value,
 * undefined, is the same only as itself.
 */
const isSameValue = (
  a: string | BigNumber | undefined,
  b: string | BigNumber | undefined,
) => {
  if (a === undefined || b === undefined) return a === b;
  if (typeof a === "string" && typeof b === "string") return a === b;
  const [x, y] = [parseValue(a), parseValue(b)];
  return x === null || y === null ? x === y : x.isEqualTo(y);
};

export function useBigNumberField(props: BigNumberFieldProps) {
  // Configure BigNumber exponential
  useEffect(() => {
    BigNumber.config({
      EXPONENTIAL_AT: 1e9,
    });
  }, []);

  const {
    value: valueProp,
    defaultValue,
    minValue,
    maxValue,
    step = "1",
    onChange,
    onValueChange,
    isDisabled,
    isReadOnly,
    isWheelDisabled,
    id: propId,
    formatOptions,
  } = props;

  // `null` empties a controlled field, like "".
  const value = valueProp === null ? "" : valueProp;

  // Generate an ID if one is not provided
  const generatedId = useId();
  const id = propId || generatedId;

  // `decimals` fixes the fraction's length, so trailing zeros stay; without it the fraction is as short as it can be
  const formatBigNumber = useCallback(
    (value: BigNumber, decimals?: number) =>
      formatNumber(value, { decimalPlaces: decimals, formatOptions }),
    [formatOptions],
  );

  const stepBig = new BigNumber(step.toString()).abs();
  const minBig =
    minValue !== undefined ? new BigNumber(minValue.toString()) : undefined;
  const maxBig =
    maxValue !== undefined ? new BigNumber(maxValue.toString()) : undefined;

  // State for the input value
  const [inputValue, setInputValue] = useState<string>(() => {
    if (value !== undefined) {
      return parseValue(value) === null ? "" : value.toString();
    }
    const parsedDefault =
      defaultValue !== undefined ? parseValue(defaultValue) : null;
    return parsedDefault === null ? "" : formatBigNumber(parsedDefault);
  });

  // State to track if the input is currently formatted
  const [isFormatted, setIsFormatted] = useState<boolean>(false);

  // State to track input's validation
  const [validationResult, setValidationResult] = useState<{
    isInvalid: boolean;
    validationError?: string;
  }>({ isInvalid: false });

  // State for the numeric value
  const [numberValue, setNumberValue] = useState<BigNumber | null>(() => {
    try {
      if (value !== undefined) {
        return parseValue(value);
      }
      if (defaultValue !== undefined) {
        return parseValue(defaultValue);
      }
    } catch (error) {
      // If the value can't be parsed as a BigNumber, return null
      console.error("Error parsing initial BigNumber value:", error);
    }
    return null;
  });

  // Debounce timer reference for formatting after inactivity
  const formatTimerRef = useRef<number | null>(null);

  const numberValueRef = useRef(numberValue);
  numberValueRef.current = numberValue;

  // The text in the update being committed, and the text of the previous commit
  const inputValueRef = useRef(inputValue);
  inputValueRef.current = inputValue;
  const committedInputValueRef = useRef(inputValue);

  // The value given in the previous update, to tell a new value from the same one again
  const previousValueRef = useRef(value);

  // How many times blur has emptied the text and reported it. The value in the update with a new
  // report answers it, and the value sync runs for it even when the value is the one it had.
  const [blurReports, setBlurReports] = useState(0);
  const committedBlurReportsRef = useRef(blurReports);
  // Whether that report still waits for its answer. Blur reports 0 to onChange, and a parent wired
  // through it that keeps its value in the update with the report may pass the 0 back later, from
  // a transition, a timer or debounced state: until the user edits the field again, the first 0 it
  // gives answers the report.
  const awaitsBlurAnswerRef = useRef(false);

  // Update internal state when controlled value changes, or answers blur's report
  useEffect(() => {
    const previousValue = previousValueRef.current;
    previousValueRef.current = value;
    const answersBlur = blurReports !== committedBlurReportsRef.current;
    const isZero = value !== undefined && !!parseValue(value)?.isZero();
    // In the update with blur's report, any value but the one the parent held answers it, even no
    // value. A parent that keeps that value, given again or not, has not taken the report yet, if
    // it ever does: the report waits for the 0 it may pass back later, which answers it then.
    const keepsValue = isSameValue(value, previousValue) && !isZero;
    const answersLater = !answersBlur && awaitsBlurAnswerRef.current && isZero;
    if ((answersBlur && !keepsValue) || answersLater)
      awaitsBlurAnswerRef.current = false;
    if (value !== undefined) {
      // An answer that leaves the value as it was changes nothing, unless it is 0: a parent wired
      // through onChange may hold the 0 that blur reports already, after a "-" typed over its 0.
      if (answersBlur && value === previousValue && !isZero) return;
      // An echo of the field's own onChange or onValueChange keeps the text being typed.
      if (numberValueRef.current?.isEqualTo(value.toString())) return;
      try {
        const parsed = parseValue(value);
        // So does an empty value while the text holds no number yet, such as "." (NaN for
        // onChange) or "-" (null for onValueChange), if it comes in the same update as the edit
        // or is the value given before, as value={new BigNumber(amount)} is on every render.
        if (
          parsed === null &&
          numberValueRef.current === null &&
          (inputValueRef.current !== committedInputValueRef.current ||
            value.toString() === previousValue?.toString())
        )
          return;
        // So does the number the "-", "." or "-." was typed over, given again: the parent still
        // holds it, and value={new BigNumber(amount)} is a new value on every render. A string
        // value given again doesn't run this sync at all, and another string is a new value.
        if (
          parsed !== null &&
          isNumberStart(inputValueRef.current) &&
          isSameValue(value, previousValue)
        )
          return;
        // The new text is unformatted, so typing, pasting and the idle formatter treat it as such.
        setInputValue(parsed === null ? "" : value.toString());
        setNumberValue(parsed);
        setIsFormatted(false);
        // A number that answers blur's report, such as the 0 that onChange gets when blur empties
        // a "-" or ".", is validated: blur validated the empty text it replaces.
        if (parsed !== null && (answersBlur || answersLater))
          setValidationResult(getValidationResultRef.current(parsed));
      } catch (error) {
        console.error("Error updating BigNumber value:", error);
        setInputValue(value.toString());
        setNumberValue(null);
        setIsFormatted(false);
      }
    }
  }, [value, blurReports]);

  // A parent's echo comes in the same update as the edit it answers. In a later update, where the
  // text is unchanged, an empty value is the parent's own reset, even when the edit got no echo.
  // Likewise, only the value in the update with blur's report answers it. This compares
  // committed state rather than tracking when a handler ran: React can run the effects of an
  // earlier update after a handler has run.
  useEffect(() => {
    committedInputValueRef.current = inputValue;
    committedBlurReportsRef.current = blurReports;
  });

  // Apply formatting after 3 second of inactivity when numberValue changes. Typed text keeps its sign, decimal point
  // and fraction digits, trailing zeros included, and only gains grouping, prefix and suffix: "1.0" shown as "1"
  // would make a 5 typed after the pause 15. Leading zeros go ("03" shows "3"), as the next digit means the same.
  // Typed text that formatting would change otherwise ("1.", "-0") stays as typed until blur. Other text, such as a
  // value in exponential notation, is formatted in full.
  useEffect(() => {
    if (formatTimerRef.current !== null) {
      window.clearTimeout(formatTimerRef.current);
      formatTimerRef.current = null;
    }

    if (numberValue !== null && !isFormatted) {
      // The fraction's length as typed, or undefined for text that is not a plain decimal
      const point = inputValue.indexOf(".");
      const decimals = !/^-?\d*\.?\d*$/.test(inputValue)
        ? undefined
        : point < 0
          ? 0
          : inputValue.length - point - 1;
      if (
        decimals === undefined ||
        numberValue.toFixed(decimals) ===
          inputValue.replace(/^(-?)0+(?=\d)/, "$1")
      ) {
        formatTimerRef.current = window.setTimeout(() => {
          setInputValue(formatBigNumber(numberValue, decimals));
          setIsFormatted(true);
          formatTimerRef.current = null;
        }, 3000);
      }
    }

    return () => {
      if (formatTimerRef.current !== null) {
        window.clearTimeout(formatTimerRef.current);
        formatTimerRef.current = null;
      }
    };
  }, [numberValue, isFormatted, formatBigNumber, inputValue]);

  // Check if increment/decrement buttons should be disabled
  const canIncrement = (): boolean => {
    if (isDisabled || isReadOnly) return false;
    if (maxBig === undefined || numberValue === null) return true;

    return numberValue.plus(stepBig).isLessThanOrEqualTo(maxBig);
  };

  const canDecrement = (): boolean => {
    if (isDisabled || isReadOnly) return false;
    if (minBig === undefined || numberValue === null) return true;

    return numberValue.minus(stepBig).isGreaterThanOrEqualTo(minBig);
  };

  // Clamp a value to the min/max range
  const clampValue = (value: BigNumber): BigNumber => {
    let clampedValue = value;

    // Clamp to min if defined
    if (minBig !== undefined && value.isLessThan(minBig)) {
      clampedValue = minBig;
    }

    // Clamp to max if defined
    if (maxBig !== undefined && value.isGreaterThan(maxBig)) {
      clampedValue = maxBig;
    }

    return clampedValue;
  };

  // Report that the text holds no number, typed or left by blur: onChange gets 0 for an emptied
  // input (null) and NaN for "." or "-.", and onValueChange gets null. An error thrown by onChange
  // is logged instead of thrown, as typing always has. Apps rely on that: an onChange that runs
  // viem's parseUnits throws for the NaN of ".". onValueChange runs either way.
  const emitNoNumber = (newValue: BigNumber | null) => {
    try {
      onChange?.(newValue ?? new BigNumber(0));
    } catch (error) {
      console.error("Error in BigNumberField onChange:", error);
    }
    onValueChange?.(null);
  };

  // Take the number a stepper, the wheel, Home or End sets. As typing does, it reports the number
  // to onChange before taking it, so an onChange that throws for it rejects it: the field keeps its
  // text and number, and the error reaches the app. An error from onValueChange, called after,
  // leaves the number taken.
  const takeNumber = (newValue: BigNumber) => {
    awaitsBlurAnswerRef.current = false;
    onChange?.(newValue);
    setNumberValue(newValue);
    setInputValue(newValue.toString());
    setIsFormatted(false);
    setValidationResult(getValidationResult(newValue));
    // NaN, from a minValue, maxValue or step that holds no number, is no number
    onValueChange?.(newValue.isNaN() ? null : newValue);
  };

  // Report a lone "-": onChange is not called for it, onValueChange gets null
  const emitLoneMinus = () => {
    onValueChange?.(null);
  };

  // Handle increment/decrement
  const increment = () => {
    if (!canIncrement()) return;

    let newValue: BigNumber;
    if (numberValue === null) {
      newValue = stepBig;
    } else {
      newValue = numberValue.plus(stepBig);
    }

    // Keep the new value within minValue and maxValue, as react-aria's NumberField does: a step up
    // from empty or from below minValue can still fall short of it.
    takeNumber(clampValue(newValue));
  };

  const decrement = () => {
    if (!canDecrement()) return;

    let newValue: BigNumber;
    if (numberValue === null) {
      newValue = stepBig.negated();
    } else {
      newValue = numberValue.minus(stepBig);
    }

    // Keep the new value within minValue and maxValue, as react-aria's NumberField does: a step
    // down from empty or from above maxValue can still exceed it.
    takeNumber(clampValue(newValue));
  };

  // Helper function to escape special characters in regex
  const escapeRegExp = (string: string): string => {
    return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  };

  // Unformat a formatted string to a raw number string
  const unformatValue = (formattedValue: string): string => {
    if (!formattedValue) return "";

    const formatConfig = resolveFormat(props.formatOptions);

    // Remove prefix and suffix
    let result = formattedValue;
    if (formatConfig.prefix && result.startsWith(formatConfig.prefix)) {
      result = result.substring(formatConfig.prefix.length);
    }
    if (formatConfig.suffix && result.endsWith(formatConfig.suffix)) {
      result = result.substring(0, result.length - formatConfig.suffix.length);
    }

    // Remove group separators
    // eslint-disable-next-line security/detect-non-literal-regexp
    const groupSepRegex = new RegExp(
      escapeRegExp(formatConfig.groupSeparator),
      "g",
    );
    result = result.replace(groupSepRegex, "");

    // Replace decimal separator with standard dot if needed
    if (formatConfig.decimalSeparator !== ".") {
      // eslint-disable-next-line security/detect-non-literal-regexp
      const decimalSepRegex = new RegExp(
        escapeRegExp(formatConfig.decimalSeparator),
        "g",
      );
      result = result.replace(decimalSepRegex, ".");
    }

    return result.trim();
  };

  // Validate input to only allow numbers, decimal points, and minus signs
  const isValidInput = (input: string): boolean => {
    // Allow empty string
    if (input === "") return true;

    // Allow a single minus sign at the beginning
    if (input === "-") return true;

    // A negative zero ("-0", "-0.") is 0, which a minimum of 0 allows, so the clamp would keep it: the field
    // would show "-0" and onChange would get -0. Above 0 the clamp moves it to the minimum, as it does any
    // other negative.
    if (/^-(?:0+\.?0*|\.0+)$/.test(input) && minBig?.isZero()) return false;

    // Regular expression to match valid number format (including decimal and negative)
    const regex = /^-?\d*\.?\d*$/;
    return regex.test(input);
  };

  // Handle input change
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    // A formatted text is unformatted first, and is no longer formatted once the user has typed
    const text = isFormatted ? unformatValue(e.target.value) : e.target.value;
    // Refused text leaves the field formatted, so the next edit is still unformatted first
    if (!isValidInput(text)) return;
    if (isFormatted) setIsFormatted(false);
    // The user edits the field again, so a value given later no longer answers blur's report
    awaitsBlurAnswerRef.current = false;

    if (text === "" || text === "-") {
      setInputValue(text);
      setNumberValue(null);
      if (text === "") {
        emitNoNumber(null);
      } else {
        emitLoneMinus();
      }
      return;
    }

    let newNumberValue: BigNumber;
    try {
      newNumberValue = new BigNumber(text);
    } catch (error) {
      // If the input can't be parsed as a BigNumber, just update the input value
      console.error("Error parsing input as BigNumber:", error);
      setInputValue(text);
      setNumberValue(null);
      return;
    }
    // "." or "-." holds no number yet: keep the text instead of showing "NaN".
    // onChange still gets NaN, as it always has.
    if (newNumberValue.isNaN()) {
      setInputValue(text);
      setNumberValue(null);
      emitNoNumber(newNumberValue);
      return;
    }
    // Clamp the value to min/max range
    const clampedValue = clampValue(newNumberValue);

    // Report the number before taking it. An onChange that throws for it leaves a parent wired
    // through it on its value, so the field rejects the number too: it keeps its text, formatted
    // or not, and the error reaches the app, as a stepper's does.
    try {
      onChange?.(clampedValue);
    } catch (error) {
      if (isFormatted) setIsFormatted(true);
      throw error;
    }

    // Update the input value and state
    if (!clampedValue.isEqualTo(newNumberValue)) {
      // If the value was clamped, update the input to show the clamped value
      setInputValue(clampedValue.toString());
    } else {
      setInputValue(text);
    }

    setNumberValue(clampedValue);
    onValueChange?.(clampedValue);
  };

  // Handle focus event to unformat the value
  const handleFocus = (_ignored: FocusEvent<HTMLInputElement>) => {
    // Clear any existing format timer when the user focuses on the input
    if (formatTimerRef.current !== null) {
      window.clearTimeout(formatTimerRef.current);
      formatTimerRef.current = null;
    }

    if (isFormatted && numberValue !== null) {
      // Unformat the value when the user focuses on the input
      setInputValue(numberValue.toString());
      setIsFormatted(false);
    }
  };

  // Handle blur event to normalize and format the input value
  const handleBlur = () => {
    // The text left after blur, which the required check sees
    let text = inputValue;
    // "-", "." or "-." holds no number: blur empties it, and reports that as deleting it would
    const empties = numberValue === null && inputValue !== "";
    if (numberValue !== null) {
      // Format the number using BigNumber.toFormat
      text = formatBigNumber(numberValue);
      setInputValue(text);
      setIsFormatted(true);
    } else if (empties) {
      text = "";
      setInputValue(text);
    }

    setValidationResult(getValidationResult(undefined, text));
    if (empties) {
      setBlurReports((reports) => reports + 1);
      // Only a parent wired through onChange gets the 0, so only one can pass it back later. The
      // field can't tell it from a parent passing onChange for something else: it waits for both.
      awaitsBlurAnswerRef.current = onChange !== undefined;
      emitNoNumber(null);
    }
  };

  // Handle keyboard events
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (isDisabled || isReadOnly) return;

    // Allow: backspace, delete, tab, escape, enter, decimal point, minus sign
    const allowedKeys = [
      "Backspace",
      "Delete",
      "Tab",
      "Escape",
      "Enter",
      ".",
      "-",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End",
    ];

    // Allow Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X, and Cmd with them on macOS
    if (
      ((e.ctrlKey || e.metaKey) && ["a", "c", "v", "x"].includes(e.key)) ||
      allowedKeys.includes(e.key) ||
      // Allow numbers
      /^\d$/.test(e.key)
    ) {
      // Special handling for minus sign - only allow at the beginning
      if (e.key === "-" && e.currentTarget.selectionStart !== 0) {
        e.preventDefault();
        return;
      }

      // Special handling for decimal point - only allow one. Typing replaces the selected text,
      // so a selected decimal point does not count. A formatted text whose decimal separator is
      // not "." holds "." only as a group separator.
      if (e.key === ".") {
        const { value: text, selectionStart, selectionEnd } = e.currentTarget;
        const { decimalSeparator } = resolveFormat(formatOptions);
        const unselected =
          isFormatted && decimalSeparator !== "."
            ? text
            : text.slice(0, selectionStart ?? text.length) +
              text.slice(selectionEnd ?? text.length);
        if (unselected.includes(".")) {
          e.preventDefault();
          return;
        }
      }

      // Handle special key actions
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          increment();
          break;
        case "ArrowDown":
          e.preventDefault();
          decrement();
          break;
        case "Home":
          if (minBig !== undefined) {
            e.preventDefault();
            takeNumber(minBig);
          }
          break;
        case "End":
          if (maxBig !== undefined) {
            e.preventDefault();
            takeNumber(maxBig);
          }
          break;
      }

      return;
    }

    // Prevent all other keys
    e.preventDefault();
  };

  // prevent page scrolling when scrolling inside input
  useEffect(() => {
    const input = document.getElementById(id);

    const preventScroll = (e: globalThis.WheelEvent) => {
      if (input && document.activeElement === input) {
        // Stop page scroll
        e.preventDefault();
      }
    };

    input?.addEventListener("wheel", preventScroll, { passive: false });

    return () => {
      input?.removeEventListener("wheel", preventScroll);
    };
  }, [id]);

  // Handle wheel events
  const handleWheel = (e: WheelEvent<HTMLInputElement>) => {
    const input = document.getElementById(id);
    if (
      isDisabled ||
      isReadOnly ||
      isWheelDisabled ||
      // only scroll if input is in focus
      document.activeElement !== input
    )
      return;

    // If on a trackpad, users can scroll in both X and Y at once, check the magnitude of the change
    // if it's mostly in the X direction, then just return, the user probably doesn't mean to inc/dec
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) {
      return;
    }

    if (e.deltaY > 0) {
      increment();
    } else if (e.deltaY < 0) {
      decrement();
    }
  };

  // Generate ARIA attributes for accessibility
  const getAriaAttributes = () => {
    const ariaAttributes: Record<string, any> = {
      role: "spinbutton",
      "aria-valuemin": minBig?.toString() || "",
      "aria-valuemax": maxBig?.toString() || "",
      "aria-valuenow": numberValue?.toString() || "",
      "aria-valuetext": numberValue?.toString() || "",
    };

    if (isDisabled) {
      ariaAttributes["aria-disabled"] = true;
    }

    if (isReadOnly) {
      ariaAttributes["aria-readonly"] = true;
    }

    if (props.isRequired) {
      ariaAttributes["aria-required"] = true;
    }

    return ariaAttributes;
  };

  // Input props
  const getInputProps: () => React.InputHTMLAttributes<HTMLInputElement> =
    () => ({
      id,
      type: "text",
      inputMode: "decimal" as const,
      value: inputValue,
      onChange: handleChange,
      onFocus: handleFocus,
      onBlur: handleBlur,
      onKeyDown: handleKeyDown,
      onWheel: handleWheel,
      disabled: isDisabled || isReadOnly,
      readOnly: isReadOnly,
      required: props.isRequired,
      placeholder: props.placeholder,
      "aria-invalid": validationResult?.isInvalid,
      ...getAriaAttributes(),
      ...props.inputProps,
    });

  // Label props
  const getLabelProps = () => ({
    htmlFor: id,
  });

  // Field Error Render props
  const getValidationResult = (value?: BigNumber, text = inputValue) => {
    const fieldErrorProps = {
      isInvalid: false,
      validationError: "",
    };

    if (props.isRequired && (value ? value.toString() : text).trim() === "") {
      fieldErrorProps.isInvalid = true;
      fieldErrorProps.validationError = "Please fill out this field.";
    }

    // Typing, the steppers and Home and End keep a number within minValue and maxValue, but a value
    // set from outside need not be, such as the 0 a parent wired through onChange holds for an
    // emptied field, and neither need a number typed before the range narrowed.
    const number = value ?? numberValue;
    if (number && minBig?.isGreaterThan(number)) {
      fieldErrorProps.isInvalid = true;
      fieldErrorProps.validationError = `Value must be greater than or equal to ${formatBigNumber(minBig)}.`;
    } else if (number && maxBig?.isLessThan(number)) {
      fieldErrorProps.isInvalid = true;
      fieldErrorProps.validationError = `Value must be less than or equal to ${formatBigNumber(maxBig)}.`;
    }

    const validate = props.validate;
    if (validate) {
      const result = validate(number);
      if (typeof result === "string") {
        fieldErrorProps.isInvalid = true;
        fieldErrorProps.validationError = result;
      }
    }
    return fieldErrorProps;
  };
  // For the value sync, which runs only when the value changes
  const getValidationResultRef = useRef(getValidationResult);
  getValidationResultRef.current = getValidationResult;

  // Increment button props
  const getIncrementButtonProps = () => ({
    type: "button" as const,
    "aria-label": "Increment",
    "aria-controls": id,
    isDisabled: !canIncrement(),
    onPress: increment,
  });

  // Decrement button props
  const getDecrementButtonProps = () => ({
    type: "button" as const,
    "aria-label": "Decrement",
    "aria-controls": id,
    isDisabled: !canDecrement(),
    onPress: decrement,
  });

  // Group props
  const getGroupProps = () => ({
    "aria-disabled": isDisabled || undefined,
  });

  // Description props
  const getDescriptionProps = () => ({
    id: props.description ? `${id}-description` : undefined,
    slot: "description",
  });

  // Error message props
  const getErrorMessageProps = () => ({
    id: props.errorMessage ? `${id}-error` : undefined,
  });

  return {
    inputProps: getInputProps(),
    labelProps: getLabelProps(),
    incrementButtonProps: getIncrementButtonProps(),
    decrementButtonProps: getDecrementButtonProps(),
    groupProps: getGroupProps(),
    descriptionProps: getDescriptionProps(),
    errorMessageProps: getErrorMessageProps(),
    validationResult,
    inputValue,
    numberValue,
    canIncrement: canIncrement(),
    canDecrement: canDecrement(),
  };
}
