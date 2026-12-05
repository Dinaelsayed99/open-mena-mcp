/**
 * Arabic diacritic (tashkeel) removal.
 *
 * The ranges below are the Unicode Arabic mark blocks: harakat, tanween, shadda,
 * sukun, superscript alef, and the Quranic annotation signs. Tatweel (kashida) is
 * a letter-stretching glyph rather than a mark, so it has its own option.
 */

export interface StripDiacriticsOptions {
  /** Keep the shadda (U+0651) that marks geminated consonants. */
  keepShadda: boolean;
  /** Keep the sukun (U+0652) that marks a vowelless consonant. */
  keepSukun: boolean;
  /** Remove tatweel / kashida (U+0640) used to stretch a word. */
  removeTatweel: boolean;
  /** Remove Quranic annotation signs (U+06D6..U+06ED) and small high letters. */
  removeQuranicMarks: boolean;
}

export interface StripDiacriticsResult {
  /** Text with the requested marks removed. */
  text: string;
  /** Number of code points removed. */
  removed: number;
  /** Number of code points in the input. */
  inputLength: number;
}

export const DEFAULT_STRIP_DIACRITICS_OPTIONS: StripDiacriticsOptions = {
  keepShadda: false,
  keepSukun: false,
  removeTatweel: true,
  removeQuranicMarks: true,
};

const SHADDA = 0x0651;
const SUKUN = 0x0652;
const TATWEEL = 0x0640;
const HARAKAT_FIRST = 0x064b;
const HARAKAT_LAST = 0x065f;
const SUPERSCRIPT_ALEF = 0x0670;
const QURANIC_FIRST = 0x06d6;
const QURANIC_LAST = 0x06ed;

/** True when the code point is a mark this option set asks to remove. */
export function isArabicMark(codePoint: number, options: StripDiacriticsOptions): boolean {
  if (codePoint === SHADDA) return !options.keepShadda;
  if (codePoint === SUKUN) return !options.keepSukun;
  if (codePoint >= HARAKAT_FIRST && codePoint <= HARAKAT_LAST) return true;
  if (codePoint === SUPERSCRIPT_ALEF) return true;
  if (codePoint === TATWEEL) return options.removeTatweel;
  if (codePoint >= QURANIC_FIRST && codePoint <= QURANIC_LAST) return options.removeQuranicMarks;
  return false;
}

/** Remove Arabic diacritics and (optionally) tatweel from a string. */
export function stripDiacritics(
  input: string,
  options: Partial<StripDiacriticsOptions> = {},
): StripDiacriticsResult {
  const merged: StripDiacriticsOptions = {
    keepShadda: options.keepShadda ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.keepShadda,
    keepSukun: options.keepSukun ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.keepSukun,
    removeTatweel: options.removeTatweel ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.removeTatweel,
    removeQuranicMarks:
      options.removeQuranicMarks ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.removeQuranicMarks,
  };

  let text = "";
  let removed = 0;
  let inputLength = 0;
  for (const char of input) {
    inputLength += 1;
    const codePoint = char.codePointAt(0) ?? 0;
    if (isArabicMark(codePoint, merged)) {
      removed += 1;
      continue;
    }
    text += char;
  }

  return { text, removed, inputLength };
}
