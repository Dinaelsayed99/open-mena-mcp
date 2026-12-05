/**
 * Numeral system conversion between Western (0-9), Eastern Arabic-Indic (٠-٩)
 * and Persian / Extended Arabic-Indic (۰-۹) digits.
 *
 * Arabic text mixes all three systems, sometimes in the same line, so `from: "auto"`
 * converts whichever digits it finds without needing the caller to detect them.
 */

export type NumeralSystem = "western" | "eastern" | "persian";

export interface ConvertNumeralsOptions {
  /** Source digit system, or "auto" to convert digits from any system. */
  from: NumeralSystem | "auto";
  /** Target digit system. */
  to: NumeralSystem;
  /** Also convert the decimal and thousands separators (U+066B, U+066C). */
  convertSeparators: boolean;
}

export interface ConvertNumeralsResult {
  /** Text with digits rewritten in the target system. */
  text: string;
  /** Number of characters converted. */
  converted: number;
  /** Source system that was applied. */
  from: NumeralSystem | "auto";
  /** Target system that was applied. */
  to: NumeralSystem;
}

const DIGIT_SETS: Record<NumeralSystem, readonly string[]> = {
  western: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
  eastern: [
    "\u0660",
    "\u0661",
    "\u0662",
    "\u0663",
    "\u0664",
    "\u0665",
    "\u0666",
    "\u0667",
    "\u0668",
    "\u0669",
  ],
  persian: [
    "\u06F0",
    "\u06F1",
    "\u06F2",
    "\u06F3",
    "\u06F4",
    "\u06F5",
    "\u06F6",
    "\u06F7",
    "\u06F8",
    "\u06F9",
  ],
};

const ARABIC_DECIMAL_SEPARATOR = "\u066B";
const ARABIC_THOUSANDS_SEPARATOR = "\u066C";
const ANY_DIGIT = /[0-9\u0660-\u0669\u06F0-\u06F9]/u;

function digitMap(from: NumeralSystem | "auto", to: NumeralSystem): Map<string, string> {
  const target = DIGIT_SETS[to];
  const sources: readonly NumeralSystem[] =
    from === "auto" ? ["western", "eastern", "persian"] : [from];
  const map = new Map<string, string>();
  for (const source of sources) {
    const digits = DIGIT_SETS[source];
    for (let index = 0; index < 10; index += 1) {
      const sourceDigit = digits[index];
      const targetDigit = target[index];
      if (sourceDigit === undefined || targetDigit === undefined) continue;
      if (sourceDigit !== targetDigit) map.set(sourceDigit, targetDigit);
    }
  }
  return map;
}

function isDigit(char: string | undefined): boolean {
  return char !== undefined && ANY_DIGIT.test(char);
}

/** Convert the digits of a string to another numeral system. */
export function convertNumerals(
  input: string,
  options: Partial<ConvertNumeralsOptions> = {},
): ConvertNumeralsResult {
  const merged: ConvertNumeralsOptions = {
    from: options.from ?? "auto",
    to: options.to ?? "western",
    convertSeparators: options.convertSeparators ?? true,
  };

  const map = digitMap(merged.from, merged.to);
  const chars = Array.from(input);
  const out: string[] = [];
  let converted = 0;

  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] ?? "";
    const mapped = map.get(char);
    if (mapped !== undefined) {
      out.push(mapped);
      converted += 1;
      continue;
    }

    if (merged.convertSeparators) {
      if (merged.to === "western") {
        if (char === ARABIC_DECIMAL_SEPARATOR) {
          out.push(".");
          converted += 1;
          continue;
        }
        if (char === ARABIC_THOUSANDS_SEPARATOR) {
          out.push(",");
          converted += 1;
          continue;
        }
      } else if (
        (char === "." || char === ",") &&
        isDigit(chars[index - 1]) &&
        isDigit(chars[index + 1])
      ) {
        out.push(char === "." ? ARABIC_DECIMAL_SEPARATOR : ARABIC_THOUSANDS_SEPARATOR);
        converted += 1;
        continue;
      }
    }

    out.push(char);
  }

  return { text: out.join(""), converted, from: merged.from, to: merged.to };
}

/** Convert Western digits to Eastern Arabic-Indic digits. */
export function toEasternDigits(input: string): string {
  return convertNumerals(input, { from: "western", to: "eastern" }).text;
}
