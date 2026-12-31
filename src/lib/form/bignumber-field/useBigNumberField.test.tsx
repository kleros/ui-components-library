import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { flushSync } from "react-dom";
import BigNumber from "bignumber.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BigNumberFieldProps, useBigNumberField } from "./useBigNumberField";

const Field = (props: BigNumberFieldProps) => (
  <input {...useBigNumberField(props).inputProps} />
);

// The documented controlled pattern: keep `v.toFixed()` and pass it back as `value`. `held` records each value kept.
const Controlled = ({
  held,
  ...props
}: BigNumberFieldProps & { held: string[] }) => {
  const [value, setValue] = React.useState("");
  return (
    <Field
      {...props}
      value={value}
      onChange={(v) => {
        held.push(v.toFixed());
        setValue(v.toFixed());
      }}
    />
  );
};

// Types text at the end of the field, one key at a time, as a user does.
const type = (input: HTMLElement, text: string) => {
  for (const key of text) {
    fireEvent.change(input, {
      target: { value: (input as HTMLInputElement).value + key },
    });
  }
};

// The idle-format timer runs 3s after the numeric value changes.
const passIdleFormatDelay = () =>
  act(() => {
    vi.advanceTimersByTime(3500);
  });

describe("useBigNumberField controlled mount", () => {
  it.each([
    ["string", "1000"],
    ["BigNumber", new BigNumber("1000")],
  ])("shows a %s value unformatted", (_, value) => {
    render(<Field value={value} />);

    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "1000");
  });

  it("formats an uncontrolled default value", () => {
    render(<Field defaultValue="1000" />);

    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "1,000");
  });
});

describe("useBigNumberField controlled value change", () => {
  it.each([
    ["string", "1", "7"],
    ["BigNumber", new BigNumber("1"), new BigNumber("7")],
  ])(
    "replaces focused in-progress text with a new %s value",
    (_, echo, next) => {
      const { rerender } = render(<Field value="5" />);
      const input = screen.getByRole("spinbutton");
      input.focus();
      fireEvent.change(input, { target: { value: "1." } });
      rerender(<Field value={echo} />);
      expect(input).toHaveProperty("value", "1.");

      // No blur: the in-progress "1." is still in the input when the value changes.
      rerender(<Field value={next} />);

      expect(document.activeElement).toBe(input);
      expect(input).toHaveProperty("value", "7");
    },
  );

  const onChange = () => {};
  const onValueChange = () => {};

  // An echo comes in the same update as the field's report. These parents do not echo, so an
  // empty value in a later update is their own reset.
  it.each([
    ['"." reported as NaN to an onChange that ignores it', ".", { onChange }],
    [
      '"-" reported to an onValueChange that only observes',
      "-",
      { onChange, onValueChange },
    ],
    ['"-", which onChange is not told about', "-", { onChange }],
  ])(
    "empties %s when the value changes to empty in a later update",
    (_, text, handlers: BigNumberFieldProps) => {
      const { rerender } = render(<Field value="5" {...handlers} />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: text } });

      rerender(<Field value="" {...handlers} />);

      expect(input).toHaveProperty("value", "");
    },
  );
});

describe("useBigNumberField controlled value precision", () => {
  it.each([
    ["a fractional step", "1.5", "1.7"],
    ["a difference past 2^53", "9007199254740992", "9007199254740993"],
    ["a difference past double precision", "0.1", "0.10000000000000001"],
  ])("replaces the text on %s", (_, from, to) => {
    const { rerender } = render(<Field value={from} />);
    const input = screen.getByRole("spinbutton");

    rerender(<Field value={to} />);
    expect(input).toHaveProperty("value", to);

    rerender(<Field value={new BigNumber(from)} />);
    expect(input).toHaveProperty("value", from);
  });
});

describe("useBigNumberField empty string value", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // The idle-format timer runs 3s after the numeric value changes.
  const passIdleFormatDelay = () =>
    act(() => {
      vi.advanceTimersByTime(3500);
    });

  it('mounts empty with value=""', () => {
    render(<Field value="" />);
    const input = screen.getByRole("spinbutton");

    passIdleFormatDelay();

    expect(input).toHaveProperty("value", "");
    expect(input.getAttribute("aria-valuetext")).not.toMatch(/NaN/);
  });

  it('mounts empty with defaultValue=""', () => {
    render(<Field defaultValue="" />);
    const input = screen.getByRole("spinbutton");

    passIdleFormatDelay();

    expect(input).toHaveProperty("value", "");
  });

  it('empties when the controlled value changes to ""', () => {
    const { rerender } = render(<Field value="5" />);
    const input = screen.getByRole("spinbutton");

    rerender(<Field value="" />);
    passIdleFormatDelay();
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "");
    expect(input.getAttribute("aria-valuetext")).not.toMatch(/NaN/);
  });
});

describe("useBigNumberField null value", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // The idle-format timer runs 3s after the numeric value changes.
  const passIdleFormatDelay = () =>
    act(() => {
      vi.advanceTimersByTime(3500);
    });

  it("mounts empty with value={null}", () => {
    render(<Field value={null} />);
    const input = screen.getByRole("spinbutton");

    passIdleFormatDelay();
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "");
    expect(input.getAttribute("aria-valuenow")).toBe("");
  });

  it.each([
    ["string", "5"],
    ["BigNumber", new BigNumber("5")],
  ])("empties when a %s value changes to null", (_, from) => {
    const { rerender } = render(<Field value={from} />);
    const input = screen.getByRole("spinbutton");

    rerender(<Field value={null} />);
    passIdleFormatDelay();
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "");
    expect(input.getAttribute("aria-valuenow")).toBe("");
  });

  it("shows a value set after null", () => {
    const { rerender } = render(<Field value={null} />);
    const input = screen.getByRole("spinbutton");

    rerender(<Field value="7" />);

    expect(input).toHaveProperty("value", "7");
    expect(input.getAttribute("aria-valuenow")).toBe("7");
  });
});

