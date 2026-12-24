import React, { useMemo, useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";
import {
  parseDate,
  parseDateTime,
  parseZonedDateTime,
  type DateValue,
} from "@internationalized/date";
import { I18nProvider } from "react-aria-components";

import DatePicker from "../lib/form/datepicker";

const DATE = parseZonedDateTime("2027-01-25T17:45:12[Asia/Tokyo]");
const FIELD = "1/25/2027, 17:45";

type Props = React.ComponentProps<typeof DatePicker>;

/** Passes `onChange`'s value back as `value`, or as `defaultValue`, as the apps do. */
const Picker = ({
  wiring,
  initial = DATE,
  onChange,
  ...props
}: Omit<Props, "onChange"> & {
  wiring: "value" | "defaultValue";
  initial?: DateValue | null;
  onChange: (date: DateValue | null) => void;
}) => {
  const [date, setDate] = useState<DateValue | null>(initial);
  return (
    <DatePicker
      defaultValue={null}
      {...props}
      {...{ [wiring]: date }}
      onChange={(next) => {
        onChange(next);
        setDate(next);
      }}
    />
  );
};

/** Renders a picker and returns the dates it reports, as text or null. */
const renderPicker = (props: Partial<React.ComponentProps<typeof Picker>>) => {
  const reported: (string | null)[] = [];
  render(
    <Picker
      wiring="value"
      {...props}
      onChange={(date) => reported.push(date?.toString() ?? null)}
    />,
  );
  return reported;
};

const at = (dateTime: string) => `${dateTime}:12+09:00[Asia/Tokyo]`;

/** The field's text, without the time zone and the direction marks around the time. */
const fieldText = () =>
  document
    .querySelector('[role="group"]')!
    .textContent!.replace(/[\u2066-\u2069]| GMT.*/g, "");

const focusSegment = (type: string, container: Element = document.body) =>
  act(() =>
    container.querySelector<HTMLElement>(`[data-type="${type}"]`)!.focus(),
  );

const type = (keys: string) => userEvent.keyboard(keys);

const openPopover = async () => {
  await userEvent.click(screen.getByRole("button", { name: /Calendar/ }));
  return screen.findByRole("dialog");
};

const press = (dialog: HTMLElement, name: string | RegExp) =>
  userEvent.click(within(dialog).getByRole("button", { name }));

const timeText = (dialog: HTMLElement) =>
  Array.from(
    dialog.querySelectorAll('[data-type="hour"], [data-type="minute"]'),
    (segment) => segment.textContent,
  ).join(":");

const wirings = ["value", "defaultValue"] as const;

test.each(
  wirings.flatMap((wiring) =>
    (
      [
        ["month", 1, "mm/25/2027, 17:45", "1"],
        ["day", 2, "1/dd/2027, 17:45", "25"],
        ["year", 4, "1/25/yyyy, 17:45", "2027"],
        ["hour", 2, "1/25/2027, ––:45", "17"],
        ["minute", 2, "1/25/2027, 17:––", "45"],
      ] as const
    ).map((row) => [wiring, ...row] as const),
  ),
)(
  "%s: clearing the %s reports null and keeps the rest, and the same date typed again is reported",
  async (wiring, segment, backspaces, text, digits) => {
    const reported = renderPicker({ wiring, time: true });
    focusSegment(segment);
    await type("{Backspace}".repeat(backspaces));
    expect(fieldText()).toBe(text);
    expect(reported.filter((date) => date === null)).toHaveLength(1);
    expect(reported[reported.length - 1]).toBeNull();

    await type(digits);
    expect(fieldText()).toBe(FIELD);
    expect(reported[reported.length - 1]).toBe(at("2027-01-25T17:45"));
  },
);

test.each(wirings)(
  "%s: a two-digit day is reported as it is deleted, then null",
  async (wiring) => {
    const reported = renderPicker({ wiring, initial: parseDate("2027-01-25") });
    focusSegment("day");
    await type("{Backspace}");
    expect(reported).toEqual(["2027-01-02"]);
    await type("{Backspace}");
    expect(reported).toEqual(["2027-01-02", null]);
  },
);

test.each(wirings)(
  "%s: an impossible date reports null until leaving the field corrects it",
  async (wiring) => {
    const reported = renderPicker({ wiring, initial: parseDate("2027-01-31") });
    focusSegment("month");
    await type("2");
    expect(fieldText()).toBe("2/31/2027");
    expect(reported).toEqual([null]);

    act(() => (document.activeElement as HTMLElement).blur());
    expect(fieldText()).toBe("2/28/2027");
    expect(reported).toEqual([null, "2027-02-28"]);
  },
);

test.each(wirings)(
  "%s: typing the digit already shown reports nothing",
  async (wiring) => {
    const reported = renderPicker({ wiring, initial: parseDate("2027-01-05") });
    focusSegment("day");
    await type("5");
    focusSegment("month");
    await type("1");
    expect(fieldText()).toBe("1/5/2027");
    expect(reported).toEqual([]);
  },
);

test("an arrow key in a cleared segment completes the date", async () => {
  const reported = renderPicker({
    initial: parseDate("2027-01-05"),
    placeholderValue: parseDate("2026-06-10"),
  });
  focusSegment("day");
  await type("{Backspace}{ArrowUp}");
  expect(fieldText()).toBe("1/10/2027");
  expect(reported).toEqual([null, "2027-01-10"]);
});

test("a completed date keeps the time zone, seconds and time the field doesn't show", async () => {
  // Without `time`, and with a default in another zone.
  const reported = renderPicker({
    defaultValue: parseZonedDateTime("2026-06-10T09:00[Europe/London]"),
  });
  focusSegment("day");
  await type("{Backspace}{Backspace}7");
  expect(reported[reported.length - 1]).toBe(at("2027-01-07T17:45"));

  focusSegment("month");
  await type("{Backspace}");
  focusSegment("day");
  await type("{Backspace}");
  focusSegment("year");
  await type("{Backspace}".repeat(4));
  expect(fieldText()).toBe("mm/dd/yyyy");
  focusSegment("month");
  await type("3");
  focusSegment("day");
  await type("9");
  focusSegment("year");
  await type("2028");
  expect(reported[reported.length - 1]).toBe(at("2028-03-09T17:45"));
});

test("a date the app sets replaces an incomplete one", async () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <DatePicker value={parseDate("2027-01-05")} onChange={onChange} />,
  );
  focusSegment("day");
  await type("{Backspace}");
  expect(onChange.mock.calls).toEqual([[null]]);
  rerender(<DatePicker value={null} onChange={onChange} />);
  expect(fieldText()).toBe("1/dd/2027");
  rerender(<DatePicker value={parseDate("2027-03-09")} onChange={onChange} />);
  expect(fieldText()).toBe("3/9/2027");
  rerender(<DatePicker value={null} onChange={onChange} />);
  expect(fieldText()).toBe("mm/dd/yyyy");
});

