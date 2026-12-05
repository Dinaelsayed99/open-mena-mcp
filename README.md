# open-mena-mcp

> A production-grade open-source monorepo of MCP servers for Arabic utilities and MENA ecosystem services — built for Claude Desktop, Claude Code, and n8n.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![pnpm](https://img.shields.io/badge/pnpm-9+-F69220.svg)](https://pnpm.io)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg)](https://www.typescriptlang.org)
[![Node](https://img.shields.io/badge/Node-20+-339933.svg)](https://nodejs.org)
[![CI](https://github.com/Dinaelsayed99/open-mena-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Dinaelsayed99/open-mena-mcp/actions/workflows/ci.yml)

## What is this?

**open-mena-mcp** is a community monorepo of [Model Context Protocol (MCP)](https://modelcontextprotocol.io) servers covering the services people in the Middle East and North Africa actually use every day — Arabic language utilities, prayer times, payments, and logistics — plus a CLI scaffolder so anyone can add a new server in minutes.

It exists because most MCP servers target US/EU services. MENA developers, businesses, and Arabic-speaking users deserve first-class, verified, production-quality MCP servers for their own ecosystem — with real API docs, real auth, and no hallucinated endpoints.

**Goals:**

- **Real adoption** — servers people install from npm and actually use in Claude Desktop, Claude Code, and n8n.
- **20+ external contributors** — a welcoming, well-documented repo where a first-time contributor can ship a server.
- **Production quality** — strict TypeScript, Zod-validated tool inputs, mocked tests, and CI that runs lint, typecheck, test, and build on every PR.

## Features

- **Verified APIs only** — every server is built against official documentation. No invented endpoints.
- **Zero-auth first** — the first servers need no API keys at all, so anyone can try them in under a minute.
- **Read-first tools** — servers expose safe read operations first; write/payment actions are explicit, narrow, and documented.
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
        AT["packages/mcp-arabic-tools\n@open-mena-mcp/arabic-tools\n(Phase 2 — active)"]
        AL["packages/mcp-aladhan\n@open-mena-mcp/aladhan\n(Phase 2 — active)"]
        MO["packages/mcp-moyasar\n@open-mena-mcp/moyasar\n(Phase 3 — coming soon)"]
        BO["packages/mcp-bosta\n@open-mena-mcp/bosta\n(Phase 3 — coming soon)"]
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

| Package                       | Status                | Description                                                                                                                 |
| ----------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `@open-mena-mcp/core`         | Phase 1               | Shared MCP error handling, rate limiter, structured logger, Zod helpers + unit tests                                        |
| `@open-mena-mcp/cli`          | Phase 1               | `pnpm new-server <name>` interactive scaffolder                                                                             |
| `@open-mena-mcp/arabic-tools` | **Phase 2 — active**  | Arabic utilities (zero-auth): normalize Arabic, strip diacritics, convert numerals, Hijri ↔ Gregorian dates, clean RTL text |
| `@open-mena-mcp/aladhan`      | **Phase 2 — active**  | Prayer times via verified public REST API (zero-auth): times by city/coords, Hijri ↔ Gregorian conversion, Qibla direction  |
| `@open-mena-mcp/moyasar`      | Phase 3 — coming soon | Payments (Moyasar API, HTTP Basic Auth)                                                                                     |
| `@open-mena-mcp/bosta`        | Phase 3 — coming soon | Logistics (Bosta API, API Key auth)                                                                                         |

> **Note:** Phase 3 servers are not published on npm yet. They are marked "coming soon" until their Phase lands. Do not install them yet — see the [Roadmap](#roadmap). Phase 2 servers are approved and land in the repo under `packages/mcp-arabic-tools` and `packages/mcp-aladhan` with the Phase 2 integration; the `npx` install form below works once they are published to npm with the Phase 2 release (npm publish needs Gate 2 human approval) — until then, run them from source as shown in [docs/claude-desktop-setup.md](docs/claude-desktop-setup.md).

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

**Published form (Phase 2 — active):**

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

Add this to your Claude Desktop config (`claude_desktop_config.json`), restart Claude Desktop, and the tools appear in your chat.

**Local-dev / from-source form (works before the npm publish lands, from a checkout that includes the Phase 2 packages):**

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

Build first with `pnpm build`, then point the config at the built `dist/index.js` of the server you want.

## Quickstart — Claude Code

Add the Phase 2 servers to Claude Code with the MCP command:

```bash
# Published form (Phase 2 — active)
claude mcp add arabic-tools -- npx -y @open-mena-mcp/arabic-tools
claude mcp add aladhan -- npx -y @open-mena-mcp/aladhan

# Local-dev form (works before the npm publish lands)
claude mcp add arabic-tools -- node /absolute/path/to/open-mena-mcp/packages/mcp-arabic-tools/dist/index.js
claude mcp add aladhan -- node /absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/index.js
```

Verify with `claude mcp list`. See [docs/claude-desktop-setup.md](docs/claude-desktop-setup.md) for the full guide.

## Quickstart — n8n

n8n integration docs land in Phase 3 (`docs/n8n-integration.md`). The intended flow:

1. Add an **MCP Client** node in n8n.
2. Point it at the server command (same `npx` / `node` command as above).
3. Call the server's tools from your workflow — e.g. Arabic text utilities before a WhatsApp/Salla step, or Bosta shipment tracking inside an order workflow.

Until `docs/n8n-integration.md` lands, use the stdio command form from the Claude Desktop quickstart above.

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

## Contributing

We welcome contributors — especially first-time ones. The 5-minute guide is in [CONTRIBUTING.md](CONTRIBUTING.md): setup, the `new-server` flow, code style, commands, Changesets, and the PR process. Phase 4 ships 25–30 `good first issue` specs (Paymob, Salla, Zid, Aramex, Fawry, and more).

## Roadmap

- **Phase 1 — Foundation (complete):** monorepo foundation, `packages/core`, `packages/cli` scaffolder, GitHub Actions CI + Release, SECURITY.md, CONTRIBUTING.md, README.md, LICENSE, Issue/PR templates. Gate 1 approved 2026-12-05.
- **Phase 2 — Zero-Auth servers (active):** `@open-mena-mcp/arabic-tools` and `@open-mena-mcp/aladhan` (verified public REST API), plus `docs/claude-desktop-setup.md`.
- **Phase 3 — Authenticated servers:** `@open-mena-mcp/moyasar` (payments) and `@open-mena-mcp/bosta` (logistics), plus `docs/n8n-integration.md`.
- **Phase 4 — Community scale:** 25–30 good first issue specs, MCP directory submissions (modelcontextprotocol/servers, awesome-mcp-servers, Smithery, Glama).

## Security

See [SECURITY.md](SECURITY.md) for how to report vulnerabilities. Never commit secrets or `.env` files — CI treats that as a failure.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Dinaelsayed99.
