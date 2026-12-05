import { describe, expect, it } from "vitest";

import { cleanRtlText, textStats } from "./rtl.js";

const MARHABA = "\u0645\u0631\u062d\u0628\u0627";

describe("cleanRtlText", () => {
  it("removes bidi control characters", () => {
    const result = cleanRtlText("\u200f" + MARHABA + "\u200e");
    expect(result.text).toBe(MARHABA);
    expect(result.removedInvisible).toBe(2);
    expect(result.hadBidiControls).toBe(true);
  });

  it("removes embedding controls", () => {
    const result = cleanRtlText("\u202b" + MARHABA + "\u202c");
    expect(result.text).toBe(MARHABA);
    expect(result.removedInvisible).toBe(2);
  });

  it("drops zero-width joiners by default and keeps them on request", () => {
    const persian = "\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645";
    expect(cleanRtlText(persian).removedInvisible).toBe(1);
    const kept = cleanRtlText(persian, { keepJoiners: true });
    expect(kept.text).toBe(persian);
    expect(kept.removedInvisible).toBe(0);
  });

  it("adds a space after Arabic punctuation", () => {
    const result = cleanRtlText("مرحبا،كيف حالك؟");
    expect(result.text).toBe("مرحبا، كيف حالك؟");
    expect(result.fixedPunctuation).toBe(1);
  });

  it("removes a space before punctuation", () => {
    const result = cleanRtlText("مرحبا ، كيف");
    expect(result.text).toBe("مرحبا، كيف");
    expect(result.fixedPunctuation).toBe(1);
  });

  it("leaves decimal points alone", () => {
    const result = cleanRtlText("3.5");
    expect(result.text).toBe("3.5");
    expect(result.fixedPunctuation).toBe(0);
  });

  it("removes control characters but keeps newlines", () => {
    const result = cleanRtlText("أ\u0001ب\nج");
    expect(result.text).toBe("أب\nج");
    expect(result.removedControlChars).toBe(1);
  });

  it("collapses whitespace", () => {
    expect(cleanRtlText("  " + MARHABA + "   " + MARHABA + "  ").text).toBe(
      MARHABA + " " + MARHABA,
    );
  });

  it("isolates the result when asked", () => {
    const result = cleanRtlText(MARHABA, { isolate: true });
    expect(result.text).toBe("\u2067" + MARHABA + "\u2069");
  });

  it("reports direction and letter counts", () => {
    const arabic = cleanRtlText(MARHABA);
    expect(arabic.direction).toBe("rtl");
    expect(arabic.arabicLetters).toBe(5);
    expect(arabic.arabicRatio).toBe(1);
    expect(arabic.mixedDirection).toBe(false);

    const latin = cleanRtlText("Hello world");
    expect(latin.direction).toBe("ltr");
    expect(latin.arabicRatio).toBe(0);

    const mixed = cleanRtlText("Hi " + MARHABA);
    expect(mixed.direction).toBe("rtl");
    expect(mixed.mixedDirection).toBe(true);
    expect(mixed.arabicLetters).toBe(5);
    expect(mixed.latinLetters).toBe(2);
  });

  it("reports a neutral direction for text without letters", () => {
    expect(cleanRtlText("123 456").direction).toBe("neutral");
  });
});

describe("textStats", () => {
  it("counts letters only", () => {
    const stats = textStats("2026 مرحبا");
    expect(stats.arabicLetters).toBe(5);
    expect(stats.latinLetters).toBe(0);
    expect(stats.arabicRatio).toBe(1);
  });
});