test("an app that keeps its date on null can still have a segment cleared and retyped", async () => {
  const onChange = vi.fn();
  // Each render passes a new object for the same date.
  const picker = () => (
    <DatePicker value={parseDate("2027-01-05")} onChange={onChange} />
  );
  const { rerender } = render(picker());
  focusSegment("day");
  await type("{Backspace}");
  rerender(picker());
  expect(fieldText()).toBe("1/dd/2027");
  await type("5");
  rerender(picker());
  expect(fieldText()).toBe("1/5/2027");
  expect(onChange.mock.calls).toEqual([[null], [parseDate("2027-01-05")]]);
});

test("an app that passes the date back late still gets what was typed", async () => {
  const reported: (string | null)[] = [];
  const App = () => {
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-01-05"));
    return (
      <>
        <DatePicker
          value={date}
          onChange={(next) => {
            reported.push(next?.toString() ?? null);
            setTimeout(() => setDate(next), 50);
          }}
        />
        <output>{date?.toString() ?? "none"}</output>
      </>
    );
  };
  render(<App />);
  const held = () => document.querySelector("output")!.textContent;
  focusSegment("day");
  await type("{Backspace}");
  await expect.poll(held).toBe("none");
  // Both digits arrive before the app holds the first one's date.
  await type("25");
  await expect.poll(held).toBe("2027-01-25");
  expect(fieldText()).toBe("1/25/2027");

  // The same date, typed again before the app holds the null.
  focusSegment("month");
  await type("01");
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(held()).toBe("2027-01-25");
  expect(fieldText()).toBe("1/25/2027");
  expect(reported).toEqual([
    null,
    "2027-01-02",
    "2027-01-25",
    null,
    "2027-01-25",
  ]);
});

