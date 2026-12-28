import React, { useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";
import {
  JapaneseCalendar,
  parseDate,
  parseZonedDateTime,
  toCalendar,
  type DateValue,
} from "@internationalized/date";
import { I18nProvider } from "react-aria-components";

import DatePicker from "../lib/form/datepicker";

const DATE = parseZonedDateTime("2027-01-05T17:45:12[Asia/Tokyo]");
const at = (dateTime: string) => `${dateTime}:12+09:00[Asia/Tokyo]`;

type AppProps = Omit<
  React.ComponentProps<typeof DatePicker>,
  "onChange" | "children"
> & {
  initial?: DateValue | null;
  /** The prop in which the app passes the date back, and how many milliseconds later. */
  wiring?: "value" | "defaultValue";
  delay?: number;
  locale?: string;
  onChange?: (date: DateValue | null) => void;
  onSubmit?: () => void;
  children?: React.ReactNode;
};

const App = ({
  initial = DATE,
  wiring = "value",
  delay,
  locale = "en-US",
  onChange,
  onSubmit,
  children,
  ...props
}: AppProps) => {
  const [date, setDate] = useState<DateValue | null>(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      {children}
      <I18nProvider locale={locale}>
        <DatePicker
          defaultValue={null}
          {...{ [wiring]: date }}
          {...props}
          onChange={(next) => {
            onChange?.(next);
            if (delay) setTimeout(() => setDate(next), delay);
            else setDate(next);
          }}
        />
      </I18nProvider>
      <button type="button">Next</button>
      <button type="button" disabled={!date}>
        Fund
      </button>
      <button type="submit">Submit</button>
    </form>
  );
};

/** Returns the dates reported to the app, as text or null, and a function that changes its props. */
const renderApp = (props: AppProps = {}) => {
  const reported: (string | null)[] = [];
  const app = (changed?: AppProps) => (
    <App
      {...props}
      {...changed}
      onChange={(date) => {
        reported.push(date?.toString() ?? null);
        props.onChange?.(date);
      }}
    />
  );
  const { rerender } = render(app());
  return { reported, update: (changed: AppProps) => rerender(app(changed)) };
};

/** The field's text, without the direction marks around the time. */
const fieldText = () =>
  document
    .querySelector('[role="group"]')!
    .textContent!.replace(/[\u2066-\u2069]/g, "");

const focusSegment = (type: string) =>
  act(() =>
    document.querySelector<HTMLElement>(`[data-type="${type}"]`)!.focus(),
  );

const type = (keys: string) => userEvent.keyboard(keys);

const leave = () => act(() => screen.getByText("Next").focus());

const openPopover = async () => {
  await userEvent.click(screen.getByRole("button", { name: /Calendar/ }));
  return screen.findByRole("dialog");
};

const press = (dialog: HTMLElement, name: string | RegExp) =>
  userEvent.click(within(dialog).getByRole("button", { name }));

test.each([
  ["month", "value", "mm/5/2027, 17:45 GMT+9", "1"],
  ["day", "defaultValue", "1/dd/2027, 17:45 GMT+9", "5"],
  ["year", "value", "1/5/yyyy, 17:45 GMT+9", "2027"],
  ["hour", "defaultValue", "1/5/2027, ––:45 GMT+9", "17"],
  ["minute", "value", "1/5/2027, 17:–– GMT+9", "45"],
] as const)(
  "clearing the %s reports null and keeps the rest, and the same date typed again is reported",
  async (segment, wiring, text, digits) => {
    const { reported } = renderApp({ wiring, time: true });
    focusSegment(segment);
    await type("{Backspace}".repeat(digits.length));
    expect(fieldText()).toContain(text);
    expect(reported[reported.length - 1]).toBeNull();

    await type(digits);
    expect(fieldText()).toBe("1/5/2027, 17:45 GMT+9");
    expect(reported[reported.length - 1]).toBe(at("2027-01-05T17:45"));
  },
);

test.each(["value", "defaultValue"] as const)(
  "an impossible date reports null until leaving the field corrects it (%s)",
  async (wiring) => {
    const { reported } = renderApp({
      wiring,
      initial: parseDate("2027-01-31"),
    });
    focusSegment("month");
    await type("2");
    expect(fieldText()).toBe("2/31/2027");
    expect(reported).toEqual([null]);
    // Disabled while the app has no date.
    await userEvent.click(screen.getByText("Fund"), { force: true });
    expect(fieldText()).toBe("2/28/2027");
    expect(reported).toEqual([null, "2027-02-28"]);
  },
);

test("typing the digit already shown reports nothing", async () => {
  const { reported } = renderApp();
  focusSegment("day");
  await type("5");
  expect(reported).toEqual([]);
});

test("an arrow key in a cleared segment completes the date", async () => {
  const { reported } = renderApp({ placeholderValue: DATE.set({ day: 10 }) });
  focusSegment("day");
  await type("{Backspace}{ArrowUp}");
  expect(reported).toEqual([null, at("2027-01-10T17:45")]);
});

test("an arrow key that moves the date across a clock change keeps the time", async () => {
  const { reported } = renderApp({
    time: true,
    initial: parseZonedDateTime("2027-11-06T14:30[America/New_York]"),
  });
  focusSegment("day");
  await type("{ArrowUp}");
  leave();
  expect(reported).toEqual(["2027-11-07T14:30:00-05:00[America/New_York]"]);
});

test("a date typed in another calendar is reported in the value's calendar", async () => {
  const { reported, update } = renderApp({ locale: "fa-IR" });
  focusSegment("day");
  await type("{Backspace}{Backspace}");
  expect(fieldText()).toBe("۱۴۰۵/۱۰/روز");
  await type("7");
  expect(reported[reported.length - 1]).toBe(at("2026-12-28T17:45"));
  focusSegment("day");
  await type("{Backspace}");
  update({ locale: "en-US" });
  expect(fieldText()).toBe("mm/dd/yyyy");
});

test.each([
  [parseDate("2027-01-05"), "mm/dd/yyyy, ––:––"],
  [DATE, "1/dd/2027, 17:45 GMT+9"],
])(
  "showing the time keeps an incomplete date only if its last date has one (%s)",
  async (initial, text) => {
    const { update } = renderApp({ initial, defaultValue: DATE });
    focusSegment("day");
    await type("{Backspace}");
    update({ time: true });
    expect(fieldText()).toContain(text);
  },
);

test("leaving an impossible date doesn't correct it while the time just shown is empty", async () => {
  const { reported, update } = renderApp({ initial: null });
  focusSegment("month");
  await type("2312027");
  update({ time: true });
  leave();
  expect(fieldText()).toContain("2/31/2027, ––:––");
  expect(reported).toEqual([]);
});

test("a date the app sets replaces an impossible one, and null doesn't", async () => {
  const { reported, update } = renderApp({ initial: parseDate("2027-01-31") });
  focusSegment("month");
  await type("2");
  update({ value: null });
  expect(fieldText()).toBe("2/31/2027");
  update({ value: parseDate("2027-03-09") });
  leave();
  expect(fieldText()).toBe("3/9/2027");
  expect(reported).toEqual([null]);
});

test("a date the app refuses stays incomplete in the field", async () => {
  const { reported, update } = renderApp();
  focusSegment("day");
  await type("{Backspace}");
  update({ value: null });
  await type("7");
  expect(fieldText()).toBe("1/dd/2027");
  expect(reported).toEqual([null, at("2027-01-07T17:45")]);
});

test("an app that ignores null gets the date again when it is restored or typed", async () => {
  const { reported, update } = renderApp({ value: DATE, defaultValue: DATE });
  focusSegment("day");
  await type("{Backspace}");
  const dialog = await openPopover();
  await press(dialog, "Clear");
  await press(dialog, "Select");
  expect(fieldText()).toBe("1/5/2027");
  focusSegment("day");
  await type("{Backspace}");
  // A new object for the same date.
  update({ value: DATE.copy() });
  expect(fieldText()).toBe("1/dd/2027");
  await type("5");
  expect(fieldText()).toBe("1/5/2027");
  const date = at("2027-01-05T17:45");
  expect(reported).toEqual([null, date, null, date]);
});

// In the next three tests react-aria corrects 2/29, which 2027 doesn't have, from an outdated render.
test("an app that moves the focus when it gets a date keeps the date typed last", async () => {
  const { reported } = renderApp({
    initial: parseDate("2027-02-28"),
    onChange: (date) => date && screen.getByText("Next").focus(),
  });
  focusSegment("day");
  await type("{ArrowUp}7");
  expect(fieldText()).toBe("2/7/2027");
  expect(reported).toEqual([null, "2027-02-07"]);
});

test("an app that is late with the completed date keeps it when the user leaves", async () => {
  const { reported } = renderApp({
    initial: parseDate("2027-02-28"),
    delay: 50,
  });
  focusSegment("day");
  await type("{ArrowUp}");
  await expect
    .poll(() => screen.getByText<HTMLButtonElement>("Fund").disabled)
    .toBe(true);
  await type("7");
  leave();
  await expect.poll(fieldText).toBe("2/7/2027");
  expect(reported).toEqual([null, "2027-02-07"]);
});

test("a picker disabled while it has the focus keeps the date shown", async () => {
  const { reported, update } = renderApp({ initial: parseDate("2027-02-28") });
  const disableAndLeave = () => {
    update({ isDisabled: true, children: <input autoFocus /> });
    update({ isDisabled: false });
  };
  focusSegment("day");
  await type("{ArrowUp}");
  disableAndLeave();
  expect(fieldText()).toBe("2/29/2027");
  focusSegment("day");
  await type("7");
  disableAndLeave();
  expect(fieldText()).toBe("2/7/2027");
  expect(reported).toEqual([null, "2027-02-07"]);
});

test("the popover shows the incomplete time, and closing it reports nothing", async () => {
  const { reported } = renderApp({
    time: true,
    defaultValue: parseZonedDateTime("2026-06-10T09:00[Europe/London]"),
  });
  focusSegment("minute");
  await type("{Backspace}{Backspace}");
  const dialog = await openPopover();
  expect(dialog.querySelector('[data-type="minute"]')!.textContent).toBe("––");
  await press(dialog, "Select");
  expect(fieldText()).toBe("1/5/2027, 17:–– GMT+9");
  expect(reported).toEqual([at("2027-01-05T17:04"), null]);
});

test.each([true, false])(
  "picking the highlighted day of an incomplete date reports it (time: %s)",
  async (time) => {
    const { reported } = renderApp({ time });
    focusSegment("day");
    await type("{Backspace}");
    focusSegment("month");
    await type("{Backspace}");
    await press(await openPopover(), /January 5, 2027 selected/);
    expect(reported).toEqual([null, at("2027-01-05T17:45")]);
  },
);

test("a date the user erased leaves only its time and time zone", async () => {
  const { reported } = renderApp();
  for (const segment of ["month", "day", "year"]) {
    focusSegment(segment);
    await type("{Backspace>4/}");
  }
  focusSegment("month");
  await type("3");
  const dialog = await openPopover();
  expect(dialog.querySelector('[aria-selected="true"]')).toBeNull();
  await press(dialog, "Select");
  expect(fieldText()).toBe("3/dd/yyyy");
  focusSegment("day");
  await type("9");
  focusSegment("year");
  await type("2028");
  expect(reported[reported.length - 1]).toBe(at("2028-03-09T17:45"));
});

test("Clear empties an incomplete field, and a day picked next is reported with the placeholder's time", async () => {
  const { reported } = renderApp({
    time: true,
    placeholderValue: toCalendar(DATE, new JapaneseCalendar()),
  });
  focusSegment("day");
  await type("{Backspace}");
  const dialog = await openPopover();
  await press(dialog, "Clear");
  expect(fieldText()).toBe("mm/dd/yyyy, ––:–– GMT+9");
  await press(dialog, /January 20, 2027/);
  expect(fieldText()).toBe("1/20/2027, 17:45 GMT+9");
  expect(reported).toEqual([null, at("2027-01-20T17:45")]);
});

test.each([
  [DATE, "09:30"],
  [null, "10:30"],
])(
  "a day picked after a time is set in the popover keeps that time (initial date: %s)",
  async (initial, time) => {
    const { reported } = renderApp({
      time: true,
      placeholderValue: DATE,
      initial,
    });
    focusSegment("day");
    await type("{Backspace}");
    const dialog = await openPopover();
    act(() => dialog.querySelector<HTMLElement>('[data-type="hour"]')!.focus());
    await type("0930");
    await press(dialog, "hour-increment");
    await press(dialog, /January 20, 2027/);
    expect(fieldText()).toBe(`1/20/2027, ${time} GMT+9`);
    expect(reported[reported.length - 1]).toBe(at(`2027-01-20T${time}`));
  },
);

test.each([
  ["day", "{Backspace}", "1/dd/2027, 17:45 GMT+9"],
  ["minute", "{Backspace>2/}", "1/5/2027, 17:–– GMT+9"],
])(
  "the time arrows do nothing while the %s is missing",
  async (segment, keys, text) => {
    const { reported } = renderApp({ time: true });
    focusSegment(segment);
    await type(keys);
    const dialog = await openPopover();
    await press(dialog, "hour-increment");
    expect(fieldText()).toBe(text);
    expect(reported[reported.length - 1]).toBeNull();
    await press(dialog, /January 20, 2027/);
    await press(dialog, "hour-increment");
    expect(fieldText()).toContain("1/20/2027, 18:");
  },
);

test("a time set with the arrows in an empty picker stays when a month is typed", async () => {
  const { reported } = renderApp({
    time: true,
    initial: null,
    placeholderValue: DATE,
  });
  await press(await openPopover(), "hour-increment");
  await press(screen.getByRole("dialog"), "Select");
  focusSegment("month");
  await type("3");
  await press(await openPopover(), /January 20, 2027/);
  expect(reported).toEqual(["2027-01-20T01:00:00"]);
});

test("a required picker blocks its form while the date is incomplete", async () => {
  const onSubmit = vi.fn();
  renderApp({ isRequired: true, onSubmit });
  focusSegment("day");
  await type("{Backspace}");
  await userEvent.click(screen.getByText("Submit"));
  expect(onSubmit).not.toHaveBeenCalled();
  focusSegment("day");
  await type("5");
  await userEvent.click(screen.getByText("Submit"));
  expect(onSubmit).toHaveBeenCalled();
});