describe("useBigNumberField onValueChange", () => {
  /** The values passed to a change handler, as strings, with null kept as null. */
  const reported = (handler: ReturnType<typeof vi.fn>) =>
    handler.mock.calls.map(([value]) =>
      value === null ? null : String(value),
    );

  it.each([
    ["while editing", false],
    ["after blur formats it", true],
  ])(
    "reports an input emptied %s as null while onChange gets 0",
    (_, formatFirst) => {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      render(
        <Field
          defaultValue="1234"
          onChange={onChange}
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("spinbutton");
      // Blur formats the text, so the next edit goes through the unformatting path.
      if (formatFirst) fireEvent.blur(input);

      fireEvent.change(input, { target: { value: "" } });

      expect(input).toHaveProperty("value", "");
      expect(reported(onValueChange)).toEqual([null]);
      expect(reported(onChange)).toEqual(["0"]);
    },
  );

  it("reports typed, stepped and clamped values like onChange", () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    render(
      <Field
        minValue="0"
        maxValue="10"
        onChange={onChange}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("spinbutton");

    fireEvent.change(input, { target: { value: "7" } });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    // Blur formats the text, so "50" goes through the unformatting path.
    fireEvent.blur(input);
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.keyDown(input, { key: "Home" });
    fireEvent.keyDown(input, { key: "End" });
    fireEvent.keyDown(input, { key: "ArrowDown" });

    expect(reported(onValueChange)).toEqual(["7", "8", "10", "0", "10", "9"]);
    expect(reported(onChange)).toEqual(reported(onValueChange));
  });

  it("reports null to onValueChange, not NaN, when Home sets a minValue that holds no number", () => {
    const onValueChange = vi.fn();
    render(<Field minValue="" onValueChange={onValueChange} />);

    fireEvent.keyDown(screen.getByRole("spinbutton"), { key: "Home" });

    expect(onValueChange).toHaveBeenCalledWith(null);
  });

  it.each([
    [".", "while editing", false],
    [".", "after blur formats it", true],
    ["-.", "while editing", false],
  ])(
    'keeps "%s" typed %s, and reports it as null while onChange gets NaN',
    (text, _, formatFirst) => {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      render(
        <Field
          defaultValue="1234"
          onChange={onChange}
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("spinbutton");
      if (formatFirst) fireEvent.blur(input);

      fireEvent.change(input, { target: { value: text } });

      expect(input).toHaveProperty("value", text);
      expect(input.getAttribute("aria-valuenow")).toBe("");
      expect(reported(onValueChange)).toEqual([null]);
      // onChange gets NaN for this text, as it always has
      expect(reported(onChange)).toEqual(["NaN"]);
    },
  );

  it.each([
    ["while editing", false],
    ["after blur formats it", true],
  ])(
    "reports a lone minus sign typed %s as null, where onChange is not called",
    (_, formatFirst) => {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      render(
        <Field
          defaultValue="5"
          onChange={onChange}
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("spinbutton");
      if (formatFirst) fireEvent.blur(input);

      fireEvent.change(input, { target: { value: "-" } });

      expect(input).toHaveProperty("value", "-");
      expect(reported(onValueChange)).toEqual([null]);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it("unformats formatted text the user edits, which then stops being formatted", () => {
    const onValueChange = vi.fn();
    render(<Field defaultValue="1234" onValueChange={onValueChange} />);
    const input = screen.getByRole("spinbutton");
    // Blur formats the text
    fireEvent.blur(input);
    expect(input).toHaveProperty("value", "1,234");

    fireEvent.change(input, { target: { value: "1,2345" } });
    expect(input).toHaveProperty("value", "12345");
    expect(reported(onValueChange)).toEqual(["12345"]);

    // the text is plain now, so a comma is no longer read as a group separator
    fireEvent.change(input, { target: { value: "12,345" } });
    expect(input).toHaveProperty("value", "12345");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it.each([".", "-.", "-"])(
    'empties "%s" on blur and reports it as an emptied input',
    (text) => {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      render(
        <Field
          defaultValue="5"
          onChange={onChange}
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: text } });
      onChange.mockClear();
      onValueChange.mockClear();

      fireEvent.blur(input);

      expect(input).toHaveProperty("value", "");
      expect(reported(onChange)).toEqual(["0"]);
      expect(reported(onValueChange)).toEqual([null]);
    },
  );
});

describe("useBigNumberField required on blur", () => {
  it.each([".", "-.", "-"])(
    'flags a required field whose "%s" blur empties',
    (text) => {
      render(<Field isRequired />);
      const input = screen.getByRole("spinbutton");

      fireEvent.change(input, { target: { value: text } });
      fireEvent.blur(input);

      expect(input).toHaveProperty("value", "");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    },
  );
});

describe("useBigNumberField decimal point key", () => {
  it.each([
    ["the whole text", 0, 3, true],
    ["the decimal point", 1, 2, true],
    ["digits only", 0, 1, false],
    ["nothing", 3, 3, false],
  ])(
    'accepts "." over "1.5" with %s selected only if the point is selected',
    (_, start, end, accepted) => {
      render(<Field defaultValue="1.5" />);
      const input = screen.getByRole("spinbutton") as HTMLInputElement;
      input.setSelectionRange(start, end);

      // fireEvent returns false when the handler prevented the keystroke
      expect(fireEvent.keyDown(input, { key: "." })).toBe(accepted);
    },
  );

  it.each([
    [
      "the default format, where it is the decimal point",
      {},
      "1,234.5",
      5,
      true,
    ],
    [
      "a decimal comma, where it is a group separator",
      { decimalSeparator: ",", groupSeparator: "." },
      "1.234,5",
      1,
      false,
    ],
  ])(
    'accepts "." over a selected "." in formatted text with %s',
    (_, formatOptions, formatted, point, accepted) => {
      render(<Field defaultValue="1234.5" formatOptions={formatOptions} />);
      const input = screen.getByRole("spinbutton") as HTMLInputElement;
      // Blur formats the text
      fireEvent.blur(input);
      expect(input).toHaveProperty("value", formatted);
      input.setSelectionRange(point, point + 1);

      expect(fireEvent.keyDown(input, { key: "." })).toBe(accepted);
    },
  );
});

describe("useBigNumberField controlled through onValueChange", () => {
  const BigNumberState = () => {
    const [value, setValue] = React.useState<BigNumber | null>(
      new BigNumber("12"),
    );
    return (
      <>
        <Field value={value} onValueChange={setValue} />
        <output>{value === null ? "empty" : value.toString()}</output>
      </>
    );
  };

  const StringState = () => {
    const [amount, setAmount] = React.useState("12");
    return (
      <>
        <Field
          value={amount}
          onValueChange={(value) => setAmount(value?.toString() ?? "")}
        />
        <output>{amount === "" ? "empty" : amount}</output>
      </>
    );
  };

  it.each([
    ["a BigNumber | null", BigNumberState],
    ["a string", StringState],
  ])(
    "keeps a cleared field empty and a typed 0 as 0 with %s state",
    (_, Harness) => {
      render(<Harness />);
      const input = screen.getByRole("spinbutton");
      const state = screen.getByRole("status");

      fireEvent.change(input, { target: { value: "" } });
      expect(state.textContent).toBe("empty");
      expect(input).toHaveProperty("value", "");
      expect(input.getAttribute("aria-valuenow")).toBe("");

      fireEvent.change(input, { target: { value: "0" } });
      expect(state.textContent).toBe("0");
      expect(input).toHaveProperty("value", "0");

      fireEvent.change(input, { target: { value: "0." } });
      expect(state.textContent).toBe("0");
      expect(input).toHaveProperty("value", "0.");
    },
  );

  it.each([
    ["a BigNumber | null", BigNumberState],
    ["a string", StringState],
  ])(
    "keeps text that holds no number yet over a number with %s state",
    (_, Harness) => {
      render(<Harness />);
      const input = screen.getByRole("spinbutton");
      const state = screen.getByRole("status");

      // The parent held 12, and now holds empty: the "." stays, so ".5" is 0.5 and not 5.
      fireEvent.change(input, { target: { value: "." } });
      expect(input).toHaveProperty("value", ".");
      expect(state.textContent).toBe("empty");
      fireEvent.change(input, { target: { value: ".5" } });
      expect(state.textContent).toBe("0.5");

      fireEvent.change(input, { target: { value: "-" } });
      expect(input).toHaveProperty("value", "-");
      expect(state.textContent).toBe("empty");
      fireEvent.change(input, { target: { value: "-5" } });
      expect(state.textContent).toBe("-5");
    },
  );
});

describe("useBigNumberField text that holds no number yet, controlled through onChange", () => {
  const StringEcho = ({
    initial = "12",
    ...props
  }: BigNumberFieldProps & { initial?: string }) => {
    const [amount, setAmount] = React.useState(initial);
    const [, rerender] = React.useReducer((n: number) => n + 1, 0);
    return (
      <>
        <Field
          {...props}
          value={amount}
          onChange={(v) => setAmount(v.toString())}
        />
        <output>{amount}</output>
        <button onClick={() => setAmount("")}>Reset</button>
        <button onClick={() => setAmount("50")}>Set 50</button>
        <button onClick={rerender}>Re-render</button>
      </>
    );
  };

  // A new BigNumber on every render, so each echo and each re-render runs the value sync.
  const FreshBigNumber = ({
    initial = "12",
    ...props
  }: BigNumberFieldProps & { initial?: string }) => {
    const [amount, setAmount] = React.useState(initial);
    const [, rerender] = React.useReducer((n: number) => n + 1, 0);
    return (
      <>
        <Field
          {...props}
          value={new BigNumber(amount)}
          onChange={(v) => setAmount(v.toString())}
        />
        <output>{amount}</output>
        <button onClick={() => setAmount("")}>Reset</button>
        <button onClick={rerender}>Re-render</button>
      </>
    );
  };

  const rerenderParent = () =>
    fireEvent.click(screen.getByRole("button", { name: "Re-render" }));

  it.each([
    ["string", StringEcho],
    ["fresh BigNumber", FreshBigNumber],
  ])(
    "keeps a leading decimal point when NaN echoes back as the %s value",
    (_, Harness) => {
      render(<Harness />);
      const input = screen.getByRole("spinbutton");
      const state = screen.getByRole("status");

      fireEvent.change(input, { target: { value: "." } });
      expect(state.textContent).toBe("NaN");
      expect(input).toHaveProperty("value", ".");
      // a re-render of the parent alone gives the same value again
      rerenderParent();
      expect(input).toHaveProperty("value", ".");

      fireEvent.change(input, { target: { value: ".5" } });
      expect(state.textContent).toBe("0.5");
      expect(input).toHaveProperty("value", ".5");
    },
  );

  it.each([
    ["string", StringEcho],
    ["fresh BigNumber", FreshBigNumber],
  ])(
    "keeps a lone minus sign when the parent re-renders with the same empty %s value",
    (_, Harness) => {
      render(<Harness initial="" />);
      const input = screen.getByRole("spinbutton");
      const state = screen.getByRole("status");

      fireEvent.change(input, { target: { value: "-" } });
      rerenderParent();
      expect(input).toHaveProperty("value", "-");

      fireEvent.change(input, { target: { value: "-5" } });
      expect(state.textContent).toBe("-5");
    },
  );

  // A parent that ignores what is typed and builds its value on every render
  const Ignoring = () => {
    const [, rerender] = React.useReducer((n: number) => n + 1, 0);
    return (
      <>
        <Field value={new BigNumber("12")} onChange={() => {}} />
        <button onClick={rerender}>Re-render</button>
      </>
    );
  };

  // A typed number, or an emptied text, that the parent didn't take gives way to its number given
  // again, as on 3.10.0: the parent can't refuse it any other way.
  it.each(["150", ""])(
    'still replaces "%s" with a number given again as a new BigNumber',
    (text) => {
      render(<Ignoring />);
      const input = screen.getByRole("spinbutton");

      fireEvent.change(input, { target: { value: text } });
      expect(input).toHaveProperty("value", text);
      rerenderParent();

      expect(input).toHaveProperty("value", "12");
    },
  );

  // As a string value given again does: React runs no value sync for a value that didn't change.
  it.each(["-", ".", "-."])(
    'keeps "%s" over the number it was typed over, given again as a new BigNumber',
    (text) => {
      render(<Ignoring />);
      const input = screen.getByRole("spinbutton");

      fireEvent.change(input, { target: { value: text } });
      rerenderParent();
      rerenderParent();

      expect(input).toHaveProperty("value", text);
    },
  );

  it("gives -5, not 125, when a fresh BigNumber parent re-renders between the - and the 5", () => {
    render(<FreshBigNumber />);
    const input = screen.getByRole<HTMLInputElement>("spinbutton");
    const state = screen.getByRole("status");

    fireEvent.change(input, { target: { value: "-" } });
    rerenderParent();
    expect(input).toHaveProperty("value", "-");
    // the 5 goes after the text the field shows, as a key press does
    fireEvent.change(input, { target: { value: `${input.value}5` } });

    expect(input).toHaveProperty("value", "-5");
    expect(state.textContent).toBe("-5");
  });

  it("shows the number a fresh BigNumber parent changes to while the text holds no number", () => {
    const Changing = () => {
      const [amount, setAmount] = React.useState("12");
      return (
        <>
          <Field value={new BigNumber(amount)} onChange={() => {}} />
          <button onClick={() => setAmount("15")}>Set 15</button>
        </>
      );
    };
    render(<Changing />);
    const input = screen.getByRole("spinbutton");

    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.click(screen.getByRole("button", { name: "Set 15" }));

    expect(input).toHaveProperty("value", "15");
  });

  it('shows the number a string parent gives again as another string while the text is "-"', () => {
    const Rewriting = () => {
      const [amount, setAmount] = React.useState("12");
      return (
        <>
          <Field value={amount} onChange={(v) => setAmount(v.toString())} />
          <button onClick={() => setAmount("12.0")}>Set 12.0</button>
        </>
      );
    };
    render(<Rewriting />);
    const input = screen.getByRole("spinbutton");

    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.click(screen.getByRole("button", { name: "Set 12.0" }));

    expect(input).toHaveProperty("value", "12.0");
  });

  it("validates only the parent's answer to blur's report, not the values it sets later", () => {
    const atMost10 = (value: BigNumber | null) =>
      value?.isGreaterThan(10) ? "At most 10" : true;
    render(<StringEcho validate={atMost10} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "." } });
    fireEvent.blur(input);
    expect(input).toHaveProperty("value", "0");

    fireEvent.click(screen.getByRole("button", { name: "Set 50" }));

    expect(input).toHaveProperty("value", "50");
    // as before, a value from outside is validated on the next blur
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  // A parent wired through onChange that passes each report back in a later update, or never
  const LateEcho = ({
    later,
    initial = "12",
    ...props
  }: BigNumberFieldProps & {
    later: (set: () => void) => void;
    initial?: string;
  }) => {
    const [amount, setAmount] = React.useState(initial);
    return (
      <>
        <Field
          {...props}
          value={amount}
          onChange={(v) => later(() => setAmount(v.toString()))}
        />
        <output>{amount}</output>
        <button onClick={() => setAmount("50")}>Set 50</button>
        <button onClick={() => setAmount("0")}>Set 0</button>
      </>
    );
  };
  const afterTimers = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  const answers: [string, (set: () => void) => void][] = [
    ["a timer", (set) => setTimeout(set, 0)],
    ["a transition", (set) => React.startTransition(set)],
  ];

  it.each(answers)(
    "validates the 0 a parent passes back from %s after blur empties a lone -",
    async (_, later) => {
      render(<LateEcho later={later} minValue="1" />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: "-" } });

      fireEvent.blur(input);
      await afterTimers();

      expect(screen.getByRole("status").textContent).toBe("0");
      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    },
  );

  it("validates the 0 a parent that held no number passes back from a timer after blur", async () => {
    render(
      <LateEcho later={(set) => setTimeout(set, 0)} initial="" minValue="1" />,
    );
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "-" } });

    fireEvent.blur(input);
    await afterTimers();

    expect(input).toHaveProperty("value", "0");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("validates the 0 a parent that gave no value yet passes back from a timer after blur", async () => {
    const UnsetLate = () => {
      const [amount, setAmount] = React.useState<string>();
      return (
        <Field
          minValue="1"
          value={amount}
          onChange={(v) => setTimeout(() => setAmount(v.toString()), 0)}
        />
      );
    };
    render(<UnsetLate />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "-" } });

    fireEvent.blur(input);
    await afterTimers();

    expect(input).toHaveProperty("value", "0");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it.each([
    ["a number", "12"],
    ["no number", ""],
  ])(
    "validates the 0 a fresh BigNumber parent holding %s passes back from a timer after re-rendering at blur",
    async (_, initial) => {
      // Re-renders with each report, as a form that marks the field touched on blur does
      const FreshLate = () => {
        const [amount, setAmount] = React.useState(initial);
        const [, rerender] = React.useReducer((n: number) => n + 1, 0);
        return (
          <Field
            minValue="1"
            value={new BigNumber(amount)}
            onChange={(v) => {
              rerender();
              setTimeout(() => setAmount(v.toString()), 0);
            }}
          />
        );
      };
      render(<FreshLate />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: "-" } });

      fireEvent.blur(input);
      await afterTimers();

      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    },
  );

  // The first 0 a parent gives after blur answers the report, at once or later, so a 0 it sets
  // after that is its own, validated on the next blur.
  it.each([
    [
      "passes it back from a timer",
      "12",
      (set: () => void) => setTimeout(set, 0),
    ],
    ["keeps the 0 it held", "0", (set: () => void) => set()],
    [
      "passes it back with flushSync",
      "12",
      (set: () => void) => flushSync(set),
    ],
  ])(
    "takes only the first 0 after blur as the answer to its report, from a parent that %s",
    async (_, initial, later) => {
      const validated: string[] = [];
      const validate = (value: BigNumber | null): true => {
        validated.push(String(value));
        return true;
      };
      render(<LateEcho later={later} initial={initial} validate={validate} />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: "-" } });
      fireEvent.blur(input);
      await afterTimers();
      expect(validated).toEqual(["null", "0"]);

      fireEvent.click(screen.getByRole("button", { name: "Set 50" }));
      fireEvent.click(screen.getByRole("button", { name: "Set 0" }));

      expect(input).toHaveProperty("value", "0");
      expect(validated).toEqual(["null", "0"]);
    },
  );

  it("doesn't validate a later number other than 0 while blur's report waits for its answer", () => {
    render(<LateEcho later={() => {}} minValue="1" maxValue="10" />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.blur(input);

    fireEvent.click(screen.getByRole("button", { name: "Set 50" }));

    expect(input).toHaveProperty("value", "50");
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it.each([
    [
      "types",
      (input: HTMLElement) =>
        fireEvent.change(input, { target: { value: "7" } }),
    ],
    [
      "steps",
      (input: HTMLElement) => fireEvent.keyDown(input, { key: "ArrowUp" }),
    ],
  ])(
    "doesn't take a 0 set after the user %s again as the answer to blur's report",
    (_, edit) => {
      // Takes each number at once, but never the 0 that blur reports
      const IgnoresZero = () => {
        const [amount, setAmount] = React.useState("12");
        return (
          <>
            <Field
              minValue="1"
              value={amount}
              onChange={(v) => !v.isZero() && setAmount(v.toString())}
            />
            <button onClick={() => setAmount("0")}>Set 0</button>
          </>
        );
      };
      render(<IgnoresZero />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: "-" } });
      fireEvent.blur(input);
      fireEvent.focus(input);
      edit(input);

      fireEvent.click(screen.getByRole("button", { name: "Set 0" }));

      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("false");
    },
  );

  // A parent that answers the report at once with another value, as one that takes 0 as 1 or as
  // no amount does, has answered it: a 0 it sets later is its own, validated on the next blur.
  it.each([
    ["another number", "12", "1", "-"],
    ["the empty value", "12", "", "-"],
    ['the empty value, over the NaN of "."', "12", "", "."],
    ["the empty value, having given no value before", undefined, "", "-"],
    ["no value", "12", undefined, "-"],
  ])(
    "doesn't take a later 0 as the answer to blur's report from a parent that answered it at once with %s",
    (_, initial, zeroAs, typed) => {
      const Answering = () => {
        const [amount, setAmount] = React.useState(initial);
        return (
          <>
            <Field
              minValue="1"
              value={amount}
              onChange={(v) => setAmount(v.isZero() ? zeroAs : v.toString())}
            />
            <button onClick={() => setAmount("0")}>Set 0</button>
          </>
        );
      };
      render(<Answering />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: typed } });
      fireEvent.blur(input);

      fireEvent.click(screen.getByRole("button", { name: "Set 0" }));

      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("false");
    },
  );

  // Only onChange gets blur's 0, so a parent without it can't pass the 0 back: a 0 it sets later is
  // its own, validated on the next blur.
  it.each([
    ["passes no onChange", () => ({})],
    [
      "takes only numbers from onValueChange",
      (set: (amount: string) => void) => ({
        onValueChange: (v: BigNumber | null) => v && set(v.toString()),
      }),
    ],
  ])(
    "doesn't take a later 0 as the answer to blur's report from a parent that %s",
    (_, wiring) => {
      const Unanswering = () => {
        const [amount, setAmount] = React.useState("12");
        return (
          <>
            <Field minValue="1" value={amount} {...wiring(setAmount)} />
            <button onClick={() => setAmount("0")}>Set 0</button>
          </>
        );
      };
      render(<Unanswering />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: "-" } });
      fireEvent.blur(input);

      fireEvent.click(screen.getByRole("button", { name: "Set 0" }));

      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("false");
    },
  );

  it("still takes a later 0 as the answer to blur's report after a paste the field rejects", () => {
    const IgnoresZero = () => {
      const [amount, setAmount] = React.useState("12");
      return (
        <>
          <Field
            minValue="1"
            value={amount}
            onChange={(v) => !v.isZero() && setAmount(v.toString())}
          />
          <button onClick={() => setAmount("0")}>Set 0</button>
        </>
      );
    };
    render(<IgnoresZero />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.blur(input);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "1e5" } });
    expect(input).toHaveProperty("value", "");

    fireEvent.click(screen.getByRole("button", { name: "Set 0" }));

    expect(input).toHaveProperty("value", "0");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  // A parent at 0 keeps 0 when it passes the report back, so its value doesn't change.
  it.each([
    [".", "12"],
    ["-", "12"],
    ["-.", "12"],
    ["-", "0"],
  ])(
    'validates the 0 that onChange echoes after blur empties "%s" over %s',
    (text, initial) => {
      const positive = (value: BigNumber | null) =>
        value === null || value.isGreaterThan(0) ? true : "Must be over 0";
      render(<StringEcho initial={initial} validate={positive} />);
      const input = screen.getByRole("spinbutton");

      fireEvent.change(input, { target: { value: text } });
      fireEvent.blur(input);

      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    },
  );

  it.each([
    ["string", ".", "12", StringEcho],
    ["string", "-", "12", StringEcho],
    ["string", "-", "0", StringEcho],
    ["fresh BigNumber", "-", "0", FreshBigNumber],
  ])(
    'shows the 0 echoed as the %s value after blur empties a required "%s" over %s, without an error',
    (_, text, initial, Harness) => {
      render(<Harness initial={initial} isRequired />);
      const input = screen.getByRole("spinbutton");
      const state = screen.getByRole("status");

      fireEvent.change(input, { target: { value: text } });
      fireEvent.blur(input);

      expect(state.textContent).toBe("0");
      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-valuenow")).toBe("0");
      expect(input.getAttribute("aria-invalid")).toBe("false");
    },
  );

  it("validates the empty value a parent at 0 answers blur's report with", () => {
    // A parent that stores 0 as empty, but starts at "0"
    const ZeroAsEmpty = () => {
      const [amount, setAmount] = React.useState("0");
      return (
        <Field
          isRequired
          value={amount}
          onChange={(v) => setAmount(v.isZero() ? "" : v.toString())}
        />
      );
    };
    render(<ZeroAsEmpty />);
    const input = screen.getByRole("spinbutton");

    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("stays empty when a parent at 0 answers blur's report by leaving the field uncontrolled", () => {
    const ZeroAsUndefined = () => {
      const [amount, setAmount] = React.useState("0");
      return (
        <Field
          value={amount || undefined}
          onChange={(v) => setAmount(v.isZero() ? "" : v.toString())}
        />
      );
    };
    render(<ZeroAsUndefined />);
    const input = screen.getByRole("spinbutton");

    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "");
  });

  it("stays empty after blur when the parent keeps a number other than 0", () => {
    const IgnoresZero = () => {
      const [amount, setAmount] = React.useState("12");
      return (
        <Field
          value={amount}
          onChange={(v) => !v.isZero() && setAmount(v.toString())}
        />
      );
    };
    render(<IgnoresZero />);
    const input = screen.getByRole("spinbutton");

    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "");
  });

  // new BigNumber("") is the NaN the parent already holds after ".", so the field can't tell
  // the reset from a re-render. A string parent can reset it, as the next test shows.
  it('keeps a "." over a reset of a fresh BigNumber value to empty, which blur then reports as 0', () => {
    render(<FreshBigNumber />);
    const input = screen.getByRole("spinbutton");
    const state = screen.getByRole("status");
    fireEvent.change(input, { target: { value: "." } });

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(state.textContent).toBe("");
    expect(input).toHaveProperty("value", ".");

    fireEvent.blur(input);
    expect(state.textContent).toBe("0");
  });

  it("empties the text on a parent reset after a NaN that left the parent unchanged", () => {
    render(<StringEcho />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "." } });
    // "-." is NaN too, so the parent keeps "NaN" and nothing echoes
    fireEvent.change(input, { target: { value: "-." } });
    expect(input).toHaveProperty("value", "-.");

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(input).toHaveProperty("value", "");
  });
});

