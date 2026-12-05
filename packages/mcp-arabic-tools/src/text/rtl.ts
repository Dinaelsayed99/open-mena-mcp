/**
 * Cleanup for Arabic / right-to-left text coming from forms, scraped pages,
 * copied PDFs and chat exports.
 *
 * Two things break Arabic rendering in practice: invisible bidi control characters
 * pasted along with the text, and punctuation with the wrong spacing. Both are fixed
 * here, and the result reports how mixed the text is so a caller can decide whether to
 * isolate it (U+2067 RLI ... U+2069 PDI) when embedding it in a left-to-right document.
 */

export interface CleanRtlTextOptions {
  /** Remove bidi control characters and zero-width characters. */
  stripInvisible: boolean;
  /** Keep ZWNJ (U+200C) and ZWJ (U+200D), which are meaningful in Persian and emoji. */
  keepJoiners: boolean;
  /** Collapse runs of spaces and trim the result. */
  normalizeSpaces: boolean;
  /** Remove spaces before punctuation and add a space after Arabic punctuation. */
  fixPunctuationSpacing: boolean;
  /** Wrap the result in RLI (U+2067) ... PDI (U+2069) so it renders right-to-left in context. */
  isolate: boolean;
  /** Remove C0/C1 control characters, keeping newline and tab. */
  removeControlChars: boolean;
}

export interface CleanRtlTextResult {
  /** The cleaned text. */
  text: string;
  /** Number of invisible characters removed. */
  removedInvisible: number;
  /** Number of control characters removed. */
  removedControlChars: number;
  /** Number of punctuation spacing fixes applied. */
  fixedPunctuation: number;
  /** Number of Arabic letters in the cleaned text. */
  arabicLetters: number;
  /** Number of Latin letters in the cleaned text. */
  latinLetters: number;
  /** Arabic share of the letters (0 when the text has no letters). */
  arabicRatio: number;
  /** Dominant direction of the cleaned text. */
  direction: "rtl" | "ltr" | "neutral";
  /** True when the text mixes Arabic and Latin letters. */
  mixedDirection: boolean;
  /** True when bidi control characters were present in the input. */
  hadBidiControls: boolean;
}

export const DEFAULT_CLEAN_RTL_OPTIONS: CleanRtlTextOptions = {
  stripInvisible: true,
  keepJoiners: false,
  normalizeSpaces: true,
  fixPunctuationSpacing: true,
  isolate: false,
  removeControlChars: true,
};

const ZWNJ = 0x200c;
const ZWJ = 0x200d;
const RLI = "\u2067";
const PDI = "\u2069";

const BIDI_CONTROLS = new Set<number>([
  0x061c, // ALM
  0x200e, // LRM
  0x200f, // RLM
  0x202a,
  0x202b,
  0x202c,
  0x202d,
  0x202e,
  0x2066,
  0x2067,
  0x2068,
  0x2069,
]);

const INVISIBLE = new Set<number>([
  0x00ad, // soft hyphen
  0x180e, // Mongolian vowel separator
  0x200b, // zero width space
  0x2060, // word joiner
  0xfeff, // zero width no-break space / BOM
]);

const ARABIC_MARKS = new Set(["\u060c", "\u061b", "\u061f"]);
const PUNCTUATION = new Set([
  "\u060c",
  "\u061b",
  "\u061f",
  "\u002e",
  "\u002c",
  "\u003a",
  "\u003b",
  "\u0021",
  "\u003f",
]);

const SPACE_RUN = /[ \t\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/gu;

function isControlChar(codePoint: number): boolean {
  if (codePoint === 0x0a || codePoint === 0x09) return false;
  return codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f);
}

function isArabicLetter(codePoint: number): boolean {
  if (codePoint >= 0x0660 && codePoint <= 0x0669) return false;
  if (codePoint >= 0x06f0 && codePoint <= 0x06f9) return false;
  if (codePoint >= 0x06dd && codePoint <= 0x06ed) return false;
  if (codePoint === 0x060c || codePoint === 0x061b || codePoint === 0x061f) return false;
  if (codePoint >= 0x066a && codePoint <= 0x066d) return false;
  return (
    (codePoint >= 0x0600 && codePoint <= 0x06ff) ||
    (codePoint >= 0x0750 && codePoint <= 0x077f) ||
    (codePoint >= 0x08a0 && codePoint <= 0x08ff) ||
    (codePoint >= 0xfb50 && codePoint <= 0xfdff) ||
    (codePoint >= 0xfe70 && codePoint <= 0xfeff) ||
    (codePoint >= 0x1ee00 && codePoint <= 0x1eeff)
  );
}

function isLatinLetter(codePoint: number): boolean {
  return (
    (codePoint >= 0x0041 && codePoint <= 0x005a) ||
    (codePoint >= 0x0061 && codePoint <= 0x007a) ||
    (codePoint >= 0x00c0 && codePoint <= 0x024f)
  );
}