test("a date the app refuses stays incomplete in the field", async () => {
  const App = () => {
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-01-05"));
    return (
      <DatePicker
        value={date}
        onChange={(next) => next?.day !== 7 && setDate(next)}
      />
    );
  };
  render(<App />);
  focusSegment("day");
  await type("{Backspace}7");
  expect(fieldText()).toBe("1/dd/2027");
  focusSegment("day");
  await type("9");
  expect(fieldText()).toBe("1/9/2027");
});

test("an app that moves the focus when it gets null keeps the other segments", async () => {
  const App = () => {
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-01-05"));
    return (
      <DatePicker
        value={date}
        onChange={(next) => {
          if (!next) (document.activeElement as HTMLElement).blur();
          setDate(next);
        }}
      />
    );
  };
  render(<App />);
  focusSegment("day");
  await type("{Backspace}");
  expect(fieldText()).toBe("1/dd/2027");
});

test("showing or hiding the time empties an incomplete field", async () => {
  const props = {
    onChange: () => {},
    defaultValue: DATE,
    placeholderValue: DATE,
  };
  const { rerender } = render(
    <DatePicker {...props} value={parseDate("2027-01-05")} />,
  );
  focusSegment("day");
  await type("{Backspace}");
  rerender(<DatePicker {...props} value={null} />);
  expect(fieldText()).toBe("1/dd/2027");
  // The last complete date has no time to show.
  rerender(<DatePicker {...props} value={null} time />);
  expect(fieldText()).toBe("mm/dd/yyyy, ––:––");

  rerender(<DatePicker {...props} value={DATE.set({ minute: 5 })} time />);
  focusSegment("minute");
  await type("{Backspace}");
  rerender(<DatePicker {...props} value={null} time />);
  expect(fieldText()).toBe("1/25/2027, 17:––");
  rerender(<DatePicker {...props} value={null} />);
  expect(fieldText()).toBe("mm/dd/yyyy");
});

test("an app that moves the focus whenever it gets a date keeps the date typed last", async () => {
  const reported: (string | null)[] = [];
  render(
    <>
      <Picker
        wiring="value"
        initial={parseDate("2027-02-28")}
        onChange={(date) => {
          reported.push(date?.toString() ?? null);
          if (date) screen.getByText("Next").focus();
        }}
      />
      <button>Next</button>
    </>,
  );
  focusSegment("day");
  // To 2/29, which 2027 doesn't have.
  await type("{ArrowUp}7");
  expect(fieldText()).toBe("2/7/2027");
  expect(reported).toEqual([null, "2027-02-07"]);
});

test("a picker disabled while it has the focus keeps the date set last, by the user or the app", async () => {
  const reported: (string | null)[] = [];
  const App = () => {
    const [isDisabled, setIsDisabled] = useState(false);
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-01-30"));
    return (
      <>
        <DatePicker
          value={date}
          isDisabled={isDisabled}
          onChange={(next) => {
            reported.push(next?.toString() ?? null);
            setDate(next);
          }}
        />
        <button onClick={() => setIsDisabled((disabled) => !disabled)}>
          Toggle
        </button>
        <button onClick={() => setDate(parseDate("2027-04-09"))}>Set</button>
      </>
    );
  };
  render(<App />);
  const toggle = screen.getByText("Toggle");
  /** Disables the picker, moves the focus out of it and enables it again. */
  const disableAndLeave = () => {
    act(() => toggle.click());
    act(() => toggle.focus());
    act(() => toggle.click());
  };

  focusSegment("day");
  await type("{ArrowUp}");
  disableAndLeave();
  expect(fieldText()).toBe("1/31/2027");

  focusSegment("month");
  await type("2");
  disableAndLeave();
  expect(fieldText()).toBe("2/31/2027");

  focusSegment("day");
  await type("{ArrowDown}");
  disableAndLeave();
  expect(fieldText()).toBe("2/30/2027");

  focusSegment("day");
  await type("{Backspace}{Backspace}");
  disableAndLeave();
  expect(fieldText()).toBe("2/dd/2027");

  focusSegment("day");
  await type("30");
  disableAndLeave();
  focusSegment("day");
  act(() => screen.getByText("Set").click());
  disableAndLeave();
  expect(fieldText()).toBe("4/9/2027");
  expect(reported).toEqual([
    "2027-01-31",
    null,
    "2027-02-03",
    null,
    "2027-02-03",
    null,
  ]);

  focusSegment("month");
  await type("2");
  focusSegment("day");
  await type("30");
  act(() => toggle.focus());
  expect(fieldText()).toBe("2/28/2027");
  expect(reported[reported.length - 1]).toBe("2027-02-28");
});

