import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, waitFor, within } from "@storybook/test";

import { IPreviewArgs } from "../utils";

import {
  WizardShell,
  type WizardShellProps,
  type WizardStep,
} from "../../../kit/src/form";
import { Button, TextField } from "../../lib";
import { type A11yException, a11yExceptions, auditA11y } from "../a11y";
import {
  ERROR_TEXT_LIGHT,
  PRIMARY_BLUE_TEXT_LIGHT,
  SECONDARY_TEXT_LIGHT,
  WHITE_ON_BLUE_LIGHT,
} from "../a11y-defects";

// No constant in a11y-defects.ts fits: the core Button story's exception is
// for a loading button that is also disabled. The shell keeps Submit enabled
// and focused while onSubmit is pending.
const LOADING_SUBMIT_UNNAMED = {
  rule: "button-name",
  selector: 'button[type="submit"]',
  reason:
    "Library defect: the loading core Button hides its label, so the pending Submit has no accessible name.",
  source: "src/lib/button/ButtonText.tsx:21",
} satisfies A11yException;

type Draft = { title: string; amount: string; email: string };

type DealWizardProps = WizardShellProps & {
  /** Step 1 checks the title in `validate`; step 2's email is required. */
  strict?: boolean;
};

/**
 * The wizard as an app writes it: the draft lives in the parent and each
 * field gets its value back, so a step's fields keep their values when the
 * shell unmounts them on Next and Back. The `steps` arg is replaced.
 */
const DealWizard = ({ strict = false, ...props }: DealWizardProps) => {
  const [draft, setDraft] = useState<Draft>({
    title: "",
    amount: "",
    email: "",
  });
  const [titleError, setTitleError] = useState("");
  const set = (key: keyof Draft) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const steps: WizardStep[] = [
    {
      title: "Terms",
      content: (
        <TextField
          label="Title"
          className="w-full"
          value={draft.title}
          onChange={set("title")}
          variant={titleError ? "error" : undefined}
          message={titleError || undefined}
        />
      ),
      validate: strict
        ? () => {
            const valid = draft.title.trim() !== "";
            setTitleError(valid ? "" : "Enter a title.");
            return valid;
          }
        : undefined,
    },
    {
      title: "Payment",
      content: (
        <>
          <TextField
            label="Amount"
            className="w-full"
            value={draft.amount}
            onChange={set("amount")}
          />
          <TextField
            label="Payer email"
            type="email"
            className="w-full"
            isRequired={strict}
            value={draft.email}
            onChange={set("email")}
          />
        </>
      ),
    },
    {
      title: "Review",
      content: (
        <p className="text-klerosUIComponentsPrimaryText text-base">
          {`${draft.title || "Untitled"}: ${draft.amount || "0"} ETH`}
        </p>
      ),
    },
  ];
  return <WizardShell {...props} steps={steps} />;
};

// Typed as the prop, so the exported meta's type names no spy type.
const submitted: WizardShellProps["onSubmit"] = fn();

const meta = {
  component: WizardShell,
  title: "Kit/Form/WizardShell",
  tags: ["autodocs"],
  // Step titles not yet current, the Back and Cancel text, the Next and Submit
  // text on their blue fill.
  parameters: a11yExceptions(
    SECONDARY_TEXT_LIGHT,
    PRIMARY_BLUE_TEXT_LIGHT,
    WHITE_ON_BLUE_LIGHT,
  ),
  decorators: [
    (Story) => (
      <div className="w-[500px]">
        <Story />
      </div>
    ),
  ],
  args: {
    // Replaced by the render, which builds the steps from its own state.
    steps: [],
    onSubmit: submitted,
  },
  render: (args) => <DealWizard {...args} />,
} satisfies Meta<typeof WizardShell>;

export default meta;

type Story = StoryObj<typeof meta> & IPreviewArgs;

const stepsBar = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("list", {
    name: "Horizontal progress steps",
  });

/** The step the bar marks as current. */
const currentStep = (canvasElement: HTMLElement) =>
  within(stepsBar(canvasElement)).getByRole("listitem", { current: "step" });

/** Waits for the screen-reader line of a step, then for it to take focus. */
const expectStepFocused = async (canvasElement: HTMLElement, line: string) => {
  const status = await within(canvasElement).findByText(line);
  await waitFor(() => expect(status).toHaveFocus());
};

