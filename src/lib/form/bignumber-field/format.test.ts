import BigNumber from "bignumber.js";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_FORMAT, formatBigNumber } from "./format";

const GERMAN = { groupSeparator: ".", decimalSeparator: "," };
const wei = (text: string) => BigInt(text);

describe("formatBigNumber", () => {
  it("groups the integer part and keeps every digit by default", () => {
    expect(formatBigNumber("1234567.891")).toBe("1,234,567.891");
    expect(formatBigNumber(new BigNumber("-1234.5"))).toBe("-1,234.5");
    expect(formatBigNumber(42)).toBe("42");
    expect(formatBigNumber("0")).toBe("0");
  });

  it("keeps the default of an option set to undefined, so 1.5 never shows as 15", () => {
    const formatOptions = {
      decimalSeparator: undefined,
      groupSeparator: undefined,
      groupSize: undefined,
    };
    expect(formatBigNumber("1.5", { formatOptions })).toBe("1.5");
    expect(formatBigNumber("1234.5", { formatOptions })).toBe("1,234.5");
  });

  it("never writes the groups and the decimals with the same separator", () => {
    const format = (formatOptions: object) =>
      formatBigNumber("1234567.891", { formatOptions });
    expect(format({ decimalSeparator: "," })).toBe("1.234.567,891");
    expect(format({ groupSeparator: "." })).toBe("1.234.567,891");
    expect(format({ groupSeparator: " " })).toBe("1 234 567.891");
  });

  it("never uses exponential notation and loses no precision", () => {
    expect(formatBigNumber("123456789012345678901234567890")).toBe(
      "123,456,789,012,345,678,901,234,567,890",
    );
    expect(formatBigNumber("0.000000000000000001")).toBe(
      "0.000000000000000001",
    );
  });

  it("reads base units with baseUnitDecimals, from a bigint or a decimal string", () => {
    expect(
      formatBigNumber(wei("1500000000000000000"), { baseUnitDecimals: 18 }),
    ).toBe("1.5");
    expect(
      formatBigNumber("1500000000000000000", { baseUnitDecimals: 18 }),
    ).toBe("1.5");
    expect(formatBigNumber(wei("2500000"), { baseUnitDecimals: 6 })).toBe(
      "2.5",
    );
    expect(formatBigNumber(wei("-1"), { baseUnitDecimals: 18 })).toBe(
      "-0.000000000000000001",
    );
  });

  it("keeps trailing zeros at fixed decimalPlaces", () => {
    expect(formatBigNumber("0.5", { decimalPlaces: 4 })).toBe("0.5000");
    expect(formatBigNumber("6", { decimalPlaces: 2 })).toBe("6.00");
    expect(formatBigNumber("287936.99", { decimalPlaces: 0 })).toBe("287,937");
  });

  it("rounds half away from zero by default, and truncates on request", () => {
    expect(formatBigNumber("1.23456", { decimalPlaces: 4 })).toBe("1.2346");
    expect(formatBigNumber("-1.23456", { decimalPlaces: 4 })).toBe("-1.2346");
    expect(formatBigNumber("0.00005", { decimalPlaces: 4 })).toBe("0.0001");
    expect(formatBigNumber("-0.00005", { decimalPlaces: 4 })).toBe("-0.0001");
    const trunc = { decimalPlaces: 4, rounding: "trunc" } as const;
    expect(formatBigNumber("1.23456", trunc)).toBe("1.2345");
    expect(formatBigNumber("-1.23456", trunc)).toBe("-1.2345");
    expect(
      formatBigNumber("287936.99", { decimalPlaces: 0, rounding: "trunc" }),
    ).toBe("287,936");
  });

  it("drops trailing zeros down to minDecimalPlaces", () => {
    expect(
      formatBigNumber("0.5", { decimalPlaces: 4, minDecimalPlaces: 0 }),
    ).toBe("0.5");
    expect(
      formatBigNumber("0.5", { decimalPlaces: 4, minDecimalPlaces: 2 }),
    ).toBe("0.50");
    expect(
      formatBigNumber("6", { decimalPlaces: 4, minDecimalPlaces: 0 }),
    ).toBe("6");
    // the zeros are counted after rounding: 1.99996 rounds to 2.0000
    expect(
      formatBigNumber("1.99996", { decimalPlaces: 4, minDecimalPlaces: 0 }),
    ).toBe("2");
    expect(
      formatBigNumber("1.99996", {
        decimalPlaces: 4,
        minDecimalPlaces: 0,
        rounding: "trunc",
      }),
    ).toBe("1.9999");
    // more than decimalPlaces is never shown
    expect(
      formatBigNumber("1.23456", { decimalPlaces: 2, minDecimalPlaces: 3 }),
    ).toBe("1.23");
  });

  it("keeps the sign of a negative value that rounds to zero", () => {
    expect(
      formatBigNumber("-0.00005", { decimalPlaces: 4, rounding: "trunc" }),
    ).toBe("-0.0000");
    expect(
      formatBigNumber("-0.00005", {
        decimalPlaces: 4,
        minDecimalPlaces: 0,
        rounding: "trunc",
      }),
    ).toBe("-0");
  });

  it("writes the separators, grouping, prefix and suffix of formatOptions", () => {
    expect(
      formatBigNumber("287936.99", {
        decimalPlaces: 0,
        rounding: "trunc",
        formatOptions: GERMAN,
      }),
    ).toBe("287.936");
    expect(
      formatBigNumber("1.23456", { decimalPlaces: 4, formatOptions: GERMAN }),
    ).toBe("1,2346");
    expect(
      formatBigNumber("1234.5", {
        decimalPlaces: 2,
        formatOptions: { prefix: "$", suffix: " USD" },
      }),
    ).toBe("$1,234.50 USD");
    expect(
      formatBigNumber("12345678", {
        formatOptions: { groupSize: 3, secondaryGroupSize: 2 },
      }),
    ).toBe("1,23,45,678");
    expect(
      formatBigNumber("0.123456", {
        formatOptions: { fractionGroupSize: 3, fractionGroupSeparator: " " },
      }),
    ).toBe("0.123 456");
  });

  describe("lessThanStep", () => {
    const fixed4 = { decimalPlaces: 4, lessThanStep: true } as const;

    it("shows a non-zero value that rounds to zero as < the smallest step", () => {
      expect(formatBigNumber("0.00004", fixed4)).toBe("<0.0001");
      expect(formatBigNumber("0.00005", fixed4)).toBe("0.0001");
      expect(formatBigNumber("0.00009", { ...fixed4, rounding: "trunc" })).toBe(
        "<0.0001",
      );
      expect(formatBigNumber("0.0001", { ...fixed4, rounding: "trunc" })).toBe(
        "0.0001",
      );
      expect(formatBigNumber("-0.00004", fixed4)).toBe("-<0.0001");
      expect(
        formatBigNumber("0.4", { decimalPlaces: 0, lessThanStep: true }),
      ).toBe("<1");
      expect(
        formatBigNumber("0.001", { decimalPlaces: 2, lessThanStep: true }),
      ).toBe("<0.01");
    });

    it("decides by the value, not the text", () => {
      expect(formatBigNumber("0", fixed4)).toBe("0.0000");
      expect(formatBigNumber("0", { ...fixed4, minDecimalPlaces: 0 })).toBe(
        "0",
      );
      expect(
        formatBigNumber(wei("40000000000000"), {
          ...fixed4,
          baseUnitDecimals: 18,
        }),
      ).toBe("<0.0001");
    });

    it("writes the step with the chosen format", () => {
      expect(
        formatBigNumber("0.00004", { ...fixed4, formatOptions: GERMAN }),
      ).toBe("<0,0001");
      expect(
        formatBigNumber("-0.00004", { ...fixed4, formatOptions: GERMAN }),
      ).toBe("-<0,0001");
    });

    it("changes nothing without decimalPlaces", () => {
      expect(formatBigNumber("0.00004", { lessThanStep: true })).toBe(
        "0.00004",
      );
    });
  });

  describe("BigNumber settings", () => {
    const saved = BigNumber.config({});
    afterEach(() => {
      BigNumber.config(saved);
    });

    it("reads no global setting", () => {
      BigNumber.config({
        ROUNDING_MODE: BigNumber.ROUND_DOWN,
        EXPONENTIAL_AT: [-7, 20],
        FORMAT: { decimalSeparator: "#", groupSeparator: "_", groupSize: 3 },
      });
      expect(formatBigNumber("1.23456", { decimalPlaces: 4 })).toBe("1.2346");
      expect(formatBigNumber(new BigNumber("1234.5"))).toBe("1,234.5");
      expect(formatBigNumber("123456789012345678901234567890")).toBe(
        "123,456,789,012,345,678,901,234,567,890",
      );
    });

    it("changes no global setting", () => {
      formatBigNumber("1.23456", {
        decimalPlaces: 4,
        rounding: "trunc",
        formatOptions: GERMAN,
      });
      expect(BigNumber.config({})).toEqual(saved);
    });
  });

  // The BigNumberField formats with it: with the field's arguments it gives what toFormat gave the field before.
  it.each([
    ["1234567.891", undefined],
    ["-1234567.891", undefined],
    ["1000.503", 3],
    ["1.5", 4],
    ["-0", 0],
    ["123456789012345678901234567890", 0],
    ["0.000000000000000001", 18],
  ])("matches the field's former toFormat for %s at %s", (text, decimals) => {
    const value = new BigNumber(text);
    for (const formatOptions of [
      undefined,
      GERMAN,
      { prefix: "$", fractionGroupSize: 2 },
    ]) {
      const format = { ...DEFAULT_FORMAT, ...formatOptions };
      const before =
        decimals === undefined
          ? value.toFormat(format)
          : value.toFormat(decimals, format);
      expect(
        formatBigNumber(value, { decimalPlaces: decimals, formatOptions }),
      ).toBe(before);
    }
  });
});