test("a key that makes the date impossible right before the field is left still gets it corrected", async () => {
  const reported: (string | null)[] = [];
  // Passes the same object while the text is the same.
  const App = () => {
    const [text, setText] = useState("2027-02-28");
    const date = useMemo(() => (text ? parseDate(text) : null), [text]);
    return (
      <>
        <DatePicker
          value={date}
          onChange={(next) => {
            reported.push(next?.toString() ?? null);
            setText(next?.toString() ?? "");
          }}
        />
        <button>Next</button>
      </>
    );
  };
  render(<App />);
  focusSegment("day");
  // In one go, so that React doesn't render in between.
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowUp",
        bubbles: true,
        cancelable: true,
      }),
    );
    screen.getByText("Next").focus();
  });
  expect(fieldText()).toBe("2/28/2027");
  expect(reported).toEqual([null, "2027-02-28"]);
});

test("a completed date is final even when the user leaves before the app has passed it back", async () => {
  const reported: (string | null)[] = [];
  const App = () => {
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-02-28"));
    return (
      <>
        <DatePicker
          value={date}
          onChange={(next) => {
            reported.push(next?.toString() ?? null);
            setTimeout(() => setDate(next), 50);
          }}
        />
        <output>{date?.toString() ?? "none"}</output>
        <button>Next</button>
      </>
    );
  };
  render(<App />);
  const held = () => document.querySelector("output")!.textContent;
  focusSegment("day");
  await type("{ArrowUp}");
  await expect.poll(held).toBe("none");
  await type("7");
  act(() => screen.getByText("Next").focus());
  await expect.poll(held).toBe("2027-02-07");
  expect(fieldText()).toBe("2/7/2027");
  expect(reported).toEqual([null, "2027-02-07"]);
});

test("an app that answers a date with null empties the field", async () => {
  const App = () => {
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-01-25"));
    return (
      <DatePicker
        value={date}
        onChange={(next) => setDate(next?.month === 3 ? null : next)}
      />
    );
  };
  render(<App />);
  focusSegment("month");
  await type("3");
  expect(fieldText()).toBe("mm/dd/yyyy");
});

test("an app that ignores null can empty the field after the user has completed the date again", async () => {
  // Passes the same object while the text is the same.
  const App = () => {
    const [text, setText] = useState("2027-01-05");
    const date = useMemo(() => (text ? parseDate(text) : null), [text]);
    return (
      <>
        <DatePicker
          value={date}
          onChange={(next) => {
            if (next) setText(next.toString());
          }}
        />
        <button onClick={() => setText("")}>Remove date</button>
      </>
    );
  };
  render(<App />);
  focusSegment("day");
  await type("{Backspace}5");
  expect(fieldText()).toBe("1/5/2027");
  await userEvent.click(screen.getByText("Remove date"));
  expect(fieldText()).toBe("mm/dd/yyyy");
});

test.each(wirings)(
  "%s: an app that moves the focus on null before it stores the null ends with the corrected date",
  async (wiring) => {
    const reported: (string | null)[] = [];
    render(
      <>
        <Picker
          wiring={wiring}
          initial={parseDate("2027-02-28")}
          onChange={(date) => {
            reported.push(date?.toString() ?? null);
            if (!date) screen.getByText("Next").focus();
          }}
        />
        <button>Next</button>
      </>,
    );
    focusSegment("day");
    await type("{ArrowUp}");
    expect(fieldText()).toBe("2/28/2027");
    expect(reported).toEqual([null, "2027-02-28"]);
  },
);

