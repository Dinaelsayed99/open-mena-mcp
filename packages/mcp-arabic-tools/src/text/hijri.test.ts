import { describe, expect, it } from "vitest";

import { gregorianToHijri, hijriMonthLength, hijriToGregorian } from "./hijri.js";

describe("gregorianToHijri", () => {
  it("converts a known date with the Umm al-Qura calendar", () => {
    const result = gregorianToHijri("2026-12-05");
    expect(result.calendar).toBe("islamic-umalqura");
    expect(result.offline).toBe(true);
    expect(result.direction).toBe("gregorian_to_hijri");
    expect(result.gregorian.iso).toBe("2026-12-05");
    expect(result.hijri.year).toBe(1448);
    expect(result.hijri.month).toBe(6);
    expect(result.hijri.day).toBe(25);
    expect(result.hijri.iso).toBe("1448-06-25");
    expect(result.hijri.monthName).toBe("Jumada al-Akhirah / جمادى الآخرة");
    expect(result.hijri.weekday).toBe("Saturday / السبت");
    expect(result.hijri.formattedAr).toBe("٢٥ جمادى الآخرة ١٤٤٨ هـ");
    expect(result.hijri.formattedEn).toBe("25 Jumada al-Akhirah 1448 AH");
  });

  it("lands on the first day of Ramadan 1447", () => {
    const result = gregorianToHijri("2026-02-18");
    expect(result.hijri.iso).toBe("1447-09-01");
    expect(result.hijri.monthName).toBe("Ramadan / رمضان");
  });

  it("rejects malformed and impossible Gregorian dates", () => {
    expect(() => gregorianToHijri("05/12/2026")).toThrow(/YYYY-MM-DD/u);
    expect(() => gregorianToHijri("2026-02-30")).toThrow(/not a valid Gregorian date/u);
  });

  it("rejects dates outside the tabulated Umm al-Qura range", () => {
    expect(() => gregorianToHijri("1200-01-01")).toThrow(/outside the tabulated/u);
  });
});

describe("hijriToGregorian", () => {
  it("converts a Hijri date back to Gregorian", () => {
    const result = hijriToGregorian("1448-06-25");
    expect(result.direction).toBe("hijri_to_gregorian");
    expect(result.gregorian.iso).toBe("2026-12-05");
    expect(result.hijri.iso).toBe("1448-06-25");
    expect(result.gregorian.weekday).toBe("Saturday / السبت");
  });

  it("round-trips Gregorian dates through the Hijri calendar", () => {
    const dates = [
      "1950-05-05",
      "2000-01-01",
      "2026-01-01",
      "2026-06-15",
      "2030-12-31",
      "2100-07-04",
    ];
    for (const iso of dates) {
      const hijri = gregorianToHijri(iso).hijri.iso;
      expect(hijriToGregorian(hijri).gregorian.iso).toBe(iso);
    }
  });

  it("reports the length of a Hijri month", () => {
    expect(hijriMonthLength(1447, 8)).toBe(29);
    expect(hijriMonthLength(1447, 9)).toBe(30);
  });

  it("rejects a day that the month does not have", () => {
    expect(() => hijriToGregorian("1447-08-30")).toThrow(/does not exist/u);
  });

  it("rejects out-of-range and malformed Hijri input", () => {
    expect(() => hijriToGregorian("1299-01-01")).toThrow(/outside the tabulated/u);
    expect(() => hijriToGregorian("1447-13-01")).toThrow(/month must be between 1 and 12/u);
    expect(() => hijriToGregorian("1447-01-31")).toThrow(/day must be between 1 and 30/u);
  });
});