function isDigit(char: string | undefined): boolean {
  return char !== undefined && /[0-9\u0660-\u0669\u06F0-\u06F9]/u.test(char);
}

interface TextStats {
  arabicLetters: number;
  latinLetters: number;
  arabicRatio: number;
  direction: "rtl" | "ltr" | "neutral";
  mixedDirection: boolean;
}

/** Count Arabic and Latin letters and report the dominant direction. */
export function textStats(text: string): TextStats {
  let arabicLetters = 0;
  let latinLetters = 0;
  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (isArabicLetter(codePoint)) arabicLetters += 1;
    else if (isLatinLetter(codePoint)) latinLetters += 1;
  }
  const letters = arabicLetters + latinLetters;
  const arabicRatio = letters === 0 ? 0 : arabicLetters / letters;
  let direction: TextStats["direction"] = "neutral";
  if (letters > 0) direction = arabicLetters >= latinLetters ? "rtl" : "ltr";
  return {
    arabicLetters,
    latinLetters,
    arabicRatio,
    direction,
    mixedDirection: arabicLetters > 0 && latinLetters > 0,
  };
}

function fixPunctuation(text: string): { text: string; fixed: number } {
  let fixed = 0;
  const chars = Array.from(text);
  const out: string[] = [];

  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] ?? "";
    const previous = chars[index - 1];
    const next = chars[index + 1];
    // A dot or comma between two digits is a decimal separator, not punctuation.
    const numeric = (char === "." || char === ",") && isDigit(previous) && isDigit(next);

    if (!PUNCTUATION.has(char) || numeric) {
      out.push(char);
      continue;
    }

    while (out.length > 0) {
      const last = out[out.length - 1];
      if (last !== " " && last !== "\t") break;
      out.pop();
      fixed += 1;
    }
    out.push(char);

    if (
      ARABIC_MARKS.has(char) &&
      next !== undefined &&
      next !== " " &&
      next !== "\n" &&
      next !== "\t"
    ) {
      out.push(" ");
      fixed += 1;
    }
  }

  return { text: out.join(""), fixed };
}

/** Clean up RTL text: invisible characters, control characters, spacing, punctuation. */
export function cleanRtlText(
  input: string,
  options: Partial<CleanRtlTextOptions> = {},
): CleanRtlTextResult {
  const merged: CleanRtlTextOptions = {
    stripInvisible: options.stripInvisible ?? DEFAULT_CLEAN_RTL_OPTIONS.stripInvisible,
    keepJoiners: options.keepJoiners ?? DEFAULT_CLEAN_RTL_OPTIONS.keepJoiners,
    normalizeSpaces: options.normalizeSpaces ?? DEFAULT_CLEAN_RTL_OPTIONS.normalizeSpaces,
    fixPunctuationSpacing:
      options.fixPunctuationSpacing ?? DEFAULT_CLEAN_RTL_OPTIONS.fixPunctuationSpacing,
    isolate: options.isolate ?? DEFAULT_CLEAN_RTL_OPTIONS.isolate,
    removeControlChars: options.removeControlChars ?? DEFAULT_CLEAN_RTL_OPTIONS.removeControlChars,
  };

  let removedInvisible = 0;
  let removedControlChars = 0;
  let hadBidiControls = false;
  let text = "";

  for (const char of input) {
    const codePoint = char.codePointAt(0) ?? 0;

    if (merged.stripInvisible) {
      if (BIDI_CONTROLS.has(codePoint)) {
        hadBidiControls = true;
        removedInvisible += 1;
        continue;
      }
      if ((codePoint === ZWNJ || codePoint === ZWJ) && merged.keepJoiners) {
        text += char;
        continue;
      }
      if (INVISIBLE.has(codePoint) || codePoint === ZWNJ || codePoint === ZWJ) {
        removedInvisible += 1;
        continue;
      }
    } else if (BIDI_CONTROLS.has(codePoint)) {
      hadBidiControls = true;
    }

    if (merged.removeControlChars && isControlChar(codePoint)) {
      removedControlChars += 1;
      continue;
    }

    text += char;
  }

  let fixedPunctuation = 0;
  if (merged.fixPunctuationSpacing) {
    const result = fixPunctuation(text);
    text = result.text;
    fixedPunctuation = result.fixed;
  }

  if (merged.normalizeSpaces) {
    text = text.replace(SPACE_RUN, " ").trim();
  }

  const stats = textStats(text);
  if (merged.isolate && text.length > 0) {
    text = RLI + text + PDI;
  }

  return {
    text,
    removedInvisible,
    removedControlChars,
    fixedPunctuation,
    arabicLetters: stats.arabicLetters,
    latinLetters: stats.latinLetters,
    arabicRatio: stats.arabicRatio,
    direction: stats.direction,
    mixedDirection: stats.mixedDirection,
    hadBidiControls,
  };
}
