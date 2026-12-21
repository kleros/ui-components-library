// G6.4: a width class on Modal (`w-full max-w-xl`) sets the dialog's width,
// fluid keeps its content size and 2 rem phone gutter, the default 328x200
// look is unchanged, and a real click beside the dialog still dismisses it.
import React from "react";
import { render, screen } from "@testing-library/react";
import { page, userEvent } from "@vitest/browser/context";
import { afterEach, describe, expect, it, vi } from "vitest";

import Modal from "../lib/container/modal";

const restore = { width: window.innerWidth, height: window.innerHeight };
afterEach(async () => {
  await page.viewport(restore.width, restore.height);
});

const SHORT = (
  <div className="p-4">
    <h2>Confirm your vote</h2>
    <p>Cast it now?</p>
  </div>
);
const LONG = (
  <div className="p-4">
    <h2>Evidence</h2>
    <p>
      The seller delivered the translated files on 8 October, after the agreed
      deadline of 1 October, and the buyer says three of the twelve documents
      were machine translated without review, which the contract forbids.
    </p>
  </div>
);
// Content that fills its parent, like a FileViewer or a w-full form.
const FILLS = (
  <div className="p-4">
    <h2>Contract.pdf</h2>
    <div data-testid="filler" className="h-40 w-full" />
  </div>
);

type Props = Omit<React.ComponentProps<typeof Modal>, "children">;

/** Opens a Modal at the given viewport and returns the dialog's box. */
const open = async (
  viewport: [number, number],
  content: React.ReactNode,
  props: Props = {},
) => {
  await page.viewport(...viewport);
  render(
    <Modal isOpen isDismissable {...props}>
      {content}
    </Modal>,
  );
  const dialog = await screen.findByRole("dialog");
  const r = dialog.getBoundingClientRect();
  const filler = dialog.querySelector("[data-testid=filler]");
  return {
    dialog,
    width: Math.round(r.width),
    height: Math.round(r.height),
    left: Math.round(r.left),
    right: Math.round(window.innerWidth - r.right),
    fillerWidth: filler && Math.round(filler.getBoundingClientRect().width),
  };
};

describe("Modal width, desktop 1280x800", () => {
  const vp: [number, number] = [1280, 800];

  it("fluid + 'w-full max-w-xl' is 576 px wide with short content", async () => {
    const box = await open(vp, SHORT, {
      fluid: true,
      className: "w-full max-w-xl",
    });
    expect([box.width, box.left]).toEqual([576, 352]);
  });

  it("fluid + 'w-full max-w-xl' gives content that fills its parent the dialog's width", async () => {
    const box = await open(vp, FILLS, {
      fluid: true,
      className: "w-full max-w-xl",
    });
    expect([box.width, box.fillerWidth]).toEqual([576, 576 - 32]);
  });

  it("fluid + 'w-full max-w-xl' caps long content at 576 px", async () => {
    const box = await open(vp, LONG, {
      fluid: true,
      className: "w-full max-w-xl",
    });
    expect(box.width).toBe(576);
  });

  it("non-fluid + 'w-full max-w-xl' is 576x200", async () => {
    const box = await open(vp, SHORT, { className: "w-full max-w-xl" });
    expect([box.width, box.height]).toEqual([576, 200]);
  });

  it("non-fluid default is 328x200, centred", async () => {
    const box = await open(vp, SHORT);
    expect([box.width, box.height, box.left]).toEqual([328, 200, 476]);
    // react-aria's default class stays on the element around the dialog.
    expect(box.dialog.parentElement!.classList).toContain("react-aria-Modal");
  });

  it("a fixed width ('w-[500px]', as in the story) works", async () => {
    const box = await open(vp, SHORT, { className: "w-[500px]" });
    expect(box.width).toBe(500);
  });

  it("fluid with no className sizes to short content, centred", async () => {
    const box = await open(vp, SHORT, { fluid: true });
    expect(box.width).toBeLessThan(328);
    expect(Math.abs(box.left - box.right)).toBeLessThanOrEqual(1);
  });
});

describe("Modal width, phone 390x844", () => {
  const vp: [number, number] = [390, 844];

  it("fluid + 'w-full max-w-xl' fills the phone minus a 16 px gutter", async () => {
    const box = await open(vp, SHORT, {
      fluid: true,
      className: "w-full max-w-xl",
    });
    expect([box.width, box.left, box.right]).toEqual([358, 16, 16]);
  });

  it("fluid + 'w-full max-w-xl' with long content keeps a 16 px gutter", async () => {
    const box = await open(vp, LONG, {
      fluid: true,
      className: "w-full max-w-xl",
    });
    expect([box.left, box.right]).toEqual([16, 16]);
  });

  it("fluid with no className and long content keeps a 16 px gutter", async () => {
    const box = await open(vp, LONG, { fluid: true });
    expect([box.left, box.right]).toEqual([16, 16]);
  });

  it("non-fluid default is 328x200, centred", async () => {
    const box = await open(vp, SHORT);
    expect([box.width, box.height, box.left]).toEqual([328, 200, 31]);
  });

  it("non-fluid 'h-auto w-auto' with long content wraps inside a 16 px gutter", async () => {
    const box = await open(vp, LONG, { className: "h-auto w-auto" });
    expect([box.width, box.left, box.right]).toEqual([358, 16, 16]);
  });
});

it("non-fluid default stays 328 px on a 320 px screen, as in 3.11.0-beta.1", async () => {
  const box = await open([320, 640], SHORT);
  expect([box.width, box.left]).toEqual([328, -4]);
});

describe("Modal dismiss with a width class, real clicks", () => {
  const clickAt = async (
    x: number,
    props: Props,
  ): Promise<{ hit: string; dismissed: boolean }> => {
    await page.viewport(1280, 800);
    const onOpenChange = vi.fn();
    render(
      <Modal
        isOpen
        fluid
        className="w-full max-w-xl"
        onOpenChange={onOpenChange}
        {...props}
      >
        {SHORT}
      </Modal>,
    );
    const dialog = await screen.findByRole("dialog");
    const y = Math.round(dialog.getBoundingClientRect().top + 10);
    const hit = document.elementFromPoint(x, y);
    // ModalOverlay > react-aria Modal > Dialog; the overlay is fixed at 0,0,
    // so a position on it is a viewport point.
    const overlay = dialog.parentElement!.parentElement!;
    await userEvent.click(overlay, { position: { x, y } });
    return {
      hit: hit === dialog || dialog.contains(hit) ? "dialog" : "outside",
      dismissed: onOpenChange.mock.calls.some(([isOpen]) => isOpen === false),
    };
  };

  it("a click beside the dialog dismisses a dismissable modal", async () => {
    expect(await clickAt(40, { isDismissable: true })).toEqual({
      hit: "outside",
      dismissed: true,
    });
  });

  it("a click beside the dialog leaves a non-dismissable modal open", async () => {
    expect(await clickAt(40, { isDismissable: false })).toEqual({
      hit: "outside",
      dismissed: false,
    });
  });

  it("a click inside the dialog's width does not dismiss it", async () => {
    expect(await clickAt(640, { isDismissable: true })).toEqual({
      hit: "dialog",
      dismissed: false,
    });
  });
});
