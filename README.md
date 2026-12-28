<!-- DRAFT for owner approval — do not publish as-is until install smoke test passes. -->
# open-mena-mcp

[English](README.md) · [العربية](README.ar.md)

> MCP servers for Arabic text and MENA services — prayer times, payments, and shipping — for Claude Desktop, Claude Code, and any stdio MCP client.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-20+-339933.svg)](https://nodejs.org)
[![CI](https://github.com/Dinaelsayed99/open-mena-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Dinaelsayed99/open-mena-mcp/actions/workflows/ci.yml)

Most MCP servers target US/EU services. **open-mena-mcp** is a small, MIT-licensed
monorepo of [Model Context Protocol](https://modelcontextprotocol.io) servers for
the services people in the Middle East and North Africa use every day. Two servers
need **no API key at all** — try them in under a minute.

## Try it in 60 seconds (no API key)

Requires Node.js 20+. One command per server — nothing to clone or build:

```bash
npx -y @open-mena-mcp/arabic-tools   # Arabic text utilities, fully offline
npx -y @open-mena-mcp/aladhan        # Prayer times, Hijri dates, Qibla
```

These are stdio MCP servers: running one directly just waits for an MCP client.
Add them to your client instead:

**Claude Code**

```bash
claude mcp add arabic-tools -- npx -y @open-mena-mcp/arabic-tools
claude mcp add aladhan -- npx -y @open-mena-mcp/aladhan
```

**Claude Desktop** (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "arabic-tools": { "command": "npx", "args": ["-y", "@open-mena-mcp/arabic-tools"] },
    "aladhan": { "command": "npx", "args": ["-y", "@open-mena-mcp/aladhan"] }
  }
}
```

Restart the client, then ask: *"Normalize this Arabic text: ٱلسَّلَامُ عَلَيْكُمْ"* or
*"What are today's prayer times in Cairo, Egypt?"*

> Install method note: these are TypeScript/Node packages, so `npx` is the
> supported one-command path. There is no Docker image or PyPI/uvx package.

## Servers

| Server | Tools | Auth | What it does |
| --- | --- | --- | --- |
| `@open-mena-mcp/arabic-tools` | 5 | None, offline | Normalize Arabic, strip diacritics, convert numerals (Western/Eastern/Persian), Hijri ↔ Gregorian dates (Umm al-Qura), clean RTL text |
| `@open-mena-mcp/aladhan` | 4 | None | Prayer times by city or coordinates, Hijri ↔ Gregorian conversion, Qibla direction (AlAdhan public API) |
| `@open-mena-mcp/moyasar` | 5 | `MOYASAR_SECRET_KEY` | Fetch/list payments and invoices; create invoices (explicit write action, see warning below) |
| `@open-mena-mcp/bosta` | 4 | `BOSTA_API_KEY` | Track deliveries, search deliveries, list pickup locations, estimate delivery pricing (read-only) |

Plus `@open-mena-mcp/core` (shared errors/rate-limiting/logging/Zod helpers) and
`@open-mena-mcp/cli` (`pnpm new-server <name>` scaffolds a new server).

### Tool list

- **arabic-tools:** `normalize_arabic`, `strip_diacritics`, `convert_numerals`, `convert_hijri_gregorian`, `clean_rtl_text`
- **aladhan:** `get_prayer_times_by_city`, `get_prayer_times_by_coords`, `convert_date_hijri_gregorian`, `get_qibla_direction`
- **moyasar:** `fetch_payment`, `list_payments`, `fetch_invoice`, `list_invoices`, `create_invoice`
- **bosta:** `track_delivery`, `list_deliveries`, `list_pickup_locations`, `calculate_delivery_pricing`

### Authenticated servers

```bash
claude mcp add moyasar -e MOYASAR_SECRET_KEY=sk_test_... -- npx -y @open-mena-mcp/moyasar
claude mcp add bosta -e BOSTA_API_KEY=... -- npx -y @open-mena-mcp/bosta
```

> ⚠️ **`create_invoice` is a write action.** It creates a real Moyasar invoice
> (not a draft), returns a hosted payment URL anyone can pay, and this server
> cannot delete it afterwards. Test vs. live is decided by your key
> (`sk_test_` / `sk_live_`). Every other tool in the monorepo is read-only.

Never commit API keys. Servers start without keys, but their tool calls fail
with `AUTH_MISSING` until the env var is set.

## Recommended: official Islamic content

For Qur'an translations, hadith, and Islamic material, we recommend the official Islamic Content developer portal rather than duplicating their server here: [dev.islamiccontent.org](https://dev.islamiccontent.org/). Content comes from IslamHouse.com, QuranEnc.com, and HadeethEnc.com. Where a text itself is shown, keep its source attribution with it: "Source: QuranEnc.com" with the translation name and version, "Source: HadeethEnc.com" with each hadith, and a link to the material's page for IslamHouse.com content. Texts are shown exactly as published and remain free for the user.

## How it's built

- TypeScript (strict), Zod-validated tool inputs, official `@modelcontextprotocol/sdk`, stdio transport.
- Built against official API documentation only — no invented endpoints.
- Mocked-HTTP tests (vitest) so CI needs no live keys; lint + typecheck + build in CI.
- Read-first: write actions are explicit, narrow, and documented (exactly one today).

## Run from source / contribute

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install && pnpm build && pnpm test
pnpm new-server <name>   # scaffold a new MCP server
```

Wave 1 `good first issue`s spec new MENA servers (Tap Payments, Tabby,
MyFatoorah, Salla, Zid, and more) with verified docs links and acceptance
criteria — those are contributor specs, not shipped servers yet. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md). Never commit secrets or `.env` files.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Dinaelsayed99.
