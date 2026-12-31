import { cdp } from "@vitest/browser/context";

/** A tap with a real finger on the middle of `element`. */
export const tap = async (element: Element) => {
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
