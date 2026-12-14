# Contributing to open-mena-mcp

Welcome! This guide gets you from zero to a merged pull request in about 5 minutes of reading. We especially welcome first-time contributors — Wave 1 ships 12 `good first issue` specs for exactly that.

## Quick setup

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install
pnpm build
pnpm test
```

Prerequisites: **Node.js 20+** and **pnpm 9+**.

## Before you start

- **Check the issues first.** Look for an open issue describing the work — especially `good first issue` labels. If none exists, open one using the right template (bug report, feature request, or new-server proposal) so a maintainer can confirm the direction before you write code.
- **One PR, one purpose.** Keep changes focused. A PR that adds a server should not also refactor core.
- **Never commit secrets.** No API keys, tokens, or `.env` files — ever. Tests use mocked HTTP, so no live keys are needed anywhere in the repo.

## Scaffold a new server (step by step)

The fastest way to contribute a server:

```bash
# 1. Scaffold it (interactive — answers a few questions)
pnpm new-server <name>

# 2. Move into the new package and look at what was generated
cd packages/<name>
cat src/index.ts        # stdio server boilerplate on @open-mena-mcp/core
cat src/tools/*.ts      # Zod schemas on every tool input
cat test/*.test.ts       # vitest mock test — no live keys

# 3. Implement your tools
#    - Add one Zod schema per tool input (required — no unvalidated inputs)
#    - Keep tools read-first; write/payment actions must be explicit and narrow
#    - Verify every endpoint against the service's official docs (see below)

# 4. Build and test from the repo root
pnpm build
pnpm test

# 5. Add a changeset (see "Changesets" below)
pnpm changeset

# 6. Commit on a branch and open a PR
git checkout -b feat/<name>-server
git add .
git commit -m "feat(<name>): add <name> MCP server"
git push -u origin feat/<name>-server
```

### Verifying a new server's API

Before you write a tool, confirm the service's real API from its official documentation:

- Service name and official docs URL — put both in your PR description.
- Auth method (none / API key / HTTP Basic / OAuth) — state it explicitly.
- Every endpoint you wrap — link the docs page that defines it. **Do not invent endpoints.** If the docs don't define an endpoint, the tool doesn't exist.
- Prefer read operations first. Write operations (create payment, update shipment, etc.) need a clear justification in the PR.

If you can't verify an endpoint from official docs, say so in the PR — the maintainers will help, not penalize you.

## Code style

- **TypeScript `strict: true`, zero `any`.** If you think you need `any`, open a discussion first — there is almost always a typed alternative.
- **Zod schemas on every tool input.** No tool reads raw, unvalidated input.
- **vitest with mocked HTTP.** Tests must pass in CI with no live keys and no network access. Mock the HTTP layer (see existing server tests for the pattern).
- **ESLint + Prettier.** Run `pnpm lint` before pushing; the repo is formatted with Prettier, so let it do the work (`pnpm format` if available).
- **Use `@open-mena-mcp/core`.** Shared error handling, rate limiter, structured logger, and Zod helpers live there — don't reimplement them per server.
- **Keep it small and readable.** Short functions, descriptive names, comments only where the _why_ isn't obvious.

## Commands

Run from the repo root:

| Command                  | What it does                |
| ------------------------ | --------------------------- |
| `pnpm lint`              | ESLint across the workspace |
| `pnpm typecheck`         | TypeScript type checking    |
| `pnpm test`              | vitest (mocked HTTP)        |
| `pnpm build`             | Build all packages          |
| `pnpm new-server <name>` | Scaffold a new MCP server   |

All four — lint, typecheck, test, build — must pass before your PR can merge. CI runs them on every PR.

## Changesets

We version with [Changesets](https://github.com/changesets/changesets). Any PR that changes a published package must include a changeset:

```bash
pnpm changeset
```

Pick the affected package(s), choose the bump type (`patch` for fixes, `minor` for new features), and write a one-line summary of what changed for users. Docs-only PRs don't need one.

## PR process

1. **Fork** the repo, create a branch from `main` named `feat/<short-name>` (feature) or `fix/<short-name>` (bugfix).
2. **Make your change** following the style rules above.
3. **Run the checks**: `pnpm lint && pnpm typecheck && pnpm test && pnpm build` — all green.
4. **Add a changeset** if a published package changed.
5. **Open a PR** using the PR template: describe what changed, link the related issue, list the commands you ran, and tick the checklist.
6. **Review.** A maintainer reviews, may request changes (max 2 review rounds — address feedback precisely, without changing unflagged sections). Once approved and CI is green, it merges.

## Good first issues (Phase 4)

Wave 1 has 12 open `good first issue` specs: 8 new MENA servers (Tap Payments, Tabby, MyFatoorah, Salla, Zid, Al Quran Cloud, Bahrain Open Data, Qatar Open Data) and 4 enhancements/docs tasks. Each spec includes the official docs link, the auth method, and the proposed read-first tools — so you can start implementing without guessing. If a service you want isn't listed, open a **New MENA MCP server** issue with the proposal template and a maintainer will triage it.

## Maintainer response commitment

We aim to respond to every issue and pull request within 48 hours, and to merge or give clear feedback on first-time contributor PRs within days. Questions are welcome in [GitHub Discussions](https://github.com/Dinaelsayed99/open-mena-mcp/discussions) and on the relevant issue.

## Code of conduct

Be kind and professional. We follow the [Contributor Covenant](https://www.contributor-covenant.org/) — treat every contributor, maintainer, and user with respect, and assume good intent. Unacceptable behavior can be reported to the maintainers via a private issue or the contact listed in the repo.

## Questions?

Open a Discussion or an issue in the repo — or ask in your PR. Maintainers would rather answer a question early than review a PR built on a wrong assumption.
