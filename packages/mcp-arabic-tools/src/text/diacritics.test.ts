import { describe, expect, it } from "vitest";

import { stripDiacritics } from "./diacritics.js";

/** مُحَمَّد with fatha, damma, shadda and a second fatha. */
const MARKED = "\u0645\u064f\u062d\u064e\u0645\u0651\u064e\u062f";
const BARE = "\u0645\u062d\u0645\u062f";

describe("stripDiacritics", () => {
  it("removes harakat and counts them", () => {
    const result = stripDiacritics(MARKED);
    expect(result.text).toBe(BARE);
    expect(result.removed).toBe(4);
    expect(result.inputLength).toBe(8);
  });

  it("keeps the shadda when asked", () => {
    const result = stripDiacritics(MARKED, { keepShadda: true });
    expect(result.text).toBe("\u0645\u062d\u0645\u0651\u062f");
    expect(result.removed).toBe(3);
  });

  it("keeps the sukun when asked", () => {
    const result = stripDiacritics("\u0645\u0652\u0646", { keepSukun: true });
    expect(result.text).toBe("\u0645\u0652\u0646");
    expect(result.removed).toBe(0);
  });

  it("removes tatweel by default and keeps it when disabled", () => {
    expect(stripDiacritics("\u0645\u0640\u062d").text).toBe("\u0645\u062d");
    expect(stripDiacritics("\u0645\u0640\u062d", { removeTatweel: false }).text).toBe(
      "\u0645\u0640\u062d",
    );
  });

  it("removes Quranic annotation signs", () => {
    const result = stripDiacritics("\u0628\u06e1\u0645");
    expect(result.text).toBe("\u0628\u0645");
    expect(result.removed).toBe(1);
  });

  it("keeps Quranic signs when asked", () => {
    const result = stripDiacritics("\u0628\u06e1\u0645", { removeQuranicMarks: false });
    expect(result.text).toBe("\u0628\u06e1\u0645");
    expect(result.removed).toBe(0);
  });

  it("leaves undiacritized Arabic untouched", () => {
    expect(stripDiacritics(BARE)).toEqual({ text: BARE, removed: 0, inputLength: 4 });
  });

  it("handles empty input", () => {
    expect(stripDiacritics("")).toEqual({ text: "", removed: 0, inputLength: 0 });
  });
});
