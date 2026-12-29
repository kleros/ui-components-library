import React, { useEffect, useId, useRef, useState } from "react";
import { Button, Steps } from "@kleros/ui-components-library";
import { FormStack } from "./layout.js";
import { cn } from "./cn.js";

// The host elements that are a control themselves. Any other host element (a wrapper div) is one only with a role:
// aria-labelledby is not allowed on a plain div, and its input inside would get no description or aria-invalid.
const CONTROL_TAGS = new Set(["input", "select", "textarea", "button"]);
function isControl(el: React.ReactElement<Record<string, unknown>>): boolean {
  if (el.type === React.Fragment) return false;
  if (typeof el.type === "string") return CONTROL_TAGS.has(el.type) || typeof el.props.role === "string";
  return true; // a component, which passes the props on to its focusable element
}

export interface FormFieldProps {
  /** Label text above the control. */
  label: string;
  /** The `id` of the control, so clicking the label focuses it. */
  htmlFor?: string;
  /** Muted hint under the control. */
  help?: string;
  /** Error text under the control; shown instead of `help`. */
  error?: string;
  /** The control. */
  children: React.ReactNode;
  className?: string;
}

/**
 * Label, help and error text around a custom control (a chain picker, a token selector, a file drop).
 * Core fields (`TextField`, `NumberField`, ...) already take `label`, `variant="error"` and `message`, so use `FormField` only for controls that do not.
 * Its label looks like the core fields' labels (secondary text colour, `text-sm`, regular weight, 4 px above the control), so both kinds sit in one form with one label style.
 * When its one child is the control (an `input`, `select`, `textarea` or `button`, an element with a `role`, or a
 * component), it names that child after the label (unless it has its own `aria-label` or `aria-labelledby`), describes
 * it with the error or help text and sets `aria-invalid` with an error. A component must pass these props on to its
 * focusable element. A Fragment, a wrapper with no `role` (a `div` around an input and a button) and several children
 * get none of them: make the control the child, or tie the label to a wrapped input with `htmlFor` and its `id`.
 * @intent form field, label, help text, error message, validation, custom input, field wrapper
 * @example <FormField label="Court" htmlFor="court" error={errors.court}><CourtPicker id="court" /></FormField>
 */
export function FormField({ label, htmlFor, help, error, children, className }: Readonly<FormFieldProps>) {
  const labelId = useId();
  const messageId = useId();
  // A single control child gets the label as its name (unless it names itself), the message as its description, merged
  // with its own, and aria-invalid with an error; anything else is left as it is. htmlFor alone ties the label only to
  // a labelable element such as an input, not to a div with a role.
  let control = children;
  if (React.isValidElement<Record<string, unknown>>(children) && isControl(children)) {
    const own = children.props;
    const describedBy = [own["aria-describedby"], error || help ? messageId : undefined].filter(Boolean).join(" ");
    control = React.cloneElement(children, {
      ...(own["aria-label"] || own["aria-labelledby"] ? {} : { "aria-labelledby": labelId }),
      ...(describedBy ? { "aria-describedby": describedBy } : {}),
      ...(error ? { "aria-invalid": true } : {}),
    });
  }
  // The classes of the core TextField/TextArea/NumberField/Searchbar label, less its mb-1: the gap-1 above gives the 4 px.
  // The help and error take the core fields' message size and its 5 px under the control (mt-1.25 there, gap-1 and
  // mt-px here), so the hints match in a form that mixes the two.
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label id={labelId} htmlFor={htmlFor} className="text-klerosUIComponentsSecondaryText text-sm">
        {label}
      </label>
      {control}
      {error ? (
        <p id={messageId} role="alert" className="text-klerosUIComponentsError mt-px text-sm [overflow-wrap:anywhere]">
          {error}
        </p>
      ) : (
        help && <p id={messageId} className="text-klerosUIComponentsSecondaryText mt-px text-sm [overflow-wrap:anywhere]">{help}</p>
      )}
    </div>
  );
}

