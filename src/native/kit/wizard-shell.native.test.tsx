import React, { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { userEvent } from "@vitest/browser/context";

import { WizardShell } from "../../../kit/src/form";
import TextField from "../../lib/form/text-field";

/** A validate that waits, as an RPC check does, until the test lets it go. */
const slowCheck = () => {
  const calls: { value: string; finish: (valid: boolean) => void }[] = [];
  const check = (value: string) =>
    new Promise<boolean>((finish) => calls.push({ value, finish }));
  return { calls, check };
};

const box = () => screen.getByRole<HTMLInputElement>("textbox");
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

test("an amount edited while validate is pending is checked before the wizard moves on", async () => {
  const { calls, check } = slowCheck();
  const Deal = () => {
    const [amount, setAmount] = useState("12");
    return (
      <WizardShell
        onSubmit={() => {}}
        steps={[
          {
            title: "Payment",
            content: (
              <TextField label="Amount" value={amount} onChange={setAmount} />
            ),
            validate: () => check(amount),
          },
          { title: "Review", content: <output>{`Pay ${amount}`}</output> },
        ]}
      />
    );
  };
  render(<Deal />);
  await press("Next");
  await userEvent.fill(box(), "-5");
  await act(async () => calls[0].finish(true));

  expect(calls.map((c) => c.value)).toEqual(["12", "-5"]);
  await act(async () => calls[1].finish(false));
  expect(box().value).toBe("-5");
  expect(screen.queryByText("Pay -5")).toBeNull();

  await press("Next");
  await act(async () => calls[2].finish(true));
  expect(await screen.findByText("Pay -5")).toBeTruthy();
  // nothing was edited during the last check, so it ran once
  expect(calls).toHaveLength(3);
});

test("a check that ends after the wizard is gone or moved back submits nothing", async () => {
  const { calls, check } = slowCheck();
  const onSubmit = vi.fn();
  const steps = [
    { title: "Terms", content: <p>Terms text</p> },
    { title: "Review", content: <p>Review text</p>, validate: () => check("") },
  ];
  const view = (step: number) => (
    <WizardShell steps={steps} step={step} onSubmit={onSubmit} />
  );
  const { rerender, unmount } = render(view(1));
  await press("Submit");
  rerender(view(0));
  await act(async () => calls[0].finish(true));
  expect(onSubmit).not.toHaveBeenCalled();

  rerender(view(1));
  await press("Submit");
  unmount();
  await act(async () => calls[1].finish(true));
  expect(onSubmit).not.toHaveBeenCalled();
});

test("two steps with the same field do not share what was typed", async () => {
  render(
    <WizardShell
      onSubmit={() => {}}
      steps={[
        { title: "Sender", content: <TextField label="Name" isRequired /> },
        { title: "Recipient", content: <TextField label="Name" isRequired /> },
      ]}
    />,
  );
  await userEvent.fill(box(), "Alice");
  await press("Next");
  await waitFor(() =>
    expect(screen.getByText("Step 2 of 2: Recipient")).toBeTruthy(),
  );
  expect(box().value).toBe("");
});

test.each([Number.NaN, 0.5])("step %s shows the first step", (step) => {
  render(
    <WizardShell
      step={step}
      onSubmit={() => {}}
      steps={[
        { title: "Terms", content: <p>Terms text</p> },
        { title: "Review", content: <p>Review text</p> },
      ]}
    />,
  );
  expect(screen.getByText("Terms text")).toBeTruthy();
});