test.each([
  ["sets another date", { value: parseDate("2027-04-09") }, "4/9/2027"],
  ["makes the picker read-only", { isReadOnly: true }, "2/31/2027"],
  ["disables the picker", { isDisabled: true }, "2/31/2027"],
])(
  "an impossible date isn't corrected once the app %s, whether the user or the app moves the focus",
  async (_, props, text) => {
    for (const hasInput of [false, true]) {
      const reported: (string | null)[] = [];
      const App = () => {
        const [date, setDate] = useState<DateValue | null>(
          parseDate("2027-01-31"),
        );
        const [isChanged, setIsChanged] = useState(false);
        return (
          <>
            {/* Takes the focus while React applies the change. */}
            {isChanged && hasInput ? <input autoFocus /> : null}
            <DatePicker
              value={date}
              onChange={(next) => {
                reported.push(next?.toString() ?? null);
                setDate(next);
              }}
              {...(isChanged ? props : null)}
            />
            <button onClick={() => setIsChanged(true)}>Change</button>
          </>
        );
      };
      const { unmount } = render(<App />);
      focusSegment("month");
      await type("2");
      act(() => screen.getByText("Change").click());
      act(() => screen.getByText("Change").focus());
      expect(fieldText()).toBe(text);
      expect(reported).toEqual([null]);
      unmount();
    }
  },
);

test("a form reset in the same instant as the key that makes the date impossible", async () => {
  const reported: (string | null)[] = [];
  render(
    <form>
      <Picker
        wiring="value"
        name="deadline"
        initial={parseDate("2027-01-31")}
        onChange={(date) => reported.push(date?.toString() ?? null)}
      />
    </form>,
  );
  focusSegment("month");
  // In one go, so that React doesn't render in between.
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowUp",
        bubbles: true,
        cancelable: true,
      }),
    );
    document.querySelector("form")!.reset();
  });
  act(() => (document.activeElement as HTMLElement).blur());
  expect(fieldText()).toBe("1/31/2027");
  expect(reported).toEqual([null, "2027-01-31"]);
});

test("an arrow key that moves the date across a clock change keeps the time", async () => {
  const reported = renderPicker({
    time: true,
    hideTimeZone: true,
    initial: parseZonedDateTime("2027-11-06T14:30[America/New_York]"),
  });
  focusSegment("day");
  await type("{ArrowUp}");
  act(() => (document.activeElement as HTMLElement).blur());
  expect(fieldText()).toBe("11/7/2027, 14:30");
  expect(reported).toEqual(["2027-11-07T14:30:00-05:00[America/New_York]"]);
});

test("an app that keeps the date as text and builds a new object on every render", async () => {
  const reported: (string | null)[] = [];
  // As kleros/foresight does.
  const App = () => {
    const [text, setText] = useState("2027-01-25T17:45:00");
    return (
      <DatePicker
        time
        value={text ? parseDateTime(text) : null}
        defaultValue={parseDateTime("2026-06-10T12:00:00")}
        minValue={parseDateTime("2026-06-10T09:00:00")}
        validationBehavior="aria"
        shouldCloseOnSelect={() => !text}
        onChange={(date) => {
          reported.push(date?.toString() ?? null);
          setText(date?.toString() ?? "");
        }}
      />
    );
  };
  const { rerender } = render(<App />);
  focusSegment("day");
  await type("{Backspace}{Backspace}");
  rerender(<App />);
  expect(fieldText()).toBe("1/dd/2027, 17:45");
  expect(reported).toEqual(["2027-01-02T17:45:00", null]);

  await openPopover();
  await type("{Escape}");
  await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
  expect(reported).toHaveLength(2);

  focusSegment("day");
  await type("25");
  rerender(<App />);
  expect(fieldText()).toBe(FIELD);
  expect(reported[reported.length - 1]).toBe("2027-01-25T17:45:00");
});

test("the popover and the field show the same incomplete time", async () => {
  const reported = renderPicker({ time: true });
  const dialog = await openPopover();
  focusSegment("minute", dialog);
  await type("{Backspace}{Backspace}");
  expect(timeText(dialog)).toBe("17:––");
  expect(fieldText()).toBe("1/25/2027, 17:––");
  expect(reported).toEqual([at("2027-01-25T17:04"), null]);

  await press(dialog, "Select");
  expect(fieldText()).toBe("1/25/2027, 17:––");
  const reopened = await openPopover();
  expect(timeText(reopened)).toBe("17:––");
  focusSegment("minute", reopened);
  await type("30");
  expect(fieldText()).toBe("1/25/2027, 17:30");
  expect(reported[reported.length - 1]).toBe(at("2027-01-25T17:30"));
});

