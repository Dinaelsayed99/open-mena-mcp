/**
 * Offline Hijri <-> Gregorian conversion using the Umm al-Qura calendar.
 *
 * The conversion is done by the JavaScript runtime itself: `Intl.DateTimeFormat` with
 * `calendar: "islamic-umalqura"` carries the Umm al-Qura month table, so this module
 * makes no network calls and needs no API key. Node 20+ ships with full ICU data.
 *
 * Umm al-Qura is tabulated for 1300-1600 AH. Outside that window ICU falls back to an
 * arithmetic approximation, so this module rejects dates outside the tabulated range
 * instead of returning a plausible but wrong day.
 */

import { McpToolError } from "@open-mena-mcp/core";

import { toEasternDigits } from "./numerals.js";

export type HijriDirection = "gregorian_to_hijri" | "hijri_to_gregorian";

export interface CalendarDateParts {
  /** Year in that calendar. */
  year: number;
  /** Month number, 1-12. */
  month: number;
  /** Day of month. */
  day: number;
  /** ISO style YYYY-MM-DD in that calendar. */
  iso: string;
  /** Localised month name. */
  monthName: string;
  /** Localised weekday name. */
  weekday: string;
}

export interface HijriConversionResult {
  /** Which way the conversion ran. */
  direction: HijriDirection;
  /** Calendar used for the Hijri side. */
  calendar: "islamic-umalqura";
  /** True: the conversion ran locally with no network access. */
  offline: true;
  /** The Gregorian date. */
  gregorian: CalendarDateParts;
  /** The Hijri date, with pre-formatted strings in both languages. */
  hijri: CalendarDateParts & {
    /** Example: "٢٥ جمادى الآخرة ١٤٤٨ هـ". */
    formattedAr: string;
    /** Example: "25 Jumada al-Akhirah 1448 AH". */
    formattedEn: string;
  };
}

/** First Hijri year in the tabulated Umm al-Qura range. */
export const HIJRI_MIN_YEAR = 1300;
/** Last Hijri year in the tabulated Umm al-Qura range. */
export const HIJRI_MAX_YEAR = 1600;

const MS_PER_DAY = 86_400_000;
const MEAN_HIJRI_YEAR_DAYS = 354.36707;
const MEAN_HIJRI_MONTH_DAYS = 29.530588;
/** Seed for the search below: 1 Muharram 1 AH (Julian), only used to land in the right decade. */
const HIJRI_EPOCH_MS = Date.UTC(622, 6, 19);

const HIJRI_MONTHS_AR = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
] as const;

const HIJRI_MONTHS_EN = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Ula",
  "Jumada al-Akhirah",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qi'dah",
  "Dhu al-Hijjah",
] as const;

const GREGORIAN_MONTHS_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
] as const;

const GREGORIAN_MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const WEEKDAYS_AR = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
] as const;

const WEEKDAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const hijriFormatter = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura-nu-latn", {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/u;

interface HijriParts {
  year: number;
  month: number;
  day: number;
}

function pad2(value: number): string {
  return value < 10 ? `0${String(value)}` : String(value);
}

function hijriPartsOf(date: Date): HijriParts {
  const parts = hijriFormatter.formatToParts(date);
  let year = Number.NaN;
  let month = Number.NaN;
  let day = Number.NaN;
  for (const part of parts) {
    if (part.type === "year") year = Number.parseInt(part.value, 10);
    else if (part.type === "month") month = Number.parseInt(part.value, 10);
    else if (part.type === "day") day = Number.parseInt(part.value, 10);
  }
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new McpToolError("INTERNAL", "The runtime could not format a Hijri date");
  }
  return { year, month, day };
}

function hijriDayNumber(year: number, month: number, day: number): number {
  return year * MEAN_HIJRI_YEAR_DAYS + (month - 1) * MEAN_HIJRI_MONTH_DAYS + (day - 1);
}

function assertHijriRange(year: number): void {
  if (year < HIJRI_MIN_YEAR || year > HIJRI_MAX_YEAR) {
    throw new McpToolError(
      "INVALID_INPUT",
      `Hijri year ${String(year)} is outside the tabulated Umm al-Qura range ` +
        `${String(HIJRI_MIN_YEAR)}-${String(HIJRI_MAX_YEAR)} AH`,
    );
  }
}

function parseIsoParts(iso: string, calendarLabel: string): HijriParts {
  const match = ISO_DATE.exec(iso.trim());
  if (match === null) {
    throw new McpToolError(
      "INVALID_INPUT",
      `Expected a ${calendarLabel} date in YYYY-MM-DD format, received "${iso}"`,
    );
  }
  const year = Number.parseInt(match[1] ?? "", 10);
  const month = Number.parseInt(match[2] ?? "", 10);
  const day = Number.parseInt(match[3] ?? "", 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new McpToolError("INVALID_INPUT", `"${iso}" is not a valid ${calendarLabel} date`);
  }
  return { year, month, day };
}

