# Claude Desktop Setup — open-mena-mcp

> Connect the Phase 2 open-mena-mcp servers to **Claude Desktop** (and **Claude Code**) in about a minute. No API keys needed — both Phase 2 servers are zero-auth.

**Servers covered**

| Server       | Package                       | What it does                                                                                                                                                 |
| ------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| arabic-tools | `@open-mena-mcp/arabic-tools` | Arabic text utilities: normalize Arabic, strip diacritics, convert numerals (Western / Eastern / Persian), convert Hijri ↔ Gregorian dates, clean RTL text   |
| aladhan      | `@open-mena-mcp/aladhan`      | Prayer times by city or coordinates, Hijri ↔ Gregorian date conversion, Qibla direction — via the verified Aladhan public API (`https://api.aladhan.com/v1`) |

**Status:** Phase 2 is active — Gate 1 approved 2026-12-05, and both servers were approved by Gemini Manager (TSK-006/TSK-007). They land in the repo under `packages/mcp-arabic-tools` and `packages/mcp-aladhan` with the Phase 2 integration. The `npx` form below works once the packages are published to npm with the Phase 2 release (npm publish needs Gate 2 human approval); until then, use the [from-source form](#option-b-run-from-source) from a checkout that includes the Phase 2 packages.

## Prerequisites

- **Claude Desktop** installed (macOS or Windows). Download it from <https://claude.com/download> if you don't have it yet.
- **Node.js 20+** — the servers run on Node. Check with `node --version`. If you don't have Node, install it from <https://nodejs.org> (LTS) first.
- No API keys, accounts, or sign-ups are needed for either server.

## Option A — Install from npm (recommended)

### 1. Open your Claude Desktop config file

- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

If the file doesn't exist yet, create it. If it already has other servers in it, merge the entries below into the existing `"mcpServers"` object instead of replacing the whole file.

### 2. Paste this config

```json
{
  "mcpServers": {
    "arabic-tools": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/arabic-tools"]
    },
    "aladhan": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/aladhan"]
    }
  }
}
```

To install only one server, keep just its entry.

### 3. Restart Claude Desktop

Fully quit Claude Desktop (not just close the window) and reopen it. The new tools appear in the tools list of a new chat — look for `normalize_arabic`, `strip_diacritics`, `convert_numerals`, `convert_hijri_gregorian`, `clean_rtl_text`, `get_prayer_times_by_city`, `get_prayer_times_by_coords`, `convert_date_hijri_gregorian`, and `get_qibla_direction`.

### 4. Try it

- _"Normalize this Arabic text: …"_
- _"What are today's prayer times in Cairo?"_
- _"Which direction is the Qibla from London?"_
- _"Convert 15 Ramadan 1447 to the Gregorian date."_

## Option B — Run from source

Use this until the npm packages are published, or if you want to run a local checkout that includes the Phase 2 packages.

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install
pnpm build
```

Then point the config at the built servers (replace `/absolute/path/to/open-mena-mcp` with your real checkout path):

```json
{
  "mcpServers": {
    "arabic-tools": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-arabic-tools/dist/index.js"]
    },
    "aladhan": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/index.js"]
    }
  }
}
```

Rebuild with `pnpm build` after pulling updates, then restart Claude Desktop.

## Claude Code

Add either server with one command (no config file editing):

```bash
# Published form (Phase 2 release)
claude mcp add arabic-tools -- npx -y @open-mena-mcp/arabic-tools
claude mcp add aladhan -- npx -y @open-mena-mcp/aladhan

# From-source form (works before npm publish)
claude mcp add arabic-tools -- node /absolute/path/to/open-mena-mcp/packages/mcp-arabic-tools/dist/index.js
claude mcp add aladhan -- node /absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/index.js
```

Verify with:

```bash
claude mcp list
```

Remove a server with `claude mcp remove <name>`.

## Tools reference

### `@open-mena-mcp/arabic-tools` (zero-auth, fully offline)

| Tool                      | What it does                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `normalize_arabic`        | Normalize Arabic text (alef/hamza forms, alef maksura, teh marbuta, tatweel)           |
| `strip_diacritics`        | Remove Arabic diacritics (tashkeel) from text                                          |
| `convert_numerals`        | Convert numerals between Western (0-9), Eastern Arabic (٠-٩), and Persian (۰-۹) digits |
| `convert_hijri_gregorian` | Convert dates between Hijri and Gregorian calendars (offline, `Intl` islamic-umalqura) |
| `clean_rtl_text`          | Clean RTL text — strip stray direction marks and normalize whitespace                  |

### `@open-mena-mcp/aladhan` (zero-auth, public API)

| Tool                           | What it does                                                  |
| ------------------------------ | ------------------------------------------------------------- |
| `get_prayer_times_by_city`     | Prayer times for a city and country                           |
| `get_prayer_times_by_coords`   | Prayer times for latitude/longitude coordinates               |
| `convert_date_hijri_gregorian` | Convert a date between Hijri and Gregorian calendars          |
| `get_qibla_direction`          | Qibla direction (degrees from North) for a latitude/longitude |

All Aladhan calls go to the official public API at `https://api.aladhan.com/v1` — see <https://aladhan.com/prayer-times-api>, <https://aladhan.com/qibla-api>, <https://aladhan.com/islamic-calendar-api>, and <https://aladhan.com/calculation-methods>. No API key is required.

## Troubleshooting

| Symptom                                              | Fix                                                                                                                                                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Servers don't appear after restart                   | Make sure Claude Desktop was **fully quit** (check the menu bar / system tray), not just window-closed. Then reopen it.                                                                                |
| `npx` reports the package was not found              | The Phase 2 npm publish hasn't landed yet — use [Option B (from source)](#option-b-run-from-source) until it does.                                                                                     |
| `node: command not found` / `npx: command not found` | Node.js isn't installed or isn't on your PATH. Install Node 20+ from <https://nodejs.org> and restart your terminal, then restart Claude Desktop.                                                      |
| Config file has a JSON error                         | Validate the file at <https://jsonlint.com> — a missing comma or trailing comma is the usual culprit. The file must be valid JSON.                                                                     |
| "Server disconnected" / tools time out               | For the from-source form, make sure you ran `pnpm build` and the `dist/index.js` path in your config matches your checkout. Rebuild and restart Claude Desktop.                                        |
| Prayer times look wrong for my city                  | Pass the city **and** country (e.g. city `Cairo`, country `Egypt`), or use coordinates. Calculation method defaults follow the Aladhan API; see <https://aladhan.com/calculation-methods>.             |
| Tools work in Claude Desktop but not Claude Code     | Run `claude mcp list` to confirm the server is registered, and `claude mcp get <name>` to inspect its command. Re-add it with the exact command above if it differs.                                   |
| Still stuck                                          | Open an issue at <https://github.com/Dinaelsayed99/open-mena-mcp/issues> with your OS, Node version (`node --version`), and the config entry you used (never paste secrets — these servers need none). |

## See also

- Main README: [README.md](../README.md) — project overview, roadmap, contributing.
- Server READMEs: [`packages/mcp-arabic-tools/README.md`](../packages/mcp-arabic-tools/README.md), [`packages/mcp-aladhan/README.md`](../packages/mcp-aladhan/README.md).
- Contributing: [CONTRIBUTING.md](../CONTRIBUTING.md).
