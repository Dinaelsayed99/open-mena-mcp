import { describe, expect, it } from "vitest";

import { convertNumerals, toEasternDigits } from "./numerals.js";

describe("convertNumerals", () => {
  it("converts Western to Eastern Arabic-Indic", () => {
    const result = convertNumerals("2026", { from: "western", to: "eastern" });
    expect(result.text).toBe("\u0662\u0660\u0662\u0666");
    expect(result.converted).toBe(4);
  });

  it("converts Eastern Arabic-Indic to Western", () => {
    expect(convertNumerals("\u0661\u0662\u0663", { from: "eastern", to: "western" }).text).toBe(
      "123",
    );
  });

  it("converts Persian digits to Western", () => {
    expect(convertNumerals("\u06f1\u06f2\u06f3", { from: "persian", to: "western" }).text).toBe(
      "123",
    );
  });

  it("converts every system when from is auto", () => {
    const result = convertNumerals("\u0661\u0662 \u06f3\u06f4 56", { from: "auto", to: "western" });
    expect(result.text).toBe("12 34 56");
    // The two Western digits were already in the target system, so they are not counted.
    expect(result.converted).toBe(4);
  });

  it("converts the Arabic decimal separator", () => {
    expect(
      convertNumerals("\u0661\u0662\u066b\u0665", { from: "eastern", to: "western" }).text,
    ).toBe("12.5");
  });

  it("converts a decimal point to the Arabic separator for RTL targets", () => {
    expect(convertNumerals("3.5", { from: "western", to: "eastern" }).text).toBe(
      "\u0663\u066b\u0665",
    );
  });

  it("leaves a lone period alone", () => {
    expect(convertNumerals("End.", { from: "auto", to: "eastern" }).text).toBe("End.");
  });

  it("changes nothing when the system already matches", () => {
    const result = convertNumerals("123", { from: "western", to: "western" });
    expect(result.text).toBe("123");
    expect(result.converted).toBe(0);
  });

  it("exposes the eastern digit helper", () => {
    expect(toEasternDigits("1448")).toBe("\u0661\u0664\u0664\u0668");
  });
});
