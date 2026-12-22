# open-mena-mcp

[English](README.md) · [العربية](README.ar.md)

> A production-grade open-source monorepo of MCP servers for Arabic utilities and MENA ecosystem services — built for Claude Desktop, Claude Code, and n8n.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![pnpm](https://img.shields.io/badge/pnpm-9+-F69220.svg)](https://pnpm.io)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg)](https://www.typescriptlang.org)
[![Node](https://img.shields.io/badge/Node-20+-339933.svg)](https://nodejs.org)
[![CI](https://github.com/Dinaelsayed99/open-mena-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Dinaelsayed99/open-mena-mcp/actions/workflows/ci.yml)
[![npm arabic-tools](https://img.shields.io/npm/v/@open-mena-mcp/arabic-tools?label=arabic-tools)](https://www.npmjs.com/package/@open-mena-mcp/arabic-tools)
[![npm downloads arabic-tools](https://img.shields.io/npm/dm/@open-mena-mcp/arabic-tools)](https://www.npmjs.com/package/@open-mena-mcp/arabic-tools)
[![npm aladhan](https://img.shields.io/npm/v/@open-mena-mcp/aladhan?label=aladhan)](https://www.npmjs.com/package/@open-mena-mcp/aladhan)
[![npm downloads aladhan](https://img.shields.io/npm/dm/@open-mena-mcp/aladhan)](https://www.npmjs.com/package/@open-mena-mcp/aladhan)
[![npm moyasar](https://img.shields.io/npm/v/@open-mena-mcp/moyasar?label=moyasar)](https://www.npmjs.com/package/@open-mena-mcp/moyasar)
[![npm downloads moyasar](https://img.shields.io/npm/dm/@open-mena-mcp/moyasar)](https://www.npmjs.com/package/@open-mena-mcp/moyasar)
[![npm bosta](https://img.shields.io/npm/v/@open-mena-mcp/bosta?label=bosta)](https://www.npmjs.com/package/@open-mena-mcp/bosta)
[![npm downloads bosta](https://img.shields.io/npm/dm/@open-mena-mcp/bosta)](https://www.npmjs.com/package/@open-mena-mcp/bosta)

## What is this?

**open-mena-mcp** is a community monorepo of [Model Context Protocol (MCP)](https://modelcontextprotocol.io) servers covering the services people in the Middle East and North Africa actually use every day — Arabic language utilities, prayer times, payments, and logistics — plus a CLI scaffolder so anyone can add a new server in minutes.

It exists because most MCP servers target US/EU services. MENA developers, businesses, and Arabic-speaking users deserve first-class, verified, production-quality MCP servers for their own ecosystem — with real API docs, real auth, and no hallucinated endpoints.

**Four flagship servers, 18 tools, 157 tests — all green:**

| Server                        | Tools | Auth               | What it does                                                                                      |
| ----------------------------- | ----- | ------------------ | ------------------------------------------------------------------------------------------------- |
| `@open-mena-mcp/arabic-tools` | 5     | None               | Normalize Arabic, strip diacritics, convert numerals, Hijri ↔ Gregorian dates, clean RTL text     |
| `@open-mena-mcp/aladhan`      | 4     | None               | Prayer times by city or coordinates, Hijri ↔ Gregorian conversion, Qibla direction                |
| `@open-mena-mcp/moyasar`      | 5     | Moyasar secret key | Fetch/list payments and invoices, create invoices (Moyasar API)                                   |
| `@open-mena-mcp/bosta`        | 4     | Bosta API key      | Track deliveries, search deliveries, list pickup locations, estimate delivery pricing (Bosta API) |

**Goals:**

- **Real adoption** — servers people install from npm and actually use in Claude Desktop, Claude Code, and n8n.
- **20+ external contributors** — a welcoming, well-documented repo where a first-time contributor can ship a server.
- **Production quality** — strict TypeScript, Zod-validated tool inputs, mocked tests, and CI that runs lint, typecheck, test, and build on every PR.

## Features

- **Verified APIs only** — every server is built against official documentation. No invented endpoints.
- **Zero-auth first** — the first two servers need no API keys at all, so anyone can try them in under a minute.
- **Read-first tools** — servers expose safe read operations first; write/payment actions are explicit, narrow, and documented. `create_invoice` is the only write tool in the monorepo, and its description opens with a `WRITE ACTION` warning.
- **One-command scaffolding** — `pnpm new-server <name>` generates a runnable TypeScript MCP server with Zod schemas, a mocked vitest test, and a README.
- **Strict engineering bar** — TypeScript `strict: true` (zero `any`), Zod schemas on every tool input, vitest with mocked HTTP (CI runs clean with no live keys), ESLint + Prettier, Changesets for versioning.
- **Secrets never committed** — `.env` files and credentials are never in the repo; CI fails on secret leaks.

## Architecture

```mermaid
flowchart TD
    subgraph clients["Clients"]
        CD[Claude Desktop]
        CC[Claude Code]
        N8N[n8n]
    end
    subgraph mono["open-mena-mcp (pnpm workspaces)"]
        CORE["packages/core\n@open-mena-mcp/core\nerrors · rate-limiter · logger · Zod helpers"]
        CLI["packages/cli\n@open-mena-mcp/cli\npnpm new-server scaffolder"]
        AT["packages/mcp-arabic-tools\n@open-mena-mcp/arabic-tools\n5 tools · zero-auth"]
        AL["packages/mcp-aladhan\n@open-mena-mcp/aladhan\n4 tools · zero-auth"]
        MO["packages/mcp-moyasar\n@open-mena-mcp/moyasar\n5 tools · Moyasar API"]
        BO["packages/mcp-bosta\n@open-mena-mcp/bosta\n4 tools · Bosta API"]
    end
    CD --> CORE
    CC --> CORE
    N8N --> CORE
    CORE --> AT
    CORE --> AL
    CORE --> MO
    CORE --> BO
    CLI --> AT
    CLI --> AL
    CLI --> MO
    CLI --> BO
```

All servers share `packages/core` for error handling, rate limiting, structured logging, and Zod helpers, and all speak MCP over stdio using the official `@modelcontextprotocol/sdk`.

## Packages

| Package                       | Status     | Description                                                                                                                                                            |
| ----------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@open-mena-mcp/core`         | Phase 1    | Shared MCP error handling, rate limiter, structured logger, Zod helpers + unit tests                                                                                   |
| `@open-mena-mcp/cli`          | Phase 1    | `pnpm new-server <name>` interactive scaffolder                                                                                                                        |
| `@open-mena-mcp/arabic-tools` | **Active** | Arabic utilities (zero-auth): `normalize_arabic`, `strip_diacritics`, `convert_numerals`, `convert_hijri_gregorian`, `clean_rtl_text`                                  |
| `@open-mena-mcp/aladhan`      | **Active** | Prayer times via verified public REST API (zero-auth): `get_prayer_times_by_city`, `get_prayer_times_by_coords`, `convert_date_hijri_gregorian`, `get_qibla_direction` |
| `@open-mena-mcp/moyasar`      | **Active** | Payments (Moyasar API, HTTP Basic Auth): `fetch_payment`, `list_payments`, `fetch_invoice`, `list_invoices`, `create_invoice` (write action — see below)               |
| `@open-mena-mcp/bosta`        | **Active** | Logistics (Bosta API, API Key auth): `track_delivery`, `list_deliveries`, `list_pickup_locations`, `calculate_delivery_pricing`                                        |

> **Published on npm:** all six `@open-mena-mcp/*` packages are live. Install any server with `npx -y @open-mena-mcp/<server>` — no clone needed. Running from source is covered in [docs/claude-desktop-setup.md](docs/claude-desktop-setup.md).

### Recommended: official Islamic content

For Qur'an translations, hadith, and Islamic material, we recommend the official Islamic Content developer portal rather than duplicating their server here: [dev.islamiccontent.org](https://dev.islamiccontent.org/). Content comes from IslamHouse.com, QuranEnc.com, and HadeethEnc.com. Where a text itself is shown, keep its source attribution with it: "Source: QuranEnc.com" with the translation name and version, "Source: HadeethEnc.com" with each hadith, and a link to the material's page for IslamHouse.com content. Texts are shown exactly as published and remain free for the user.

### `@open-mena-mcp/moyasar` — payments

Wraps the [Moyasar API](https://docs.moyasar.com/api/api-introduction) (`https://api.moyasar.com/v1`, HTTP Basic Auth with your secret key as username and an empty password). Set `MOYASAR_SECRET_KEY` in your environment — the server starts without it, but tool calls fail with `AUTH_MISSING` until it is set. Never commit the key.

> ⚠️ **`create_invoice` is a write action.** It creates a real invoice — not a draft or preview — and this server cannot delete it afterwards. The response carries a hosted payment URL anyone can pay. Live vs. sandbox is decided by the key (`sk_test_` / `sk_live_`). Amounts are in the smallest currency unit and must be `>= 100`. See `packages/mcp-moyasar/README.md` for the full warning.

### `@open-mena-mcp/bosta` — logistics

Wraps the [Bosta API v2](https://docs.bosta.co/api/) (`https://app.bosta.co/api/v2`, API key in the `Authorization` header). Set `BOSTA_API_KEY` in your environment — the server starts without it, but tool calls fail with `AUTH_MISSING` until it is set. All four tools are read-only. See `packages/mcp-bosta/README.md` for details.

## Prerequisites

- **Node.js 20+**
- **pnpm 9+** (`corepack enable` or `npm install -g pnpm`)
- Git

## Install

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install
pnpm build
pnpm test
```

Useful commands (run from the repo root):

| Command                  | What it does                               |
| ------------------------ | ------------------------------------------ |
| `pnpm lint`              | ESLint across the workspace                |
| `pnpm typecheck`         | TypeScript type checking                   |
| `pnpm test`              | vitest (mocked HTTP — no live keys needed) |
| `pnpm build`             | Build all packages                         |
| `pnpm new-server <name>` | Scaffold a new MCP server                  |

## Quickstart — Claude Desktop (1 minute)

Full step-by-step guide, including troubleshooting: [docs/claude-desktop-setup.md](docs/claude-desktop-setup.md).

**Install from npm (recommended):**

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
    },
    "moyasar": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/moyasar"],
      "env": {
        "MOYASAR_SECRET_KEY": "sk_test_..."
      }
    },
    "bosta": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/bosta"],
      "env": {
        "BOSTA_API_KEY": "your-bosta-api-key"
      }
    }
  }
}
```

Add this to your Claude Desktop config (`claude_desktop_config.json`), restart Claude Desktop, and the tools appear in your chat. The zero-auth servers (`arabic-tools`, `aladhan`) work with no keys at all; `moyasar` and `bosta` need the env vars above.

**Local-dev / from-source form (works today, from a checkout that includes all four packages):**

```json
{
  "mcpServers": {
    "arabic-tools": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-arabic-tools/dist/bin.js"]
    },
    "aladhan": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/bin.js"]
    },
    "moyasar": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-moyasar/dist/bin.js"],
      "env": {
        "MOYASAR_SECRET_KEY": "sk_test_..."
      }
    },
    "bosta": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-bosta/dist/bin.js"],
      "env": {
        "BOSTA_API_KEY": "your-bosta-api-key"
      }
    }
  }
}
```

Build first with `pnpm build`, then point the config at the built `dist/bin.js` of the server you want.

## Quickstart — Claude Code

Add the servers to Claude Code with the MCP command:

```bash
# Install from npm
claude mcp add arabic-tools -- npx -y @open-mena-mcp/arabic-tools
claude mcp add aladhan -- npx -y @open-mena-mcp/aladhan
claude mcp add moyasar -e MOYASAR_SECRET_KEY=sk_test_... -- npx -y @open-mena-mcp/moyasar
claude mcp add bosta -e BOSTA_API_KEY=... -- npx -y @open-mena-mcp/bosta

# Local-dev form (works today)
claude mcp add arabic-tools -- node /absolute/path/to/open-mena-mcp/packages/mcp-arabic-tools/dist/bin.js
claude mcp add aladhan -- node /absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/bin.js
claude mcp add moyasar -e MOYASAR_SECRET_KEY=sk_test_... -- node /absolute/path/to/open-mena-mcp/packages/mcp-moyasar/dist/bin.js
claude mcp add bosta -e BOSTA_API_KEY=... -- node /absolute/path/to/open-mena-mcp/packages/mcp-bosta/dist/bin.js
```

Verify with `claude mcp list`. See [docs/claude-desktop-setup.md](docs/claude-desktop-setup.md) for the full guide.

## Quickstart — n8n

Full guide: [docs/n8n-integration.md](docs/n8n-integration.md).

1. Add an **MCP Client** node in n8n.
2. Point it at the server command (same `npx` / `node` command as above).
3. Call the server's tools from your workflow.

Two ready-made MENA workflow blueprints are in the guide: **Bosta shipment tracking + Arabic text cleanup** (track a delivery, normalize the customer message, reply in clean Arabic) and **Moyasar payment status + invoice follow-up** (check a payment, fetch the invoice, follow up — with the `create_invoice` safety gate called out). API keys stay in n8n credentials, never in the workflow JSON.

## Scaffold a new server

```bash
pnpm new-server <name>
```

The interactive scaffolder asks a few questions, then generates a runnable TypeScript MCP server with:

- `src/index.ts` — stdio server boilerplate using `@open-mena-mcp/core`
- Zod schemas on every tool input
- A vitest mock test (no live keys needed)
- A `README.md` with install + config snippets

Then run `pnpm install`, `pnpm build`, and `pnpm test` from the new package, and open a PR. See [CONTRIBUTING.md](CONTRIBUTING.md) for the full flow.

## Contribute in 15 Minutes

New here? You can ship something real in one sitting:

| Minute | Do this                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–3    | **Clone and verify:** `git clone https://github.com/Dinaelsayed99/open-mena-mcp.git && cd open-mena-mcp && pnpm install && pnpm build && pnpm test` — all green means your setup works.                                                                                                                                                                                                                                                                                                               |
| 3–8    | **Pick a starter task:** open the Issues tab and filter by `good first issue`. Wave 1 has 12 contributor-ready issues: 8 new MENA servers (Tap Payments, Tabby, MyFatoorah, Salla, Zid, Al Quran Cloud, Bahrain Open Data, Qatar Open Data) and 4 enhancements/docs tasks across the flagship servers (`compare_arabic_strings`, AlAdhan method/school, Bosta cities/zones, Arabic README). Each spec lists the verified official docs link, auth method, 3–5 starter tools, and acceptance criteria. |
| 8–12   | **Scaffold:** `pnpm new-server <name>` — you get a runnable server with Zod schemas, a mocked test, and a README. Build your 3–5 read-first tools against the official API docs linked in the issue. No hallucinated endpoints, ever.                                                                                                                                                                                                                                                                 |
| 12–15  | **Verify and open a PR:** `pnpm lint && pnpm typecheck && pnpm test` from your package, then open a PR using the template. CI runs the same checks; a maintainer reviews within days.                                                                                                                                                                                                                                                                                                                 |

No MENA API experience needed — the issue spec hands you the docs. First-time contributors are especially welcome: say so in your PR and a maintainer will help you through review.

## Contributing

We welcome contributors — especially first-time ones. The 5-minute guide is in [CONTRIBUTING.md](CONTRIBUTING.md): setup, the `new-server` flow, code style, commands, Changesets, and the PR process. Wave 1 is live: 12 open `good first issue`s (Tap Payments, Tabby, MyFatoorah, Salla, Zid, and more), with more waves to follow.

## Roadmap

- **Phase 1 — Foundation (complete):** monorepo foundation, `packages/core`, `packages/cli` scaffolder, GitHub Actions CI + Release, SECURITY.md, CONTRIBUTING.md, README.md, LICENSE, Issue/PR templates. Gate 1 approved 2026-12-05.
- **Phase 2 — Zero-Auth servers (complete):** `@open-mena-mcp/arabic-tools` (5 tools, 58 tests) and `@open-mena-mcp/aladhan` (4 tools, 16 tests), plus `docs/claude-desktop-setup.md`. Merged to main, CI green.
- **Phase 3 — Authenticated servers (complete, approved):** `@open-mena-mcp/moyasar` (5 tools, 27 tests) and `@open-mena-mcp/bosta` (4 tools, 32 tests), plus `docs/n8n-integration.md`. Published to npm as 0.1.x.
- **Phase 4 — Community scale (in progress):** 0.1.x published to npm, 12 Wave 1 good first issues open, MCP directory submissions (MCP Registry, awesome-mcp-servers, Smithery, Glama) next.

## Security

See [SECURITY.md](SECURITY.md) for how to report vulnerabilities. Never commit secrets or `.env` files — CI treats that as a failure.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Dinaelsayed99.