function gregorianDate(parts: HijriParts, iso: string): Date {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (
    date.getUTCFullYear() !== parts.year ||
    date.getUTCMonth() !== parts.month - 1 ||
    date.getUTCDate() !== parts.day
  ) {
    throw new McpToolError("INVALID_INPUT", `"${iso}" is not a valid Gregorian date`);
  }
  return date;
}

/** Number of days in a Hijri month (29 or 30) according to Umm al-Qura. */
export function hijriMonthLength(year: number, month: number): number {
  const first = hijriToGregorianDate(year, month, 1);
  for (let offset = 1; offset <= 30; offset += 1) {
    const probe = new Date(first.getTime() + offset * MS_PER_DAY);
    const parts = hijriPartsOf(probe);
    if (parts.month !== month || parts.year !== year) return offset;
  }
  return 30;
}

/** Convert a Hijri date to the Gregorian date that carries it. */
export function hijriToGregorianDate(year: number, month: number, day: number): Date {
  assertHijriRange(year);
  if (month < 1 || month > 12) {
    throw new McpToolError(
      "INVALID_INPUT",
      `Hijri month must be between 1 and 12, got ${String(month)}`,
    );
  }
  if (day < 1 || day > 30) {
    throw new McpToolError(
      "INVALID_INPUT",
      `Hijri day must be between 1 and 30, got ${String(day)}`,
    );
  }

  const target = hijriDayNumber(year, month, day);
  let probeMs = HIJRI_EPOCH_MS + Math.round(target * MS_PER_DAY);
  let found: Date | null = null;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const probe = new Date(probeMs);
    const parts = hijriPartsOf(probe);
    if (parts.year === year && parts.month === month && parts.day === day) {
      found = probe;
      break;
    }
    const step = Math.round(target - hijriDayNumber(parts.year, parts.month, parts.day));
    if (step === 0) break;
    probeMs += step * MS_PER_DAY;
  }

  if (found === null) {
    for (let offset = -3; offset <= 3 && found === null; offset += 1) {
      const probe = new Date(probeMs + offset * MS_PER_DAY);
      const parts = hijriPartsOf(probe);
      if (parts.year === year && parts.month === month && parts.day === day) found = probe;
    }
  }

  if (found === null) {
    const length = hijriMonthLength(year, month);
    throw new McpToolError(
      "INVALID_INPUT",
      `Hijri date ${String(year)}-${pad2(month)}-${pad2(day)} does not exist: month ${String(month)} ` +
        `of ${String(year)} AH has ${String(length)} days`,
    );
  }

  return found;
}

function gregorianParts(date: Date): CalendarDateParts {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const weekday = date.getUTCDay();
  return {
    year,
    month,
    day,
    iso: `${String(year)}-${pad2(month)}-${pad2(day)}`,
    monthName: `${GREGORIAN_MONTHS_EN[month - 1] ?? ""} / ${GREGORIAN_MONTHS_AR[month - 1] ?? ""}`,
    weekday: `${WEEKDAYS_EN[weekday] ?? ""} / ${WEEKDAYS_AR[weekday] ?? ""}`,
  };
}

function hijriDateParts(parts: HijriParts): HijriConversionResult["hijri"] {
  const monthAr = HIJRI_MONTHS_AR[parts.month - 1] ?? "";
  const monthEn = HIJRI_MONTHS_EN[parts.month - 1] ?? "";
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    iso: `${String(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)}`,
    monthName: `${monthEn} / ${monthAr}`,
    weekday: "",
    formattedAr: `${toEasternDigits(String(parts.day))} ${monthAr} ${toEasternDigits(String(parts.year))} هـ`,
    formattedEn: `${String(parts.day)} ${monthEn} ${String(parts.year)} AH`,
  };
}

/** Convert a Gregorian date (YYYY-MM-DD) to its Umm al-Qura Hijri date. */
export function gregorianToHijri(iso: string): HijriConversionResult {
  const parsed = parseIsoParts(iso, "Gregorian");
  const date = gregorianDate(parsed, iso);
  const hijriParts = hijriPartsOf(date);
  assertHijriRange(hijriParts.year);
  const hijri = hijriDateParts(hijriParts);
  const gregorian = gregorianParts(date);
  hijri.weekday = gregorian.weekday;
  return {
    direction: "gregorian_to_hijri",
    calendar: "islamic-umalqura",
    offline: true,
    gregorian,
    hijri,
  };
}

/** Convert a Hijri date (YYYY-MM-DD, AH) to its Gregorian date. */
export function hijriToGregorian(iso: string): HijriConversionResult {
  const parsed = parseIsoParts(iso, "Hijri");
  const date = hijriToGregorianDate(parsed.year, parsed.month, parsed.day);
  const gregorian = gregorianParts(date);
  const hijri = hijriDateParts(hijriPartsOf(date));
  hijri.weekday = gregorian.weekday;
  return {
    direction: "hijri_to_gregorian",
    calendar: "islamic-umalqura",
    offline: true,
    gregorian,
    hijri,
  };
}

/** Convert a date in either direction. */
export function convertHijriGregorian(
  iso: string,
  direction: HijriDirection,
): HijriConversionResult {
  return direction === "gregorian_to_hijri" ? gregorianToHijri(iso) : hijriToGregorian(iso);
}