describe("useBigNumberField value set after a formatted text", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Typing then blurring formats the text; the parent then sets the value, e.g. a form reset.
  const formatThenSet = (next: string, onValueChange = vi.fn()) => {
    const { rerender } = render(
      <Field value="" onValueChange={onValueChange} />,
    );
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "25" } });
    rerender(<Field value="25" onValueChange={onValueChange} />);
    fireEvent.blur(input);
    rerender(<Field value={next} onValueChange={onValueChange} />);
    return { input, rerender, onValueChange };
  };

  it("rejects a pasted group separator after the parent empties the field", () => {
    const { input, onValueChange } = formatThenSet("");
    onValueChange.mockClear();

    fireEvent.change(input, { target: { value: "1,5" } });

    expect(input).toHaveProperty("value", "");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("formats a value the parent sets after emptying the field", () => {
    const { input, rerender, onValueChange } = formatThenSet("");
    rerender(<Field value="1234" onValueChange={onValueChange} />);

    act(() => {
      vi.advanceTimersByTime(3500);
    });

    expect(input).toHaveProperty("value", "1,234");
  });
});

describe("useBigNumberField minValue and maxValue validation", () => {
  // The field and its error message
  const FieldWithError = (props: BigNumberFieldProps) => {
    const { inputProps, validationResult } = useBigNumberField(props);
    return (
      <>
        <input {...inputProps} />
        <p>{validationResult.validationError}</p>
      </>
    );
  };

  it.each([".", "-", "-.", ""])(
    'flags the 0 that onChange echoes after "%s" is left below minValue',
    (text) => {
      const Parent = () => {
        const [amount, setAmount] = React.useState("12");
        return (
          <FieldWithError
            isRequired
            minValue="1"
            value={amount}
            onChange={(v) => setAmount(v.toString())}
          />
        );
      };
      render(<Parent />);
      const input = screen.getByRole("spinbutton");

      fireEvent.change(input, { target: { value: text } });
      fireEvent.blur(input);

      expect(input).toHaveProperty("value", "0");
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(
        screen.getByText("Value must be greater than or equal to 1."),
      ).toBeTruthy();
    },
  );

  it.each([
    ["above maxValue", "1500", "Value must be less than or equal to 1,000."],
    ["below minValue", "-5", "Value must be greater than or equal to 0."],
    ["in range", "1000", ""],
  ])("validates a value set from outside %s on blur", (_, value, error) => {
    render(<FieldWithError value={value} minValue="0" maxValue="1000" />);
    const input = screen.getByRole("spinbutton");

    fireEvent.blur(input);

    expect(input.getAttribute("aria-invalid")).toBe(String(error !== ""));
    expect(screen.getByRole("paragraph").textContent).toBe(error);
  });

  it("shows validate's message over the range's", () => {
    render(
      <FieldWithError
        value="1500"
        maxValue="1000"
        validate={() => "Not enough PNK"}
      />,
    );
    const input = screen.getByRole("spinbutton");

    fireEvent.blur(input);

    expect(screen.getByRole("paragraph").textContent).toBe("Not enough PNK");
  });

  it.each([
    ["ArrowUp", "from empty", undefined, ["5", "10"], "5"],
    ["ArrowUp", "from below minValue", "2", ["5", "10"], "5"],
    ["ArrowDown", "from empty", undefined, ["-10", "-5"], "-5"],
    ["ArrowDown", "from above maxValue", "20", ["5", "10"], "10"],
  ])(
    "steps with %s %s into the range, with no error",
    (key, _, defaultValue, [minValue, maxValue], expected) => {
      render(
        <FieldWithError
          defaultValue={defaultValue}
          minValue={minValue}
          maxValue={maxValue}
        />,
      );
      const input = screen.getByRole("spinbutton");

      fireEvent.keyDown(input, { key });

      expect(input).toHaveProperty("value", expected);
      expect(input.getAttribute("aria-invalid")).toBe("false");
      expect(screen.getByRole("paragraph").textContent).toBe("");
    },
  );

  it.each([
    ["End", "1500", "1000"],
    ["Home", "-5", "0"],
  ])(
    "clears the range error when %s sets the field to the end of the range",
    (key, defaultValue, expected) => {
      render(
        <FieldWithError
          defaultValue={defaultValue}
          minValue="0"
          maxValue="1000"
        />,
      );
      const input = screen.getByRole("spinbutton");
      fireEvent.blur(input);
      expect(input.getAttribute("aria-invalid")).toBe("true");

      fireEvent.keyDown(input, { key });

      expect(input).toHaveProperty("value", expected);
      expect(input.getAttribute("aria-invalid")).toBe("false");
      expect(screen.getByRole("paragraph").textContent).toBe("");
    },
  );
});

