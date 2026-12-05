import { describe, expect, it } from "vitest";

import { normalizeArabic } from "./normalize.js";

describe("normalizeArabic", () => {
  it("folds the alef variants", () => {
    const result = normalizeArabic("\u0623\u062d\u0645\u062f");
    expect(result.text).toBe("\u0627\u062d\u0645\u062f");
    expect(result.replacedLetters).toBe(1);
  });

  it("folds alef maqsura to yaa", () => {
    expect(normalizeArabic("\u0645\u0648\u0633\u0649").text).toBe("\u0645\u0648\u0633\u064a");
  });

  it("folds taa marbuta to haa", () => {
    expect(normalizeArabic("\u0645\u062f\u0631\u0633\u0629").text).toBe(
      "\u0645\u062f\u0631\u0633\u0647",
    );
  });

  it("folds hamza carriers", () => {
    expect(normalizeArabic("\u0645\u0624\u0646\u0629").text).toBe("\u0645\u0648\u0646\u0647");
    expect(normalizeArabic("\u0634\u0627\u0626\u0639").text).toBe("\u0634\u0627\u064a\u0639");
  });

  it("removes diacritics and tatweel", () => {
    const result = normalizeArabic("\u0645\u064f\u062d\u064e\u0645\u0651\u064e\u062f\u0640");
    expect(result.text).toBe("\u0645\u062d\u0645\u062f");
    expect(result.removedDiacritics).toBe(4);
    expect(result.removedTatweel).toBe(1);
  });

  it("decomposes Arabic presentation forms", () => {
    const result = normalizeArabic("\uFEFB");
    expect(result.text).toBe("\u0644\u0627");
    expect(result.replacedPresentationForms).toBe(1);
  });

  it("collapses whitespace and trims", () => {
    expect(normalizeArabic("  \u0623  \u0628  ").text).toBe("\u0627 \u0628");
  });

  it("removes control characters but keeps newlines", () => {
    const result = normalizeArabic("\u0623\u0001\u0628\n\u062c");
    expect(result.text).toBe("\u0627\u0628\n\u062c");
    expect(result.removedControlChars).toBe(1);
  });

  it("honours disabled options", () => {
    const result = normalizeArabic("\u0623\u0645\u0640\u0631", {
      unifyAlef: false,
      removeTatweel: false,
      collapseWhitespace: false,
    });
    expect(result.text).toBe("\u0623\u0645\u0640\u0631");
  });

  it("reports input and output length in code points", () => {
    const result = normalizeArabic("\u0623\u0628");
    expect(result.inputLength).toBe(2);
    expect(result.outputLength).toBe(2);
  });
});