export interface WizardStep {
  /** Name in the steps bar, e.g. "Payment". */
  title: string;
  /**
   * The step's fields. Keep their values in your own state and pass each back as the field's `value`: the shell only
   * moves between steps, and a step's fields unmount on Next and Back, so an uncontrolled field (a `BigNumberField`
   * without `value`) comes back empty while your state still holds the amount.
   */
  content: React.ReactNode;
  /**
   * Runs on Next, and on Submit for the last step. Return false to stay on the step, and show the errors yourself.
   * On a core `TextField`, `TextArea` or `NumberField`, pass `isInvalid` and `validationBehavior="aria"` with
   * `variant="error"` and `message`. `isInvalid` makes the message the field's description and sets `aria-invalid`:
   * without it, a message that appears after the field mounted is not read with the field. `"aria"` keeps `isInvalid`
   * from holding the form: under the default native validation it marks the input invalid to the browser, so Next does
   * nothing (and `validate` does not run again) until you clear it. A field in `"aria"` mode no longer holds Next with
   * `isRequired`, so check that in `validate` too.
   * Catch your own errors in it (a failed lookup, say), show them and return false: a throw also stays on the step,
   * with no message for the user.
   * @example
   * <TextField label="Title" value={draft.title} onChange={setTitle} isInvalid={!!errors.title}
   *   validationBehavior="aria" variant={errors.title ? "error" : undefined} message={errors.title} />
   */
  validate?: () => boolean | Promise<boolean>;
}

export interface WizardShellProps {
  /** The steps, in order. */
  steps: WizardStep[];
  /**
   * Called on Submit from the last step once its `validate` passes. The button shows a spinner while the promise is
   * pending. Catch your own errors in it and show them (the example puts an `AlertMessage` in the last step): a throw
   * stays on the step and is only logged, with no message for the user.
   */
  onSubmit: () => void | Promise<void>;
  /** Current step index, for a controlled wizard; pair it with `onStepChange`. */
  step?: number;
  /** First step shown when uncontrolled. @default 0 */
  defaultStep?: number;
  /** Called with the new index on Back, and on Next once the step's `validate` passes. */
  onStepChange?: (step: number) => void;
  /** When set, a Cancel button shows on the first step, where there is no Back. */
  onCancel?: () => void;
  /** @default "Back" */
  backText?: string;
  /** @default "Next" */
  nextText?: string;
  /** Text of the last step's button, e.g. "Create deal". @default "Submit" */
  submitText?: string;
  /** @default "Cancel" */
  cancelText?: string;
  className?: string;
}

/**
 * Multi-step form: the core `Steps` bar above the current step's fields in a `FormStack`, with Back, Next and Submit in its actions.
 * Next runs the step's `validate` and moves on only when it returns true; Submit runs the last step's `validate`, then `onSubmit`.
 * It renders a `form`, so Enter in a field acts as Next and the fields' own constraints (`isRequired`) also hold Next.
 * Put no form element (the core `Form` included) inside a step's content, and do not nest the shell in a form: browsers do not submit a form inside a form, so Enter in such a field does nothing.
 * The fields stay editable while an async `validate` is pending; after an edit it runs again before the shell moves on.
 * Back is hidden on the first step. A double click on Next or Submit counts once, so it never skips a step.
 * Uncontrolled by default; pass `step` and `onStepChange` to control it.
 * After a successful submit the shell stays on the last step: the confirmation is yours, rendered in its place.
 * @intent wizard, multi-step form, step form, steps form, stepper, form steps, next back, create flow, onboarding flow, checkout
 * @example
 * const [done, setDone] = useState(false);
 * const [error, setError] = useState("");
 * // onSubmit catches its own errors: the shell only logs a throw, and the user would see nothing.
 * async function submit() {
 *   setError("");
 *   try {
 *     await createDeal(draft);
 *     setDone(true);
 *   } catch (e) {
 *     // A wallet or RPC error's message can run to many lines; viem's and ethers' errors carry a short shortMessage.
 *     setError((e as { shortMessage?: string } | null)?.shortMessage ?? "The deal was not created. Try again.");
 *   }
 * }
 * if (done) return <AlertMessage variant="success" title="Deal created" msg="The payment is locked in escrow." />;
 * return (
 *   <Card fluid className="p-6">
 *     <WizardShell submitText="Create deal" onSubmit={submit} steps={[
 *       { title: "Terms", content: <TermsFields draft={draft} />, validate: () => checkTerms(draft) },
 *       { title: "Payment", content: <PaymentFields draft={draft} />, validate: () => checkPayment(draft) },
 *       { title: "Review", content: (
 *         <>
 *           <KeyValueList items={reviewRows(draft)} />
 *           {error && <AlertMessage variant="error" title="Deal not created" msg={error} />}
 *         </>
 *       ) },
 *     ]} />
 *   </Card>
 * );
 */
