/**
 * Tool registration for @open-mena-mcp/arabic-tools.
 *
 * Five zero-auth, offline tools. Nothing here makes a network call: the Arabic text
 * rules are local and the Hijri calendar comes from the runtime's ICU data.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { DEFAULT_STRIP_DIACRITICS_OPTIONS, stripDiacritics } from "./text/diacritics.js";
import { convertHijriGregorian } from "./text/hijri.js";
import { DEFAULT_NORMALIZE_OPTIONS, normalizeArabic } from "./text/normalize.js";
import { convertNumerals } from "./text/numerals.js";
import { DEFAULT_CLEAN_RTL_OPTIONS, cleanRtlText } from "./text/rtl.js";
import { defineTool } from "./toolkit.js";

export const SERVER_NAME = "@open-mena-mcp/arabic-tools";
export const SERVER_VERSION = "0.1.1";

export const SERVER_INSTRUCTIONS =
  "Arabic text utilities for MENA workflows: normalize_arabic folds letter variants for " +
  "search and matching, strip_diacritics removes tashkeel, convert_numerals moves digits " +
  "between Western, Eastern Arabic-Indic and Persian systems, convert_hijri_gregorian " +
  "converts dates offline with the Umm al-Qura calendar, and clean_rtl_text fixes bidi " +
  "marks and punctuation spacing. All five tools are offline and need no API key.";

const numeralSystemSchema = z
  .enum(["western", "eastern", "persian"])
  .describe(
    "Numeral system: 'western' is 0-9, 'eastern' is Arabic-Indic ٠-٩ (Egypt, Gulf), 'persian' is ۰-۹ (Iran).",
  );

export const normalizeArabicSchema = z.object({
  text: z.string().min(1).describe("The Arabic text to normalize."),
  strip_diacritics: z
    .boolean()
    .optional()
    .describe(
      "Remove tashkeel (harakat, tanween, shadda, sukun) before folding letters. Default true.",
    ),
  unify_alef: z
    .boolean()
    .optional()
    .describe("Fold the alef variants آ أ إ ٱ to a bare alef ا. Default true."),
  unify_yaa: z.boolean().optional().describe("Fold alef maqsura ى to yaa ي. Default true."),
  unify_hamza: z
    .boolean()
    .optional()
    .describe("Fold the hamza carriers ؤ to و and ئ to ي. Default true."),
  unify_taa_marbuta: z.boolean().optional().describe("Fold taa marbuta ة to haa ه. Default true."),
  remove_tatweel: z
    .boolean()
    .optional()
    .describe("Remove tatweel / kashida (U+0640) used to stretch a word. Default true."),
  decompose_presentation_forms: z
    .boolean()
    .optional()
    .describe(
      "Decompose Arabic presentation forms (U+FB50..U+FEFF, common in PDF and legacy encodings) to base letters. Default true.",
    ),
  remove_control_chars: z
    .boolean()
    .optional()
    .describe("Remove C0/C1 control characters, keeping newline and tab. Default true."),
  collapse_whitespace: z
    .boolean()
    .optional()
    .describe(
      "Collapse runs of spaces (including non-breaking spaces) to one space and trim. Default true.",
    ),
});

export const stripDiacriticsSchema = z.object({
  text: z.string().min(1).describe("The Arabic text whose diacritics should be removed."),
  keep_shadda: z
    .boolean()
    .optional()
    .describe("Keep the shadda (U+0651) that marks a doubled consonant. Default false."),
  keep_sukun: z
    .boolean()
    .optional()
    .describe("Keep the sukun (U+0652) that marks a vowelless consonant. Default false."),
  remove_tatweel: z
    .boolean()
    .optional()
    .describe("Also remove tatweel / kashida (U+0640). Default true."),
  remove_quranic_marks: z
    .boolean()
    .optional()
    .describe("Remove Quranic annotation signs (U+06D6..U+06ED). Default true."),
});

export const convertNumeralsSchema = z.object({
  text: z
    .string()
    .min(1)
    .describe("Text whose digits should be converted. Non-digit characters are left untouched."),
  from: z
    .union([numeralSystemSchema, z.literal("auto")])
    .optional()
    .describe(
      "Source digit system, or 'auto' to convert digits from all three systems. Default 'auto'.",
    ),
  to: numeralSystemSchema.describe("Target digit system."),
  convert_separators: z
    .boolean()
    .optional()
    .describe(
      "Also convert the Arabic decimal separator U+066B and thousands separator U+066C to and from '.' and ','. Default true.",
    ),
});

export const convertHijriGregorianSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/u, "Expected YYYY-MM-DD")
    .describe(
      "Date in YYYY-MM-DD format: Gregorian when direction is 'gregorian_to_hijri', Hijri (AH) when direction is 'hijri_to_gregorian'.",
    ),
  direction: z.enum(["gregorian_to_hijri", "hijri_to_gregorian"]).describe("Which way to convert."),
});

export const cleanRtlTextSchema = z.object({
  text: z.string().min(1).describe("The right-to-left text to clean up."),
  strip_invisible: z
    .boolean()
    .optional()
    .describe(
      "Remove bidi control characters (RLM, LRM, ALM, RLE/PDF, RLI/PDI) and zero-width characters. Default true.",
    ),
  keep_joiners: z
    .boolean()
    .optional()
    .describe(
      "Keep ZWNJ (U+200C) and ZWJ (U+200D), which are meaningful in Persian and emoji. Default false.",
    ),
  normalize_spaces: z
    .boolean()
    .optional()
    .describe("Collapse runs of spaces and trim the result. Default true."),
  fix_punctuation_spacing: z
    .boolean()
    .optional()
    .describe(
      "Remove spaces before punctuation and add a space after Arabic punctuation (، ؛ ؟). Default true.",
    ),
  isolate: z
    .boolean()
    .optional()
    .describe(
      "Wrap the result in RLI (U+2067) and PDI (U+2069) so it renders right-to-left inside a left-to-right document. Default false.",
    ),
  remove_control_chars: z
    .boolean()
    .optional()
    .describe("Remove C0/C1 control characters, keeping newline and tab. Default true."),
});

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

export function createServer(): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    "normalize_arabic",
    {
      title: "Normalize Arabic text",
      description:
        "Fold Arabic letter variants (آ أ إ ٱ -> ا, ى -> ي, ة -> ه, ؤ/ئ -> و/ي) and clean marks, tatweel, presentation forms and spacing. Use this to make Arabic text comparable for search, deduplication and keyword matching. Returns the normalized text with a count of each change.",
      inputSchema: normalizeArabicSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(normalizeArabicSchema, (input) =>
      normalizeArabic(input.text, {
        stripDiacritics: input.strip_diacritics ?? DEFAULT_NORMALIZE_OPTIONS.stripDiacritics,
        unifyAlef: input.unify_alef ?? DEFAULT_NORMALIZE_OPTIONS.unifyAlef,
        unifyYaa: input.unify_yaa ?? DEFAULT_NORMALIZE_OPTIONS.unifyYaa,
        unifyHamza: input.unify_hamza ?? DEFAULT_NORMALIZE_OPTIONS.unifyHamza,
        unifyTaaMarbuta: input.unify_taa_marbuta ?? DEFAULT_NORMALIZE_OPTIONS.unifyTaaMarbuta,
        removeTatweel: input.remove_tatweel ?? DEFAULT_NORMALIZE_OPTIONS.removeTatweel,
        decomposePresentationForms:
          input.decompose_presentation_forms ??
          DEFAULT_NORMALIZE_OPTIONS.decomposePresentationForms,
        removeControlChars:
          input.remove_control_chars ?? DEFAULT_NORMALIZE_OPTIONS.removeControlChars,
        collapseWhitespace:
          input.collapse_whitespace ?? DEFAULT_NORMALIZE_OPTIONS.collapseWhitespace,
      }),
    ),
  );

  server.registerTool(
    "strip_diacritics",
    {
      title: "Strip Arabic diacritics",
      description:
        "Remove Arabic diacritics (harakat, tanween, shadda, sukun, superscript alef, Quranic annotation signs) and optionally tatweel. Use this when you want the bare consonants, for example before indexing text or comparing two spellings. Shadda and sukun can be kept.",
      inputSchema: stripDiacriticsSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(stripDiacriticsSchema, (input) =>
      stripDiacritics(input.text, {
        keepShadda: input.keep_shadda ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.keepShadda,
        keepSukun: input.keep_sukun ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.keepSukun,
        removeTatweel: input.remove_tatweel ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.removeTatweel,
        removeQuranicMarks:
          input.remove_quranic_marks ?? DEFAULT_STRIP_DIACRITICS_OPTIONS.removeQuranicMarks,
      }),
    ),
  );

  server.registerTool(
    "convert_numerals",
    {
      title: "Convert numeral systems",
      description:
        "Convert digits between Western (0-9), Eastern Arabic-Indic (٠-٩) and Persian (۰-۹), and convert the Arabic decimal and thousands separators. Use 'from: auto' when a document mixes systems. Returns the converted text and how many characters changed.",
      inputSchema: convertNumeralsSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(convertNumeralsSchema, (input) =>
      convertNumerals(input.text, {
        from: input.from ?? "auto",
        to: input.to,
        convertSeparators: input.convert_separators ?? true,
      }),
    ),
  );

  server.registerTool(
    "convert_hijri_gregorian",
    {
      title: "Convert Hijri and Gregorian dates",
      description:
        "Convert a date between the Gregorian calendar and the Umm al-Qura Hijri calendar, offline, with no API key. Returns both dates, month and weekday names in Arabic and English, and pre-formatted Hijri strings. The tabulated Umm al-Qura range is 1300-1600 AH; dates outside it are rejected rather than approximated.",
      inputSchema: convertHijriGregorianSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(convertHijriGregorianSchema, (input) =>
      convertHijriGregorian(input.date, input.direction),
    ),
  );

  server.registerTool(
    "clean_rtl_text",
    {
      title: "Clean RTL text",
      description:
        "Clean Arabic text copied from forms, web pages, PDFs or chat: remove invisible bidi control and zero-width characters, fix spacing before and after Arabic punctuation, normalize spaces, and optionally wrap the result in RLI/PDI isolation marks. Reports the Arabic/Latin letter counts and the dominant direction so mixed text is visible.",
      inputSchema: cleanRtlTextSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(cleanRtlTextSchema, (input) =>
      cleanRtlText(input.text, {
        stripInvisible: input.strip_invisible ?? DEFAULT_CLEAN_RTL_OPTIONS.stripInvisible,
        keepJoiners: input.keep_joiners ?? DEFAULT_CLEAN_RTL_OPTIONS.keepJoiners,
        normalizeSpaces: input.normalize_spaces ?? DEFAULT_CLEAN_RTL_OPTIONS.normalizeSpaces,
        fixPunctuationSpacing:
          input.fix_punctuation_spacing ?? DEFAULT_CLEAN_RTL_OPTIONS.fixPunctuationSpacing,
        isolate: input.isolate ?? DEFAULT_CLEAN_RTL_OPTIONS.isolate,
        removeControlChars:
          input.remove_control_chars ?? DEFAULT_CLEAN_RTL_OPTIONS.removeControlChars,
      }),
    ),
  );

  return server;
}
