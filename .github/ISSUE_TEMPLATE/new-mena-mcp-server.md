---
name: New MENA MCP server
about: Propose a new MCP server for a MENA service or Arabic utility
title: "[server] Add <service name> MCP server"
labels: ["new-server", "needs-triage"]
assignees: []
---

## Service name

<!-- The service this server would wrap, e.g. Paymob, Salla, Zid, Aramex, Fawry. -->

## Official docs URL

<!-- Link to the service's official API documentation. This is required — servers are built only against verified official docs. -->

## Auth method

<!-- How does the API authenticate? None / API key (header) / HTTP Basic Auth / OAuth 2.0 / other (describe). Link the docs page that defines it. -->

## Proposed tools (read-first)

<!-- List the tools the server should expose. Read operations first; write/payment actions must be explicit and narrow. One line per tool: name — what it does — endpoint it wraps. -->

1.
2.
3.

## Why it fits

<!-- Does this fit the 4-flagship cap, or the Phase 4 good-first-issue track? What makes it valuable for MENA users or Arabic-speaking developers? Who would use it in Claude Desktop / Claude Code / n8n? -->

## Verification checklist

- [ ] Official docs URL provided above and actually reachable
- [ ] Auth method confirmed from official docs (not guessed)
- [ ] Every proposed endpoint exists in the official docs (no hallucinated endpoints)
- [ ] Read-first tools listed before any write operations
- [ ] No API keys, tokens, or credentials included in this issue
