import React from "react";
import { render } from "@testing-library/react";
import { page } from "@vitest/browser/context";
import { expect, it } from "vitest";

import { DropdownCascader } from "../lib";

const items = [
  {
    label: "Courts",
    itemValue: "courts",
    id: "courts",
    children: Array.from({ length: 16 }, (_, i) => ({
      label: `Court ${i + 1}`,
      itemValue: i + 1,
      id: i + 1,
    })),
  },
  ...Array.from({ length: 4 }, (_, i) => ({
    label: `Root ${i + 1}`,
    itemValue: `root-${i + 1}`,
    id: `root-${i + 1}`,
  })),
];

const decode = async (base64: string) => {
  const image = new Image();
  image.src = `data:image/png;base64,${base64}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height);
};

// The line is a ::before, which has no box to measure, so this reads the painted pixels.
const lineShows = async (tree: HTMLElement) => {
  const row = tree.querySelector('[aria-level="2"]') as HTMLElement;
  const probe = document.createElement("div");
  probe.style.color = "var(--klerosUIComponentsStroke)";
  document.body.append(probe);
  const stroke = getComputedStyle(probe).color.match(/\d+/g)!.map(Number);
  probe.remove();
  const pixels = await decode(
    await page.screenshot({ element: tree, save: false }),
  );
  const scale = pixels.width / tree.offsetWidth;
  const x = Math.round(
    (row.getBoundingClientRect().left - tree.getBoundingClientRect().left) *
      scale,
  );
  const at = (fraction: number) => {
    const y = Math.round(tree.clientHeight * fraction * scale);
    return [x - 1, x, x + 1].some((column) => {
      const i = (y * pixels.width + column) * 4;
      return stroke.every(
        (value, channel) => Math.abs(pixels.data[i + channel] - value) <= 8,
      );
    });
  };
  return { top: at(0.1), middle: at(0.5), bottom: at(0.9) };
};

it("DropdownCascader shows the line between columns at the start and the end of a scrolled list", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };
  // From lg up the popover fits both columns.
  await page.viewport(1280, 900);
  try {
    render(
      <DropdownCascader
        items={items}
        callback={() => {}}
        defaultSelectedKey={1}
        defaultOpen
      />,
    );
    await expect
      .poll(() => document.querySelector('#dropdown-tree [aria-level="2"]'))
      .toBeTruthy();
    const tree = document.getElementById("dropdown-tree") as HTMLElement;
    await Promise.all(document.getAnimations().map((a) => a.finished));
    expect(tree.scrollHeight).toBeGreaterThan(2 * tree.clientHeight);

    tree.scrollTop = 0;
    const atStart = await lineShows(tree);
    tree.scrollTop = tree.scrollHeight;
    const atEnd = await lineShows(tree);

    const everywhere = { top: true, middle: true, bottom: true };
    expect({ atStart, atEnd }).toEqual({
      atStart: everywhere,
      atEnd: everywhere,
    });
  } finally {
    await page.viewport(before.width, before.height);
  }
});
