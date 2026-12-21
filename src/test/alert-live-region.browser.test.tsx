/**
 * AlertMessage is a live region: an error interrupts (`role="alert"`), a
 * warning, a success or an info message waits its turn (`role="status"`).
 */
import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AlertMessage } from "../lib";

describe("AlertMessage live region", () => {
  it.each([
    ["error", "alert"],
    ["warning", "status"],
    ["success", "status"],
    ["info", "status"],
  ] as const)("%s has role %s", (variant, role) => {
    const { getByRole } = render(
      <AlertMessage variant={variant} title="Vote" msg="Details" />,
    );
    const region = getByRole(role);
    expect(region.textContent).toContain("Vote");
    expect(region.textContent).toContain("Details");
  });
});