export function WizardShell({
  steps,
  onSubmit,
  step,
  defaultStep = 0,
  onStepChange,
  onCancel,
  backText = "Back",
  nextText = "Next",
  submitText = "Submit",
  cancelText = "Cancel",
  className,
}: Readonly<WizardShellProps>) {
  const [ownStep, setOwnStep] = useState(defaultStep);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const touched = useRef(false);
  const shown = useRef<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const lastIndex = steps.length - 1;
  // A step read from a URL or saved state can be NaN or a fraction: whole numbers only, NaN is the first step.
  const current = Math.min(Math.max(Math.trunc(step ?? ownStep) || 0, 0), Math.max(lastIndex, 0));
  // What is on screen now, for an advance() that waited on a validate. null once unmounted.
  const live = useRef<(Pick<WizardShellProps, "steps" | "onSubmit"> & { current: number }) | null>(null);
  useEffect(() => {
    live.current = { current, steps, onSubmit };
    return () => {
      live.current = null;
    };
  }, [current, steps, onSubmit]);

  // When the step changes, move focus to its name, so a screen reader announces the new step and Tab goes to its
  // first field. Not on the first render (React's StrictMode runs this twice with the same step), and only when focus
  // was in the shell or was lost with an unmounted button (a parent's "Edit" link on a review step): a step change from
  // outside never pulls focus away from a field elsewhere on the page.
  useEffect(() => {
    if (shown.current === current) return;
    const first = shown.current === null;
    shown.current = current;
    if (first) return;
    const active = document.activeElement;
    if (!active || active === document.body || formRef.current?.contains(active)) statusRef.current?.focus();
  }, [current]);

  if (steps.length === 0) return null;

  const go = (to: number) => {
    if (step === undefined) setOwnStep(to);
    onStepChange?.(to);
  };

  const advance = async () => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    const at = current;
    try {
      let now: Pick<WizardShellProps, "steps" | "onSubmit"> = { steps, onSubmit };
      do {
        touched.current = false;
        const valid = (await now.steps[at].validate?.()) ?? true;
        if (!valid) return;
        // Unmounted, or moved to another step by its parent, while validate was pending: nothing to advance.
        if (live.current?.current !== at) return;
        // The fields stay editable meanwhile: after an edit, validate what is on screen now, and submit that.
        now = live.current;
      } while (touched.current);
      if (at < lastIndex) go(at + 1);
      else await now.onSubmit();
    } catch (error) {
      // A validate or onSubmit that throws keeps the step. Reported once, not left as an unhandled rejection.
      console.error(error);
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const touch = () => {
    touched.current = true;
  };

  const isLast = current === lastIndex;
  const submitLabel = isLast ? submitText : nextText;
  return (
    <form
      ref={formRef}
      className={cn("flex w-full flex-col gap-6", className)}
      // Capture, not bubble: a browser stops a submit event at a form nested in another form, before React's bubble
      // listener, and then reloads the page. Only the shell's own submit advances; any other is cancelled.
      onSubmitCapture={(e) => {
        e.preventDefault();
        if (e.target === e.currentTarget) void advance();
      }}
      // The second click of a double click lands on the button that has just become the next step's Next or Submit.
      // Cancelling it keeps the review step from being skipped. A scripted click and the keyboard have no detail > 1.
      onClickCapture={(e) => {
        if (e.detail > 1 && (e.target as Element).closest?.('button[type="submit"]')) e.preventDefault();
      }}
    >
      <Steps horizontal items={steps.map((s) => ({ title: s.title }))} currentItemIndex={current} className="w-full" />
      <p ref={statusRef} tabIndex={-1} className="sr-only">
        {`Step ${current + 1} of ${steps.length}: ${steps[current].title}`}
      </p>
      <FormStack
        actions={
          <>
            {current > 0 ? (
              <Button type="button" variant="secondary" text={backText} isDisabled={pending} onPress={() => go(current - 1)} />
            ) : (
              onCancel && <Button type="button" variant="secondary" text={cancelText} isDisabled={pending} onPress={onCancel} />
            )}
            {/* A loading Button hides its text, and this one keeps focus while pending: name it. */}
            <Button
              type="submit"
              text={submitLabel}
              isLoading={pending}
              aria-label={pending ? submitLabel : undefined}
            />
          </>
        }
      >
        {/* No box of its own, so the fields stay FormStack's flex items. The events reach it from a picker's portal too.
            Keyed: two steps with the same component in the same place must not share its state. */}
        <div key={current} className="contents" onChangeCapture={touch} onKeyDownCapture={touch} onClickCapture={touch}>
          {steps[current].content}
        </div>
      </FormStack>
    </form>
  );
}
