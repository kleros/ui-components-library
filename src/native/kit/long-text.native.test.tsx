import React from "react";
import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import { EmptyState, InfoCard } from "../../../kit/src/feedback";
import { FormField } from "../../../kit/src/form";
import { Inline, Page, Section, Stack } from "../../../kit/src/layout";
import { ErrorState } from "../../../kit/src/state";

const HASH = `0x${"ab".repeat(32)}`;

// Each part with a transaction hash, in a 300 px column, a flex row (Inline) and a start-aligned Stack.
const PARTS: [string, () => React.ReactElement][] = [
  ["InfoCard", () => <InfoCard>{HASH}</InfoCard>],
  ["EmptyState", () => <EmptyState title={HASH} description={HASH} />],
  ["ErrorState", () => <ErrorState title="Failed" message={HASH} />],
  [
    "FormField error",
    () => (
      <FormField label="To" error={HASH}>
        <input />
      </FormField>
    ),
  ],
  [
    "FormField help",
    () => (
      <FormField label="To" help={HASH}>
        <input />
      </FormField>
    ),
  ],
  ["Page title", () => <Page title={HASH} />],
  ["Section", () => <Section title={HASH} description={HASH} />],
];

test.each(PARTS)("%s wraps an unbroken hash", (_name, part) => {
  for (const wrap of [
    () => part(),
    () => <Inline>{part()}</Inline>,
    () => <Stack align="start">{part()}</Stack>,
  ]) {
    const { container, unmount } = render(
      <div className="w-[300px]">{wrap()}</div>,
    );
    const box = container.firstElementChild!;
    expect(box.scrollWidth).toBeLessThanOrEqual(300);
    unmount();
  }
});

test("a slot that is false leaves no heading or empty row", () => {
  const off = false as React.ReactNode;
  const { container } = render(
    <>
      <Page title={off} actions={off} />
      <Section title={off} description={off} actions={off} />
    </>,
  );
  expect(container.querySelectorAll("h1, h2, p, main *").length).toBe(0);
});
