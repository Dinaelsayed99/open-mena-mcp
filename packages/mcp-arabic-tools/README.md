# @open-mena-mcp/arabic-tools

Zero-auth MCP server for Arabic text: normalization, diacritics, numeral systems, Hijri dates and RTL cleanup.

Part of the [open-mena-mcp](https://github.com/Dinaelsayed99/open-mena-mcp) monorepo. Every tool runs locally: no API key, no network call, no rate limit.

## Why this server exists

Arabic text arriving from forms, scraped pages, PDFs and chat exports is messy. The same word shows up with different alef and yaa forms, diacritics are inconsistent, digits come in three numeral systems, and invisible bidi characters break rendering. An LLM asked to "clean up this Arabic text" gets these details wrong in small, hard-to-notice ways. These tools do it deterministically.

## Tools

| Tool                      | What it does                                                                                                                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `normalize_arabic`        | Folds letter variants (آ أ إ ٱ → ا, ى → ي, ة → ه, ؤ/ئ → و/ي), strips tashkeel and tatweel, decomposes presentation forms, collapses whitespace. Returns the text plus a count of every change.                        |
| `strip_diacritics`        | Removes harakat, tanween, shadda, sukun, superscript alef and Quranic annotation signs. Shadda and sukun can be kept.                                                                                                 |
| `convert_numerals`        | Converts digits between Western (0-9), Eastern Arabic-Indic (٠-٩) and Persian (۰-۹), including the Arabic decimal and thousands separators. `from: "auto"` handles mixed text.                                        |
| `convert_hijri_gregorian` | Converts dates both ways with the Umm al-Qura calendar, offline. Returns both dates, Arabic and English month and weekday names, and pre-formatted Hijri strings.                                                     |
| `clean_rtl_text`          | Removes bidi control and zero-width characters, fixes spacing before and after Arabic punctuation, collapses spaces, optionally wraps the result in RLI/PDI isolation marks, and reports the Arabic/Latin letter mix. |

Every input field carries a `.describe()` so MCP clients can show users what each parameter means.

## Examples

Normalize a name for matching:

```json
{ "text": "أحمد" }
```

```json
{
  "text": "احمد",
  "removedDiacritics": 0,
  "replacedLetters": 1,
  "replacedPresentationForms": 0,
  "removedTatweel": 0,
  "removedControlChars": 0,
  "inputLength": 4,
  "outputLength": 4
}
```

Convert a date to Hijri:

```json
{ "date": "2026-12-05", "direction": "gregorian_to_hijri" }
```

```json
{
  "direction": "gregorian_to_hijri",
  "calendar": "islamic-umalqura",
  "offline": true,
  "gregorian": {
    "year": 2026,
    "month": 12,
    "day": 5,
    "iso": "2026-12-05",
    "monthName": "December / ديسمبر",
    "weekday": "Saturday / السبت"
  },
  "hijri": {
    "year": 1448,
    "month": 6,
    "day": 25,
    "iso": "1448-06-25",
    "monthName": "Jumada al-Akhirah / جمادى الآخرة",
    "weekday": "Saturday / السبت",
    "formattedAr": "٢٥ جمادى الآخرة ١٤٤٨ هـ",
    "formattedEn": "25 Jumada al-Akhirah 1448 AH"
  }
}
```

Fix punctuation spacing in a chat message:

```json
{ "text": "مرحبا،كيف حالك؟" }
```

```json
{
  "text": "مرحبا، كيف حالك؟",
  "removedInvisible": 0,
  "removedControlChars": 0,
  "fixedPunctuation": 1,
  "arabicLetters": 12,
  "latinLetters": 0,
  "arabicRatio": 1,
  "direction": "rtl",
  "mixedDirection": false,
  "hadBidiControls": false
}
```

## Run it

First run: the first `npx` run downloads about 93 dependencies and can take a little while; later runs start instantly.

### Claude Desktop

Add this to `claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows: `%APPDATA%\Claude\claude_desktop_config.json`), then restart Claude Desktop:

```json
{
  "mcpServers": {
    "arabic-tools": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/arabic-tools"]
    }
  }
}
```

### Claude Code

```bash
claude mcp add arabic-tools -- npx -y @open-mena-mcp/arabic-tools
```

### From this monorepo

```bash
pnpm install
pnpm --filter @open-mena-mcp/arabic-tools build
node packages/mcp-arabic-tools/dist/bin.js
```

Point a client at that path with the same `mcpServers` block, using `"command": "node"` and `"args": ["/absolute/path/to/packages/mcp-arabic-tools/dist/bin.js"]`.

## Develop

```bash
pnpm --filter @open-mena-mcp/arabic-tools build
pnpm --filter @open-mena-mcp/arabic-tools typecheck
pnpm --filter @open-mena-mcp/arabic-tools lint
pnpm --filter @open-mena-mcp/arabic-tools test
```

The test suite has 58 tests: unit tests for each text module, an MCP protocol handshake over the SDK's in-memory transport, and a real stdio handshake that spawns `dist/bin.js` when a build is present. No test makes a network call.

`LOG_LEVEL=debug` turns on debug logging. Logs go to stderr so stdout stays clean for the stdio transport.

## Notes and limits

- **Umm al-Qura range.** The Hijri calendar is tabulated for 1300-1600 AH. Dates outside that range are rejected with an `INVALID_INPUT` error instead of being approximated, so a caller never gets a plausible but wrong day.
- **ICU data.** Hijri conversion uses `Intl.DateTimeFormat` with `calendar: "islamic-umalqura"`. Node 20 and later ship full ICU, so no extra data is needed.
- **Zero-width joiners.** Persian uses ZWNJ (U+200C) as a real letter separator. `clean_rtl_text` removes it by default and keeps it with `keep_joiners: true`; `normalize_arabic` leaves it alone.
- **Digits are not Arabic letters.** `arabicRatio` and `direction` count letters only, so a numeric string reports a neutral direction.
- **Errors** come back as MCP error results with a code (`INVALID_INPUT`, `INTERNAL`) rather than a thrown exception, so a client can show the message and retry.

## License

MIT