test.each([true, false])(
  "a day picked while the date is incomplete is reported, time %s",
  async (time) => {
    const reported = renderPicker({ time });
    focusSegment("day");
    await type("{Backspace}{Backspace}");
    const dialog = await openPopover();
    // The calendar opens on the month of the last complete date.
    await press(dialog, /January 20, 2027/);
    expect(reported[reported.length - 1]).toBe(at("2027-01-20T17:45"));
    expect(fieldText()).toBe(time ? "1/20/2027, 17:45" : "1/20/2027");
  },
);

test("a day picked while the time is incomplete stays when the time is typed", async () => {
  const reported = renderPicker({ time: true });
  const dialog = await openPopover();
  focusSegment("minute", dialog);
  await type("{Backspace}{Backspace}");
  await press(dialog, /January 20, 2027/);
  focusSegment("minute", dialog);
  await type("30");
  expect(fieldText()).toBe("1/20/2027, 17:30");
  expect(reported[reported.length - 1]).toBe(at("2027-01-20T17:30"));
});

test("the time buttons work from the last complete time", async () => {
  const reported = renderPicker({ time: true });
  const dialog = await openPopover();
  focusSegment("hour", dialog);
  await type("{Backspace}{Backspace}");
  expect(reported).toEqual([at("2027-01-25T01:45"), null]);
  await press(dialog, "hour-increment");
  expect(fieldText()).toBe("1/25/2027, 02:45");
  expect(reported[reported.length - 1]).toBe(at("2027-01-25T02:45"));
});

test.each(
  [true, false].flatMap((time) =>
    (["Escape", "Select", "a click outside"] as const).map(
      (how) => [how, time] as const,
    ),
  ),
)(
  "closing the popover with %s on an incomplete date reports nothing, time %s",
  async (how, time) => {
    const reported = renderPicker({ time });
    focusSegment("day");
    await type("{Backspace}{Backspace}");
    const dialog = await openPopover();
    if (how === "Escape") await type("{Escape}");
    else if (how === "Select") await press(dialog, "Select");
    else
      await userEvent.click(document.documentElement, {
        position: { x: 1, y: 1 },
      });
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(fieldText()).toBe(time ? "1/dd/2027, 17:45" : "1/dd/2027");
    expect(reported).toEqual([at("2027-01-02T17:45"), null]);
  },
);

test.each([true, false])(
  "picking the highlighted day of an incomplete date reports it, time %s",
  async (time) => {
    const reported = renderPicker({
      initial: parseZonedDateTime("2027-01-05T17:45:12[Asia/Tokyo]"),
      time,
    });
    focusSegment("day");
    await type("{Backspace}");
    expect(reported).toEqual([null]);
    const dialog = await openPopover();
    await press(dialog, /January 5, 2027 selected/);
    expect(reported).toEqual([null, at("2027-01-05T17:45")]);
    expect(fieldText()).toBe(time ? "1/5/2027, 17:45" : "1/5/2027");
  },
);

test("a day or a form reset is reported before the app has passed the null back", async () => {
  const date = parseZonedDateTime("2027-01-05T17:45:12[Asia/Tokyo]");
  const reported: (string | null)[] = [];
  render(
    <form>
      <DatePicker
        name="deadline"
        value={date}
        defaultValue={date}
        onChange={(next) => reported.push(next?.toString() ?? null)}
      />
      <button type="reset">Reset</button>
    </form>,
  );
  focusSegment("day");
  await type("{Backspace}");
  await press(await openPopover(), /January 5, 2027 selected/);
  expect(reported).toEqual([null, at("2027-01-05T17:45")]);
  await type("{Escape}");
  await expect.poll(() => screen.queryByRole("dialog")).toBeNull();

  focusSegment("day");
  await type("{Backspace}");
  await userEvent.click(screen.getByText("Reset"));
  expect(fieldText()).toBe("1/5/2027");
  expect(reported.slice(2)).toEqual([null, at("2027-01-05T17:45")]);
});