describe("useBigNumberField validation of a value set from outside", () => {
  const atMost10 = (value: BigNumber | null) =>
    value?.isGreaterThan(10) ? "At most 10" : true;

  it("shows no error for a number the parent sets before any blur", () => {
    const { rerender } = render(<Field value="" validate={atMost10} />);
    const input = screen.getByRole("spinbutton");

    rerender(<Field value="50" validate={atMost10} />);

    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  // Blur reports null, which leaves the parent's empty value as it was, so nothing answers it.
  it.each(["-", "."])(
    'shows no error for a number the parent sets after blur empties "%s" through onValueChange',
    (text) => {
      const ValueState = () => {
        const [amount, setAmount] = React.useState("12");
        return (
          <>
            <Field
              value={amount}
              validate={atMost10}
              onValueChange={(v) => setAmount(v?.toString() ?? "")}
            />
            <button onClick={() => setAmount("50")}>Set 50</button>
          </>
        );
      };
      render(<ValueState />);
      const input = screen.getByRole("spinbutton");
      fireEvent.change(input, { target: { value: text } });
      fireEvent.blur(input);
      expect(input).toHaveProperty("value", "");

      fireEvent.click(screen.getByRole("button", { name: "Set 50" }));

      expect(input).toHaveProperty("value", "50");
      expect(input.getAttribute("aria-invalid")).toBe("false");
    },
  );
});

describe("useBigNumberField errors thrown by change handlers", () => {
  const appBug = () => {
    throw new Error("app bug");
  };

  /** Errors that reached the window, as uncaught errors in event handlers do. */
  const uncaughtDuring = (run: () => void) => {
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => {
      errors.push(e.error);
      e.preventDefault();
    };
    window.addEventListener("error", onError);
    try {
      run();
    } finally {
      window.removeEventListener("error", onError);
    }
    return errors;
  };

  // As ethers' parseUnits(value, 2) does for a third decimal
  const twoDecimals = (value: BigNumber) => {
    if ((value.decimalPlaces() ?? 0) > 2) throw new Error("too many decimals");
  };

  it("rejects a typed number that onChange throws for, and lets the error reach the app", () => {
    const onValueChange = vi.fn();
    render(<Field onChange={twoDecimals} onValueChange={onValueChange} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "12.50" } });
    onValueChange.mockClear();

    const uncaught = uncaughtDuring(() =>
      fireEvent.change(input, { target: { value: "12.505" } }),
    );

    expect(uncaught).toContainEqual(
      expect.objectContaining({ message: "too many decimals" }),
    );
    expect(input).toHaveProperty("value", "12.50");
    expect(input.getAttribute("aria-valuenow")).toBe("12.5");
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(input).toHaveProperty("value", "12.5");
  });

  it("keeps the parent's number when onChange throws for a pasted one, as the parent does", () => {
    const Parent = () => {
      const [amount, setAmount] = React.useState("5");
      return (
        <>
          <Field
            value={amount}
            onChange={(v) => {
              twoDecimals(v);
              setAmount(v.toString());
            }}
          />
          <output>{amount}</output>
        </>
      );
    };
    render(<Parent />);
    const input = screen.getByRole("spinbutton");

    uncaughtDuring(() =>
      fireEvent.change(input, { target: { value: "12.505" } }),
    );
    fireEvent.blur(input);

    expect(input).toHaveProperty("value", "5");
    expect(screen.getByRole("status").textContent).toBe("5");
  });

  it("keeps a formatted text formatted when onChange throws for the number typed into it", () => {
    render(<Field onChange={twoDecimals} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "1234.56" } });
    fireEvent.blur(input);
    expect(input).toHaveProperty("value", "1,234.56");

    uncaughtDuring(() =>
      fireEvent.change(input, { target: { value: "1,234.567" } }),
    );
    expect(input).toHaveProperty("value", "1,234.56");

    // Still read as formatted, so the next edit loses its group separator rather than being refused
    fireEvent.change(input, { target: { value: "1,234.5" } });
    expect(input).toHaveProperty("value", "1234.5");
  });

  // An onChange that runs viem's parseUnits throws for ".", and typing has always caught it.
  it.each([".", "-."])(
    'logs the error of an onChange that throws for the NaN of "%s", keeps the text and still calls onValueChange',
    (text) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const onValueChange = vi.fn();
      // As viem's parseUnits does for "NaN"
      const parseUnitsLike = (value: BigNumber) => {
        if (value.isNaN()) throw new Error("parseUnits-like");
      };
      render(<Field onChange={parseUnitsLike} onValueChange={onValueChange} />);
      const input = screen.getByRole("spinbutton");

      const uncaught = uncaughtDuring(() =>
        fireEvent.change(input, { target: { value: text } }),
      );

      expect(uncaught).toEqual([]);
      expect(consoleError).toHaveBeenCalledWith(
        "Error in BigNumberField onChange:",
        expect.objectContaining({ message: "parseUnits-like" }),
      );
      expect(input).toHaveProperty("value", text);
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith(null);
    },
  );

  it("logs the error of an onChange that throws for the 0 of an emptied input, and still calls onValueChange", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const onValueChange = vi.fn();
    render(
      <Field
        onChange={(value) => value.isZero() && appBug()}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "1" } });
    onValueChange.mockClear();

    const uncaught = uncaughtDuring(() =>
      fireEvent.change(input, { target: { value: "" } }),
    );

    expect(uncaught).toEqual([]);
    expect(consoleError).toHaveBeenCalledWith(
      "Error in BigNumberField onChange:",
      expect.objectContaining({ message: "app bug" }),
    );
    expect(input).toHaveProperty("value", "");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(null);
  });

  it.each([
    ["onValueChange while typing", { onValueChange: appBug }, "12"],
    ["onChange on a stepper key, as before", { onChange: appBug }, "ArrowUp"],
  ])("lets an error thrown by %s reach the app", (_, handlers, input) => {
    render(<Field {...handlers} />);
    const field = screen.getByRole("spinbutton");

    const uncaught = uncaughtDuring(() =>
      input === "ArrowUp"
        ? fireEvent.keyDown(field, { key: input })
        : fireEvent.change(field, { target: { value: input } }),
    );

    expect(uncaught).toContainEqual(
      expect.objectContaining({ message: "app bug" }),
    );
  });

  it.each([
    [
      "ArrowUp",
      (input: HTMLElement) => fireEvent.keyDown(input, { key: "ArrowUp" }),
    ],
    [
      "ArrowDown",
      (input: HTMLElement) => fireEvent.keyDown(input, { key: "ArrowDown" }),
    ],
    ["Home", (input: HTMLElement) => fireEvent.keyDown(input, { key: "Home" })],
    ["End", (input: HTMLElement) => fireEvent.keyDown(input, { key: "End" })],
    [
      "the wheel",
      (input: HTMLElement) => {
        input.focus();
        fireEvent.wheel(input, { deltaY: 1 });
      },
    ],
  ])(
    "rejects the number %s sets when onChange throws for it, as typing does",
    (_, step) => {
      const onValueChange = vi.fn();
      render(
        <Field
          defaultValue="5"
          minValue="0"
          maxValue="10"
          onChange={appBug}
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("spinbutton");

      const uncaught = uncaughtDuring(() => step(input));

      expect(uncaught).toContainEqual(
        expect.objectContaining({ message: "app bug" }),
      );
      expect(input).toHaveProperty("value", "5");
      expect(input.getAttribute("aria-valuenow")).toBe("5");
      expect(onValueChange).not.toHaveBeenCalled();
      fireEvent.blur(input);
      expect(input).toHaveProperty("value", "5");
    },
  );

  it("takes a stepped number whose onValueChange throws, and lets the error reach the app", () => {
    render(<Field defaultValue="5" onValueChange={appBug} />);
    const input = screen.getByRole("spinbutton");

    const uncaught = uncaughtDuring(() =>
      fireEvent.keyDown(input, { key: "ArrowUp" }),
    );

    expect(uncaught).toContainEqual(
      expect.objectContaining({ message: "app bug" }),
    );
    expect(input).toHaveProperty("value", "6");
  });

  it("logs an onChange error from the report of a blur that empties the text, which still validates", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onValueChange = vi.fn();
    render(
      <Field
        isRequired
        onChange={(value) => value.isZero() && appBug()}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "." } });
    onValueChange.mockClear();

    const uncaught = uncaughtDuring(() => fireEvent.blur(input));

    expect(uncaught).toEqual([]);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(onValueChange).toHaveBeenCalledWith(null);
  });
});

