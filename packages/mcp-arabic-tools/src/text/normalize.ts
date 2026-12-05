/**
 * Arabic text normalization.
 *
 * Folding the letter variants that Arabic writers use interchangeably is what makes
 * search, deduplication and keyword matching work on real-world Arabic text. Every
 * step is optional so callers can keep the parts they need (for example a Quranic
 * pipeline keeps diacritics).
 */

import { stripDiacritics } from "./diacritics.js";

export interface NormalizeArabicOptions {
  /** Remove tashkeel (harakat, tanween, shadda, sukun) before folding letters. */
  stripDiacritics: boolean;
  /** Fold all alef variants (آ أ إ ٱ ٲ ٳ) to a bare alef (ا). */
  unifyAlef: boolean;
  /** Fold alef maqsura (ى) to yaa (ي). */
  unifyYaa: boolean;
  /** Fold hamza carriers: ؤ to و and ئ to ي. */
  unifyHamza: boolean;
  /** Fold taa marbuta (ة) to haa (ه). */
  unifyTaaMarbuta: boolean;
  /** Remove tatweel / kashida (U+0640). */
  removeTatweel: boolean;
  /** Decompose Arabic presentation forms (U+FB50..U+FDFF, U+FE70..U+FEFF) to base letters. */
  decomposePresentationForms: boolean;
  /** Remove C0/C1 control characters, keeping newline and tab. */
  removeControlChars: boolean;
  /** Collapse runs of spaces (including non-breaking and Unicode spaces) to one space. */
  collapseWhitespace: boolean;
}

export interface NormalizeArabicResult {
  /** The normalized text. */
  text: string;
  /** Number of diacritic code points removed. */
  removedDiacritics: number;
  /** Number of letter variants folded to their base letter. */
  replacedLetters: number;
  /** Number of presentation-form characters decomposed. */
  replacedPresentationForms: number;
  /** Number of tatweel characters removed. */
  removedTatweel: number;
  /** Number of control characters removed. */
  removedControlChars: number;
  /** Code points in the input. */
  inputLength: number;
  /** Code points in the output. */
  outputLength: number;
}

export const DEFAULT_NORMALIZE_OPTIONS: NormalizeArabicOptions = {
  stripDiacritics: true,
  unifyAlef: true,
  unifyYaa: true,
  unifyHamza: true,
  unifyTaaMarbuta: true,
  removeTatweel: true,
  decomposePresentationForms: true,
  removeControlChars: true,
  collapseWhitespace: true,
};

const ALEF = "\u0627";
const YAA = "\u064A";
const HAA = "\u0647";
const WAW = "\u0648";
const TATWEEL_CHAR = "\u0640";

const ALEF_VARIANTS = ["\u0622", "\u0623", "\u0625", "\u0671", "\u0672", "\u0673"];
const YAA_VARIANTS = ["\u0649"];
const HAMZA_CARRIERS: ReadonlyMap<string, string> = new Map([
  ["\u0624", WAW],
  ["\u0626", YAA],
]);
const TAA_MARBUTA = "\u0629";

const PRESENTATION_FORM = /[\uFB50-\uFDFF\uFE70-\uFEFF]/u;
const SPACE_RUN = /[ \t\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/gu;

function isControlChar(codePoint: number): boolean {
  if (codePoint === 0x0a || codePoint === 0x09) return false;
  return codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f);
}

interface LetterMap {
  readonly map: ReadonlyMap<string, string>;
}

function buildLetterMap(options: NormalizeArabicOptions): LetterMap {
  const map = new Map<string, string>();
  if (options.unifyAlef) {
    for (const variant of ALEF_VARIANTS) map.set(variant, ALEF);
  }
  if (options.unifyYaa) {
    for (const variant of YAA_VARIANTS) map.set(variant, YAA);
  }
  if (options.unifyHamza) {
    for (const [from, to] of HAMZA_CARRIERS) map.set(from, to);
  }
  if (options.unifyTaaMarbuta) map.set(TAA_MARBUTA, HAA);
  return { map };
}

/** Normalize Arabic text: fold letter variants and clean up marks and spacing. */
export function normalizeArabic(
  input: string,
  options: Partial<NormalizeArabicOptions> = {},
): NormalizeArabicResult {
  const merged: NormalizeArabicOptions = {
    stripDiacritics: options.stripDiacritics ?? DEFAULT_NORMALIZE_OPTIONS.stripDiacritics,
    unifyAlef: options.unifyAlef ?? DEFAULT_NORMALIZE_OPTIONS.unifyAlef,
    unifyYaa: options.unifyYaa ?? DEFAULT_NORMALIZE_OPTIONS.unifyYaa,
    unifyHamza: options.unifyHamza ?? DEFAULT_NORMALIZE_OPTIONS.unifyHamza,
    unifyTaaMarbuta: options.unifyTaaMarbuta ?? DEFAULT_NORMALIZE_OPTIONS.unifyTaaMarbuta,
    removeTatweel: options.removeTatweel ?? DEFAULT_NORMALIZE_OPTIONS.removeTatweel,
    decomposePresentationForms:
      options.decomposePresentationForms ?? DEFAULT_NORMALIZE_OPTIONS.decomposePresentationForms,
    removeControlChars: options.removeControlChars ?? DEFAULT_NORMALIZE_OPTIONS.removeControlChars,
    collapseWhitespace: options.collapseWhitespace ?? DEFAULT_NORMALIZE_OPTIONS.collapseWhitespace,
  };

  let text = input;
  let removedDiacritics = 0;
  let replacedLetters = 0;
  let replacedPresentationForms = 0;
  let removedTatweel = 0;
  let removedControlChars = 0;
  const inputLength = Array.from(text).length;

  if (merged.decomposePresentationForms) {
    let next = "";
    for (const char of text) {
      if (PRESENTATION_FORM.test(char)) {
        const decomposed = char.normalize("NFKC");
        if (decomposed !== char) replacedPresentationForms += 1;
        next += decomposed;
      } else {
        next += char;
      }
    }
    text = next;
  }

  if (merged.stripDiacritics) {
    const stripped = stripDiacritics(text, { removeTatweel: false });
    removedDiacritics = stripped.removed;
    text = stripped.text;
  }

  const { map } = buildLetterMap(merged);
  let folded = "";
  for (const char of text) {
    const replacement = map.get(char);
    if (replacement === undefined) {
      folded += char;
    } else {
      folded += replacement;
      replacedLetters += 1;
    }
  }
  text = folded;

  if (merged.removeTatweel && text.includes(TATWEEL_CHAR)) {
    let next = "";
    for (const char of text) {
      if (char === TATWEEL_CHAR) {
        removedTatweel += 1;
        continue;
      }
      next += char;
    }
    text = next;
  }

  if (merged.removeControlChars) {
    let next = "";
    for (const char of text) {
      const codePoint = char.codePointAt(0) ?? 0;
      if (isControlChar(codePoint)) {
        removedControlChars += 1;
        continue;
      }
      next += char;
    }
    text = next;
  }

  if (merged.collapseWhitespace) {
    text = text.replace(SPACE_RUN, " ").trim();
  }

  return {
    text,
    removedDiacritics,
    replacedLetters,
    replacedPresentationForms,
    removedTatweel,
    removedControlChars,
    inputLength,
    outputLength: Array.from(text).length,
  };
}
