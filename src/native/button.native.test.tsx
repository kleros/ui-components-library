import React, { useState } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cdp, userEvent } from "@vitest/browser/context";

import Button from "../lib/button";
import Telegram from "../assets/svgs/telegram.svg";

const VARIANTS = ["primary", "secondary", "tertiary"] as const;

afterEach(() => {
  document.documentElement.classList.remove("dark");
});

/** The colours painted over each other, the first one at the bottom, as one `[r, g, b]`. */
const paint = (...colors: string[]) => {
  const canvas = document.createElement("canvas").getContext("2d")!;
  for (const color of colors) {
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
  }
  return Array.from(canvas.getImageData(0, 0, 1, 1).data.slice(0, 3));
};
/** WCAG contrast ratio of a computed colour, which can be see-through, on an opaque one. */
const contrast = (color: string, background: string) => {
  const luminance = (rgb: number[]) => {
    const [R, G, B] = rgb.map((channel) => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const [light, dark] = [
    luminance(paint(background, color)),
    luminance(paint(background)),
  ].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** A tap with a real finger on the middle of `element`. */
const tap = async (element: Element) => {
  const box = element.getBoundingClientRect();
  // The test page is a frame of Vitest's page, which can be scaled; CDP counts from the outer page.
  const frame = window.frameElement!.getBoundingClientRect();
  const scale = frame.width / window.innerWidth;
  const x = frame.left + (box.left + box.width / 2) * scale;
  const y = frame.top + (box.top + box.height / 2) * scale;
  const session = cdp() as unknown as {
    send: (method: string, params: object) => Promise<unknown>;
  };
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  // react-aria waits 80ms for a click after a touch ends
  await new Promise((resolve) => setTimeout(resolve, 150));
};

// Playwright waits for a button that is aria-disabled to become enabled; force presses it as it is, as a person can.
const click = (element: Element) => userEvent.click(element, { force: true });
const pressKey = (key: string) => async (element: HTMLElement) => {
  element.focus();
  await userEvent.keyboard(key);
};
const PRESSES: [string, (element: HTMLElement) => Promise<void>][] = [
  ["a mouse click", click],
  ["a tap", tap],
  ["Enter", pressKey("{Enter}")],
  ["Space", pressKey(" ")],
];

describe("a disabled button is readable", () => {
  test.each(
    ["light", "dark"].flatMap((theme) =>
      VARIANTS.map((variant) => [theme, variant] as const),
    ),
  )("%s theme, %s", async (theme, variant) => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    render(
      <>
        <style>{"* { transition: none !important; }"}</style>
        <Button text="Enabled" {...{ variant }} />
        <Button text="Send" Icon={Telegram} isDisabled {...{ variant }} />
        <Button text="Wait" isDisabled isLoading {...{ variant }} />
      </>,
    );
    const [enabled, disabled, loading] = Array.from(
      document.querySelectorAll("button"),
    );
    const fill = (element: Element) =>
      getComputedStyle(element).backgroundColor;
    const ratios = () => ({
      label: contrast(
        getComputedStyle(disabled.querySelector(".button-text")!).color,
        fill(disabled),
      ),
      icon: contrast(
        getComputedStyle(disabled.querySelector(".button-svg")!).fill,
        fill(disabled),
      ),
      mark: contrast(
        getComputedStyle(loading.querySelector(".button-loading")!).fill,
        fill(loading),
      ),
    });
    const unreadable = () =>
      Object.entries(ratios())
        .filter(([, ratio]) => ratio < 4.5)
        .map(([part, ratio]) => `${part} ${ratio.toFixed(2)}:1`);

    await userEvent.unhover(document.body);
    expect(unreadable(), "at rest").toEqual([]);
    expect(fill(disabled)).not.toBe(fill(enabled));
    for (const button of [disabled, loading]) {
      const atRest = fill(button);
      await userEvent.hover(button, { force: true });
      expect(button.matches(":hover")).toBe(true);
      expect(unreadable(), "hovered").toEqual([]);
      expect(fill(button)).toBe(atRest);
    }
  });
});

describe("a loading button cannot be pressed", () => {
  test.each(PRESSES)("%s", async (_, press) => {
    const onPress = vi.fn();
    const onPressStart = vi.fn();
    const onParentClick = vi.fn();
    const ui = (isLoading: boolean) => (
      <div onClick={onParentClick}>
        <Button text="Pay" {...{ isLoading, onPress, onPressStart }} />
      </div>
    );
    const { container, rerender } = render(ui(false));
    const button = container.querySelector("button")!;
    await press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPressStart).toHaveBeenCalledTimes(1);

    rerender(ui(true));
    await press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPressStart).toHaveBeenCalledTimes(1);
    // nor does the press reach what the button sits in, such as a clickable card
    expect(onParentClick).not.toHaveBeenCalled();

    rerender(ui(false));
    await press(button);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test("react-aria's isPending blocks a press too, whichever of the two is set", async () => {
    const onPress = vi.fn();
    const { container, rerender } = render(
      <Button text="Pay" isPending onPress={onPress} />,
    );
    const button = container.querySelector("button")!;
    await click(button);
    // without isLoading the button keeps its look
    expect(button.querySelector(".button-loading")).toBeNull();
    rerender(
      <Button text="Pay" isLoading isPending={false} onPress={onPress} />,
    );
    await click(button);
    expect(onPress).not.toHaveBeenCalled();
    rerender(<Button text="Pay" isPending={false} onPress={onPress} />);
    await click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("a loading submit button does not submit its form again", () => {
  // A form with one text field submits on Enter even when it has no submit button.
  const FIELDS = [1, 2];
  const ACTIONS: [string, (button: HTMLElement) => Promise<void>][] = [
    ...PRESSES,
    [
      "Enter in a field",
      () => pressKey("{Enter}")(screen.getAllByRole("textbox")[0]),
    ],
  ];

  test.each(
    FIELDS.flatMap((fields) =>
      ACTIONS.map(([name, action]) => [name, fields, action] as const),
    ),
  )("%s, %i field(s)", async (_, fields, action) => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    // Loading starts in onPress or in onSubmit; the press that starts it submits.
    const PayForm = ({ startsIn }: { startsIn: "onPress" | "onSubmit" }) => {
      const [isLoading, setLoading] = useState(false);
      return (
        <form
          onSubmit={(e) => {
            onSubmit(e);
            if (startsIn === "onSubmit") setLoading(true);
          }}
        >
          {Array.from({ length: fields }, (_, i) => (
            <input key={i} aria-label={`Field ${i}`} />
          ))}
          <Button
            type="submit"
            text="Pay"
            isLoading={isLoading}
            onPress={() => startsIn === "onPress" && setLoading(true)}
          />
          <button>Save draft</button>
        </form>
      );
    };
    for (const startsIn of ["onPress", "onSubmit"] as const) {
      onSubmit.mockClear();
      const { container, unmount } = render(<PayForm startsIn={startsIn} />);
      const button = container.querySelector("button")!;
      await action(button);
      expect(onSubmit, `loading starts in ${startsIn}`).toHaveBeenCalledTimes(
        1,
      );
      expect(button.querySelector(".button-loading")).not.toBeNull();
      await action(button);
      expect(onSubmit, `loading starts in ${startsIn}`).toHaveBeenCalledTimes(
        1,
      );
      // the form's other buttons still work
      await userEvent.click(screen.getByRole("button", { name: "Save draft" }));
      expect(onSubmit).toHaveBeenCalledTimes(2);
      unmount();
    }
  });

  test("a disabled and loading one blocks Enter in the only field, as a disabled one does", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const ui = (isDisabled: boolean, isLoading: boolean) => (
      <form onSubmit={onSubmit}>
        <input aria-label="Amount" />
        <Button type="submit" text="Pay" {...{ isDisabled, isLoading }} />
      </form>
    );
    const { rerender } = render(ui(true, true));
    const enter = () => pressKey("{Enter}")(screen.getByRole("textbox"));
    await enter();
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(ui(false, false));
    await enter();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("a loading button keeps its name", () => {
  const Label = () => <span id="label">Confirm payment</span>;
  test.each<[string, string, React.ReactElement]>([
    ["its text", "Pay", <Button key="b" text="Pay" />],
    [
      "its text when children are rich",
      "Pay 5 ETH",
      <Button key="b" text="Pay 5 ETH">
        Pay <strong>5</strong>
      </Button>,
    ],
    [
      "aria-label",
      "Pay the juror",
      <Button key="b" text="Pay" aria-label="Pay the juror" />,
    ],
    [
      "aria-labelledby",
      "Confirm payment",
      <Button key="b" text="Pay" aria-labelledby="label" />,
    ],
  ])("%s", (_, name, button) => {
    const ui = (props: object) => (
      <>
        <Label />
        {React.cloneElement(button, props)}
      </>
    );
    const { rerender } = render(ui({}));
    const element = screen.getByRole("button", { name });
    expect(element.hasAttribute("aria-busy")).toBe(false);
    for (const props of [
      { isLoading: true },
      { isLoading: true, isDisabled: true },
      { isPending: true },
    ]) {
      rerender(ui(props));
      expect(screen.getByRole("button", { name })).toBe(element);
      expect(element.getAttribute("aria-busy")).toBe("true");
    }
    rerender(ui({}));
    expect(element.hasAttribute("aria-busy")).toBe(false);
  });
});

test("a button that starts loading keeps focus and its place in the tab order", async () => {
  let finish = () => {};
  const Pay = () => {
    const [isLoading, setLoading] = useState(false);
    finish = () => setLoading(false);
    return (
      <>
        <Button
          text="Pay"
          isLoading={isLoading}
          onPress={() => setLoading(true)}
        />
        <button>After</button>
      </>
    );
  };
  const { container } = render(<Pay />);
  const button = container.querySelector("button")!;
  await userEvent.keyboard("{Tab}{Enter}");
  expect(button.querySelector(".button-loading")).not.toBeNull();
  expect(document.activeElement).toBe(button);
  await userEvent.keyboard("{Tab}");
  expect(document.activeElement?.textContent).toBe("After");
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  expect(document.activeElement).toBe(button);
  act(() => finish());
  expect(button.querySelector(".button-loading")).toBeNull();
  expect(document.activeElement).toBe(button);
});
