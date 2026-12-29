import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import BigNumberField from "../lib/form/bignumber-field";
import FileUploader from "../lib/form/file-uploader";
import NumberField from "../lib/form/number-field";
import TextArea from "../lib/form/text-area";
import TextField from "../lib/form/text-field";

// Wraps in each field, so a justified first line would be stretched to the full width
const message = "The deposit is returned after the arbitration period ends";

test.each([
  ["TextField", <TextField key={0} label="A" message={message} />],
  [
    "TextArea",
    <TextArea
      key={0}
      label="A"
      message={message}
      className="w-50"
      inputProps={{ className: "w-full" }}
    />,
  ],
  ["NumberField", <NumberField key={0} label="A" message={message} />],
  ["BigNumberField", <BigNumberField key={0} label="A" message={message} />],
  [
    "FileUploader",
    <FileUploader key={0} callback={() => {}} msg={message} className="w-60" />,
  ],
])(
  "the message under a %s is left-aligned with even spaces, in a centred parent too",
  (_, field) => {
    render(<div className="text-center">{field}</div>);
    const element = screen.getByText(message);
    const text = Array.from(element.childNodes).find(
      (node) => node.nodeType === Node.TEXT_NODE,
    )!;

    const spaces = Array.from(message.matchAll(/ /g), ({ index }) => {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      return range.getBoundingClientRect().width;
    }).filter((width) => width > 1); // a space at the end of a line has next to no width

    expect(getComputedStyle(element).textAlign).toBe("left");
    expect(Math.max(...spaces) - Math.min(...spaces)).toBeLessThan(0.5);
  },
);