test("pressing a button that the impossible date disables corrects the date", async () => {
  const reported: (string | null)[] = [];
  const App = () => {
    const [date, setDate] = useState<DateValue | null>(parseDate("2027-01-31"));
    return (
      <>
        <DatePicker
          value={date}
          onChange={(next) => {
            reported.push(next?.toString() ?? null);
            setDate(next);
          }}
        />
        <button disabled={!date}>Fund</button>
      </>
    );
  };
  render(<App />);
  focusSegment("month");
  await type("2");
  const fund = screen.getByText<HTMLButtonElement>("Fund");
  expect(fund.disabled).toBe(true);
  await userEvent.click(fund, { force: true });
  expect(fieldText()).toBe("2/28/2027");
  expect(reported).toEqual([null, "2027-02-28"]);
  expect(fund.disabled).toBe(false);
});

test.each([
  ["th-TH", "25/1/2570", "วว/1/2570", "26", "2027-01-26"],
  ["fa-IR", "۱۴۰۵/۱۱/۵", "۱۴۰۵/۱۱/روز", "7", "2027-01-27"],
])(
  "%s: a cleared day is typed again in the locale's calendar and reported in the value's",
  async (locale, text, cleared, digits, last) => {
    const reported: (DateValue | null)[] = [];
    render(
      <I18nProvider locale={locale}>
        <Picker
          wiring="value"
          initial={parseDate("2027-01-25")}
          onChange={(date) => reported.push(date)}
        />
      </I18nProvider>,
    );
    expect(fieldText()).toBe(text);
    focusSegment("day");
    await type("{Backspace}{Backspace}");
    expect(fieldText()).toBe(cleared);
    expect(reported[reported.length - 1]).toBeNull();
    focusSegment("day");
    await type(digits);
    expect(reported[reported.length - 1]?.toString()).toBe(last);
    expect(reported[reported.length - 1]?.calendar.identifier).toBe("gregory");
  },
);

test.each([
  ["takes the null", {}],
  ["goes on passing its date", { value: DATE }],
])(
  "a date the user erased doesn't come back in an app that %s",
  async (_, app) => {
    const reported = renderPicker({
      time: true,
      wiring: "defaultValue",
      ...app,
    });
    for (const [segment, digits] of [
      ["month", 1],
      ["day", 2],
      ["year", 4],
      ["hour", 2],
      ["minute", 2],
    ] as const) {
      focusSegment(segment);
      await type("{Backspace}".repeat(digits));
    }
    const count = reported.length;
    const dialog = await openPopover();
    expect(dialog.querySelector('[aria-selected="true"]')).toBeNull();
    await type("{Escape}");
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();

    // Nor when another date is begun.
    focusSegment("month");
    await type("3");
    const reopened = await openPopover();
    expect(reopened.querySelector('[aria-selected="true"]')).toBeNull();
    await press(reopened, "hour-increment");
    expect(fieldText()).toBe("3/dd/yyyy, ––:––");
    expect(reported.slice(count - 1).filter(Boolean)).toEqual([]);
  },
);

test.each([
  ["empties the field without a default", null, "mm/dd/yyyy, ––:––", null],
  [
    "restores the default",
    parseZonedDateTime("2027-03-09T08:30:12[Asia/Tokyo]"),
    "3/9/2027, 08:30",
    at("2027-03-09T08:30"),
  ],
])("Clear on an incomplete date %s", async (_, defaultValue, text, last) => {
  const reported = renderPicker({ time: true, defaultValue });
  focusSegment("day");
  await type("{Backspace}{Backspace}");
  const dialog = await openPopover();
  await press(dialog, "Clear");
  expect(fieldText()).toBe(text);
  expect(timeText(dialog)).toBe(text.split(", ")[1]);
  expect(reported[reported.length - 1]).toBe(last);
});

test("a required picker blocks its form while the date is incomplete, and resets with it", async () => {
  const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    return new FormData(event.currentTarget).get("deadline");
  });
  render(
    <form onSubmit={onSubmit}>
      <DatePicker
        name="deadline"
        isRequired
        time
        defaultValue={DATE}
        minValue={parseZonedDateTime("2027-01-10T00:00[Asia/Tokyo]")}
      />
      <button type="submit">Next</button>
      <button type="reset">Reset</button>
    </form>,
  );
  focusSegment("minute");
  await type("{Backspace}{Backspace}");
  await userEvent.click(screen.getByText("Next"));
  expect(onSubmit).not.toHaveBeenCalled();

  await userEvent.click(screen.getByText("Reset"));
  expect(fieldText()).toBe(FIELD);
  await userEvent.click(screen.getByText("Next"));
  expect(onSubmit).toHaveReturnedWith(at("2027-01-25T17:45"));
});