describe("useBigNumberField keyboard shortcuts", () => {
  it.each(["ctrlKey", "metaKey"])(
    "lets the select all, copy, paste and cut shortcuts through with %s",
    (modifier) => {
      render(<Field defaultValue="12" />);
      const input = screen.getByRole("spinbutton");

      // fireEvent returns false when the handler prevented the keystroke
      for (const key of ["a", "c", "v", "x"])
        expect(fireEvent.keyDown(input, { key, [modifier]: true })).toBe(true);
    },
  );
});

describe("useBigNumberField minus sign", () => {
  it.each(["-0", "-0.", "-0.00", "-.0"])(
    "refuses a pasted negative zero '%s' at a minimum of 0",
    (text) => {
      const onChange = vi.fn();
      render(<Field defaultValue="5" minValue="0" onChange={onChange} />);
      const input = screen.getByRole("spinbutton");
      input.focus();
      fireEvent.change(input, { target: { value: "5" } });
      onChange.mockClear();

      fireEvent.change(input, { target: { value: text } });

      expect(input).toHaveProperty("value", "5");
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it("treats a pasted negative zero above a minimum of 0 like any other negative", () => {
    const paste = (text: string) => {
      const onChange = vi.fn();
      const { unmount } = render(
        <Field defaultValue="5" minValue="1" onChange={onChange} />,
      );
      const input = screen.getByRole("spinbutton");
      input.focus();
      fireEvent.change(input, { target: { value: "5" } });
      onChange.mockClear();
      fireEvent.change(input, { target: { value: text } });
      const seen = {
        value: (input as HTMLInputElement).value,
        calls: onChange.mock.calls.map((c) => String(c[0])),
      };
      unmount();
      return seen;
    };

    expect(paste("-0")).toEqual(paste("-5"));
    expect(paste("-0").calls).not.toEqual([]);
  });

  it("accepts a negative zero with no minimum", () => {
    render(<Field />);
    const input = screen.getByRole("spinbutton");
    input.focus();

    fireEvent.change(input, { target: { value: "-." } });

    expect(input).toHaveProperty("value", "-.");
  });

  it.each([
    ["no minimum", undefined],
    ["a negative minimum", "-10"],
    ["a minimum of 0", "0"],
    // BigNumber reads "" as NaN, and the clamp ignores a NaN minimum, so a pasted "-5" passes too
    ["an unparsable minimum", ""],
  ])("accepts a lone '-' with %s", (_, minValue) => {
    render(<Field minValue={minValue} />);
    const input = screen.getByRole("spinbutton");
    input.focus();

    fireEvent.change(input, { target: { value: "-" } });

    expect(input).toHaveProperty("value", "-");
  });

  describe("over formatted text", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("keeps the field editable after a refused '-0'", () => {
      render(<Field minValue="0" />);
      const input = screen.getByRole("spinbutton");
      input.focus();
      type(input, "1000");
      passIdleFormatDelay();
      expect(input).toHaveProperty("value", "1,000");

      // Paste "-0" over it: refused at a minimum of 0.
      fireEvent.change(input, { target: { value: "-0" } });
      expect(input).toHaveProperty("value", "1,000");

      // Backspace, then a digit: both still edit the amount.
      fireEvent.change(input, { target: { value: "1,00" } });
      expect(input).toHaveProperty("value", "100");
      type(input, "2");
      expect(input).toHaveProperty("value", "1002");
    });
  });
});

describe("useBigNumberField leading decimal point", () => {
  it("holds 0.5 when '.5' is typed into a controlled field", () => {
    const held: string[] = [];
    render(<Controlled held={held} minValue="0" />);
    const input = screen.getByRole("spinbutton");
    input.focus();

    type(input, ".5");

    expect(input).toHaveProperty("value", ".5");
    expect(held[held.length - 1]).toBe("0.5");
  });

  // Replaces the selection with `text`, as a key, Delete or Backspace does, and leaves the caret after it. Text the
  // field then changes is set anew, which moves the caret to the end, as in a browser.
  const editAtCaret = (input: HTMLInputElement, text: string) => {
    const { selectionStart: start, selectionEnd: end, value } = input;
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    setValue?.call(
      input,
      value.slice(0, start ?? 0) + text + value.slice(end ?? 0),
    );
    const caret = (start ?? 0) + text.length;
    input.setSelectionRange(caret, caret);
    fireEvent.input(input);
  };

  it.each([false, true])(
    "keeps '.5' and its caret when '12' is deleted from '12.5', so a 3 typed next gives 3.5 (controlled: %s)",
    (controlled) => {
      const held: string[] = [];
      render(
        controlled ? (
          <Controlled held={held} />
        ) : (
          <Field onChange={(v) => held.push(v.toFixed())} />
        ),
      );
      const input = screen.getByRole("spinbutton") as HTMLInputElement;
      input.focus();
      type(input, "12.5");

      // Select "12", press Delete, then type 3.
      input.setSelectionRange(0, 2);
      editAtCaret(input, "");
      expect(input).toHaveProperty("value", ".5");
      expect(input.selectionStart).toBe(0);
      editAtCaret(input, "3");

      expect(input).toHaveProperty("value", "3.5");
      expect(held.slice(-2)).toEqual(["0.5", "3.5"]);
    },
  );
});

// the idle format, 3s after typing, turned "1." and "1.0" into "1", so a 5 typed next gave 15. It keeps
// the text as typed and only adds grouping.
describe("useBigNumberField idle format", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["1.", "5", "1.5", "1.5", "0"],
    [".", "5", ".5", "0.5", "0"],
    ["1.0", "5", "1.05", "1.05", "0"],
    ["2.50", "3", "2.503", "2.503", "0"],
    ["-0.0", "5", "-0.05", "-0.05", "-10"],
    ["-0", "5", "-05", "-5", "-10"],
  ])(
    "keeps '%s' as typed, so a %s typed after the pause gives %s",
    (text, next, after, expected, minValue) => {
      const held: string[] = [];
      render(<Controlled held={held} minValue={minValue} />);
      const input = screen.getByRole("spinbutton");
      input.focus();
      const shown: string[] = [];

      type(input, text);
      shown.push((input as HTMLInputElement).value);
      passIdleFormatDelay();
      shown.push((input as HTMLInputElement).value);
      type(input, next);
      shown.push((input as HTMLInputElement).value);

      expect({ shown, held: held[held.length - 1] }).toEqual({
        shown: [text, text, after],
        held: expected,
      });
    },
  );

  it.each([
    ["1000", "1,000"],
    ["1000.5", "1,000.5"],
    ["1000.50", "1,000.50"],
    // Leading zeros go: a digit typed next means the same either way
    ["0012.50", "12.50"],
  ])("only adds grouping to '%s': %s", (text, formatted) => {
    render(<Field />);
    const input = screen.getByRole("spinbutton");
    input.focus();

    type(input, text);
    passIdleFormatDelay();

    expect(input).toHaveProperty("value", formatted);
  });

  it("formats a value in exponential notation in full", () => {
    render(<Field value="1e3" />);
    const input = screen.getByRole("spinbutton");
    expect(input).toHaveProperty("value", "1e3");

    passIdleFormatDelay();

    expect(input).toHaveProperty("value", "1,000");
  });

  it("keeps typed zeros with custom separators, and reads them back", () => {
    const onChange = vi.fn();
    render(
      <Field
        formatOptions={{
          prefix: "€",
          decimalSeparator: ",",
          groupSeparator: " ",
        }}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole("spinbutton");
    input.focus();

    type(input, "1000.50");
    passIdleFormatDelay();
    expect(input).toHaveProperty("value", "€1 000,50");

    type(input, "3");
    expect(input).toHaveProperty("value", "1000.503");
    expect(onChange.mock.lastCall?.[0].toFixed()).toBe("1000.503");
  });
});