export const ThreeSteps: Story = {
  args: {
    themeUI: "light",
    backgroundUI: "light",
    submitText: "Create deal",
  },
  play: async ({ canvasElement, args, step }) => {
    const canvas = within(canvasElement);
    await expect(
      within(stepsBar(canvasElement)).getAllByRole("listitem"),
    ).toHaveLength(3);
    await expect(currentStep(canvasElement)).toHaveAccessibleName("Terms");
    // no Back and no Cancel on the first step
    await expect(canvas.getAllByRole("button")).toHaveLength(1);

    await step("Next moves on and focuses the new step's name", async () => {
      await userEvent.type(
        canvas.getByRole("textbox", { name: "Title" }),
        "Logo design",
      );
      await userEvent.click(canvas.getByRole("button", { name: "Next" }));
      await expectStepFocused(canvasElement, "Step 2 of 3: Payment");
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Payment");
      // Tab goes on to the step's first field
      await userEvent.tab();
      await expect(
        canvas.getByRole("textbox", { name: "Amount" }),
      ).toHaveFocus();
    });

    await step("Enter in a field acts as Next", async () => {
      await userEvent.type(
        canvas.getByRole("textbox", { name: "Amount" }),
        "1.5",
      );
      // Enter from a field the play has not typed in: user-event fires
      // `change` when a typed-in field loses focus, and when Enter unmounts
      // that field the event lands inside React's commit in the story test
      // runner ("Should not already be working").
      await userEvent.tab();
      await expect(
        canvas.getByRole("textbox", { name: "Payer email" }),
      ).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expectStepFocused(canvasElement, "Step 3 of 3: Review");
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Review");
      await expect(canvas.getByText("Logo design: 1.5 ETH")).toBeVisible();
    });

    await step("Back goes back, with the values kept", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Back" }));
      await expectStepFocused(canvasElement, "Step 2 of 3: Payment");
      await expect(canvas.getByRole("textbox", { name: "Amount" })).toHaveValue(
        "1.5",
      );
    });

    await step(
      "a double click on Next moves one step and does not submit",
      async () => {
        await userEvent.dblClick(canvas.getByRole("button", { name: "Next" }));
        await canvas.findByText("Step 3 of 3: Review");
        await expect(currentStep(canvasElement)).toHaveAccessibleName("Review");
        // the second click landed on the button that became Submit
        await expect(args.onSubmit).not.toHaveBeenCalled();
      },
    );

    await step("Submit calls onSubmit once and stays on the step", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: "Create deal" }),
      );
      await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Review");
      await expect(canvas.getByText("Logo design: 1.5 ETH")).toBeVisible();
    });
  },
};

export const ValidationHoldsNext: Story = {
  parameters: a11yExceptions(ERROR_TEXT_LIGHT),
  args: {
    ...ThreeSteps.args,
  },
  render: (args) => <DealWizard {...args} strict />,
  play: async (context) => {
    const { canvasElement, step } = context;
    const canvas = within(canvasElement);

    await step("validate returning false keeps the step", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Next" }));
      // the step's validate ran: its error is on the field
      await expect(await canvas.findByText("Enter a title.")).toBeVisible();
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Terms");
      await expect(canvas.getByText("Step 1 of 3: Terms")).toBeInTheDocument();
      await auditA11y(context, "title error");
    });

    await step(
      "library defect: the error shown this way is not tied to the field",
      async () => {
        // The shell's docs say to show a step's errors with the core field's
        // variant="error" and message. A message that appears after the
        // TextField mounted is not its description, and the field is not
        // marked invalid. When this is fixed, these two lines fail: assert
        // the description and aria-invalid instead.
        const title = canvas.getByRole("textbox", { name: "Title" });
        await expect(title).not.toHaveAccessibleDescription("Enter a title.");
        await expect(title).not.toHaveAttribute("aria-invalid");
      },
    );

    await step("once it passes, Next moves on", async () => {
      await userEvent.type(
        canvas.getByRole("textbox", { name: "Title" }),
        "Logo design",
      );
      await userEvent.click(canvas.getByRole("button", { name: "Next" }));
      await expectStepFocused(canvasElement, "Step 2 of 3: Payment");
    });

    await step("a required field holds Next too", async () => {
      const email = canvas.getByRole("textbox", { name: "Payer email" });
      await expect(email).toBeRequired();
      await userEvent.click(canvas.getByRole("button", { name: "Next" }));
      await waitFor(() =>
        expect(email).toHaveAttribute("aria-invalid", "true"),
      );
      await expect(email).toHaveFocus();
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Payment");
    });
  },
};

// Resolves the pending submit; set by each call of the story's onSubmit.
let finishSubmit: (() => void) | undefined;

/** The button shows the core Button's loading symbol while onSubmit's promise is pending. */
export const PendingSubmit: Story = {
  parameters: a11yExceptions(LOADING_SUBMIT_UNNAMED),
  args: {
    ...ThreeSteps.args,
    defaultStep: 2,
    onSubmit: fn(
      () =>
        new Promise<void>((resolve) => {
          finishSubmit = resolve;
        }),
    ),
  },
  play: async (context) => {
    const { canvasElement, args, step } = context;
    const canvas = within(canvasElement);
    await expect(currentStep(canvasElement)).toHaveAccessibleName("Review");
    // kept: while loading, the button's label is hidden
    const submit = canvas.getByRole("button", { name: "Create deal" });
    const back = canvas.getByRole("button", { name: "Back" });
    const label = within(submit).getByText("Create deal");
    await expect(submit.querySelector("svg")).toBeNull();

    await step("while pending, Back is off and Submit loads", async () => {
      await userEvent.click(submit);
      await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(back).toBeDisabled());
      await expect(submit.querySelector("svg")).not.toBeNull();
      await expect(getComputedStyle(label).visibility).toBe("hidden");
      await auditA11y(context, "pending");
    });

    await step("a second press while pending does not submit", async () => {
      await expect(submit).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await userEvent.click(submit);
      await expect(args.onSubmit).toHaveBeenCalledTimes(1);
      await expect(back).toBeDisabled();
    });

    await step("once it resolves, the buttons come back", async () => {
      finishSubmit?.();
      await waitFor(() => expect(back).toBeEnabled());
      await expect(submit.querySelector("svg")).toBeNull();
      await expect(getComputedStyle(label).visibility).toBe("visible");
      await expect(args.onSubmit).toHaveBeenCalledTimes(1);
      // the shell stays on the last step: the confirmation is the app's
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Review");
    });
  },
};

export const WithCancel: Story = {
  args: {
    ...ThreeSteps.args,
    onCancel: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    // Cancel takes Back's place on the first step
    await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
    await expect(currentStep(canvasElement)).toHaveAccessibleName("Terms");

    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expectStepFocused(canvasElement, "Step 2 of 3: Payment");
    await expect(canvas.queryByRole("button", { name: "Cancel" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Back" })).toBeVisible();
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
  },
};

/** The parent holds `step`; a change from outside the shell keeps focus where it is. */
const ControlledDealWizard = ({
  step: initialStep = 0,
  onStepChange,
  ...props
}: DealWizardProps) => {
  const [step, setStep] = useState(initialStep);
  return (
    <div className="flex flex-col gap-4">
      <Button
        variant="secondary"
        small
        text="Jump to review"
        onPress={() => setStep(2)}
      />
      <DealWizard
        {...props}
        step={step}
        onStepChange={(to) => {
          onStepChange?.(to);
          setStep(to);
        }}
      />
    </div>
  );
};

export const ControlledStep: Story = {
  args: {
    ...ThreeSteps.args,
    step: 1,
    onStepChange: fn(),
  },
  render: (args) => <ControlledDealWizard {...args} />,
  play: async ({ canvasElement, args, step }) => {
    const canvas = within(canvasElement);
    await expect(currentStep(canvasElement)).toHaveAccessibleName("Payment");

    await step("Next and Back go through onStepChange", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Next" }));
      await expect(args.onStepChange).toHaveBeenLastCalledWith(2);
      await expectStepFocused(canvasElement, "Step 3 of 3: Review");
      await userEvent.click(canvas.getByRole("button", { name: "Back" }));
      await expect(args.onStepChange).toHaveBeenLastCalledWith(1);
      await expectStepFocused(canvasElement, "Step 2 of 3: Payment");
      await expect(args.onStepChange).toHaveBeenCalledTimes(2);
    });

    await step("a step set from outside does not take focus", async () => {
      const jump = canvas.getByRole("button", { name: "Jump to review" });
      await userEvent.click(jump);
      await expect(
        await canvas.findByText("Step 3 of 3: Review"),
      ).toBeInTheDocument();
      await expect(currentStep(canvasElement)).toHaveAccessibleName("Review");
      await expect(jump).toHaveFocus();
      await expect(args.onStepChange).toHaveBeenCalledTimes(2);
    });
  },
};
