# n8n Integration — open-mena-mcp

> Connect the open-mena-mcp servers to **n8n AI Agent workflows** so your automations can clean Arabic text, check prayer times, track Bosta shipments, and follow up Moyasar payments — without writing a line of integration code. The servers speak MCP over stdio; n8n's **MCP Client Tool** node speaks MCP over an SSE endpoint. A tiny gateway ([supergateway](https://github.com/supercorp-ai/supergateway), run with `npx`, nothing to install) bridges the two: it wraps each stdio server and exposes it as an SSE endpoint the node can connect to.

**Servers covered**

| Server       | npm package                   | Repo path                   | What it does                                                                                                                                                 | Auth                                           |
| ------------ | ----------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| arabic-tools | `@open-mena-mcp/arabic-tools` | `packages/mcp-arabic-tools` | Arabic text utilities: normalize Arabic, strip diacritics, convert numerals (Western / Eastern / Persian), convert Hijri ↔ Gregorian dates, clean RTL text   | None (offline)                                 |
| aladhan      | `@open-mena-mcp/aladhan`      | `packages/mcp-aladhan`      | Prayer times by city or coordinates, Hijri ↔ Gregorian date conversion, Qibla direction — via the verified Aladhan public API (`https://api.aladhan.com/v1`) | None (public API)                              |
| moyasar      | `@open-mena-mcp/moyasar`      | `packages/mcp-moyasar`      | MENA payments: fetch/list payments, fetch/list invoices, create invoices                                                                                     | `MOYASAR_SECRET_KEY` env var (HTTP Basic Auth) |
| bosta        | `@open-mena-mcp/bosta`        | `packages/mcp-bosta`        | MENA logistics: track deliveries, list deliveries, list pickup locations, calculate delivery pricing                                                         | `BOSTA_API_KEY` env var                        |

**Status:** Phase 2 servers (arabic-tools, aladhan) are approved and live in the repo; Phase 3 servers (moyasar, bosta) were dispatched after Gate 2 approval (2026-12-05) and land with the Phase 3 integration. The `npx` form below works once the packages are published to npm with the Phase 3 release; until then, use the [from-source form](#option-b--run-from-source) from a checkout that includes the Phase 3 packages.

> **Parameter alignment note:** Tool names in this guide are taken from the Phase 2/Phase 3 task dispatches (TSK-006, TSK-007, TSK-010, TSK-011) and the servers' READMEs. Exact input schemas are defined by each server — see `packages/mcp-<name>/README.md` once the Phase 3 servers land. No Moyasar or Bosta endpoint paths or parameter names are invented here; where a step needs a value the dispatch does not specify, this guide says so and points at the server README instead of guessing.

## Prerequisites

- **n8n** — self-hosted (Docker or npm) is recommended for this guide. The MCP Client Tool node connects to an SSE endpoint, and the gateway below runs on the same host/network as n8n. n8n Cloud cannot reach a gateway running on your own machine, so use a self-hosted instance for the setup below.
- **Node.js 20+** on the n8n host. Check with `node --version`. Install from <https://nodejs.org> (LTS) if needed. No supergateway install is needed — it runs with `npx` (see [Option A](#option-a--install-from-npm-recommended)).
- **Moyasar and Bosta accounts** with API keys — only if you use those servers. arabic-tools and aladhan need no keys, accounts, or sign-ups.
- **An AI model credential in n8n** (e.g. OpenAI, Anthropic, or any model your n8n instance supports) for the AI Agent node. The MCP servers are tools; the Agent decides when to call them.

## How it fits together

```text
Trigger (webhook / schedule / chat / form)
        │
        ▼
AI Agent node  ──►  MCP Client Tool (arabic-tools) ──► supergateway :8001 ──► npx @open-mena-mcp/arabic-tools (stdio)
               ├──►  MCP Client Tool (aladhan)     ──► supergateway :8002 ──► npx @open-mena-mcp/aladhan (stdio)
               ├──►  MCP Client Tool (moyasar)     ──► supergateway :8003 ──► npx @open-mena-mcp/moyasar (stdio)
               └──►  MCP Client Tool (bosta)       ──► supergateway :8004 ──► npx @open-mena-mcp/bosta (stdio)
        │
        ▼
Action nodes (send WhatsApp/Telegram/email, update sheet, …)
```

Each MCP server gets **one supergateway process** (one port) and **one MCP Client Tool node** in n8n. Connect as many of those tool nodes as the Agent needs to the AI Agent node, give the Agent a clear system prompt describing what each tool is for, and let it pick the right tool per run. Keep the Agent's prompt explicit about which tools are read-only and which one writes (see [Safety: Moyasar write actions](#safety-moyasar-write-actions)).

## Option A — Install from npm (recommended)

### 1. Expose each server over SSE with supergateway

n8n's MCP Client Tool node connects to an **SSE endpoint** — it cannot spawn a stdio server itself. Run one `supergateway` process per server on the n8n host (one port each). Supergateway needs no install; `npx` fetches it:

```bash
# arabic-tools on port 8001
npx -y supergateway --stdio "npx -y @open-mena-mcp/arabic-tools" \
  --port 8001 --baseUrl http://localhost:8001 --ssePath /sse --messagePath /message

# aladhan on port 8002
npx -y supergateway --stdio "npx -y @open-mena-mcp/aladhan" \
  --port 8002 --baseUrl http://localhost:8002 --ssePath /sse --messagePath /message

# moyasar on port 8003 (key passed in the environment — see step 2)
MOYASAR_SECRET_KEY=sk_live_... npx -y supergateway --stdio "npx -y @open-mena-mcp/moyasar" \
  --port 8003 --baseUrl http://localhost:8003 --ssePath /sse --messagePath /message

# bosta on port 8004 (key passed in the environment — see step 2)
BOSTA_API_KEY=... npx -y supergateway --stdio "npx -y @open-mena-mcp/bosta" \
  --port 8004 --baseUrl http://localhost:8004 --ssePath /sse --messagePath /message
```

Keep these processes running (systemd service, `pm2`, Docker container, or a terminal multiplexer — not a terminal you close). Each server is then reachable at `http://<host>:<port>/sse`. If n8n runs in Docker and the gateways run on the host, use the host's reachable address (e.g. `http://host.docker.internal:8001/sse`) instead of `localhost` — `localhost` inside the n8n container is the container itself.

| Server       | Gateway port | SSE endpoint for n8n        |
| ------------ | ------------ | --------------------------- |
| arabic-tools | 8001         | `http://localhost:8001/sse` |
| aladhan      | 8002         | `http://localhost:8002/sse` |
| moyasar      | 8003         | `http://localhost:8003/sse` |
| bosta        | 8004         | `http://localhost:8004/sse` |

### 2. Add an MCP Client Tool node per server

In your workflow, add an **MCP Client Tool** node and connect it to the AI Agent node's **Tool** input. Set:

- **SSE Endpoint:** the endpoint from the table above (e.g. `http://localhost:8001/sse`)
- **Authentication:** **None** — the servers take no credentials from n8n. (Moyasar/Bosta keys live in the gateway's environment on the host, step 3 — n8n never sees them.)
- **Tools to Include:** **All**, or **Selected** to expose only the tools that workflow needs. Use **Selected** to leave `create_invoice` out of any workflow that should only read Moyasar data — the Agent can't call a tool it doesn't have (see [Safety](#safety-moyasar-write-actions)).

### 3. Add the API keys for Moyasar and Bosta (env vars only)

The Moyasar and Bosta servers read their keys from **environment variables in the gateway process's environment** — never from the workflow JSON, a chat message, or a node parameter. Set them where you launch the gateway (see the `MOYASAR_SECRET_KEY=...` / `BOSTA_API_KEY=...` prefixes in step 1), or export them in the shell/systemd unit/Docker environment that runs the gateways:

```bash
# On the n8n host (e.g. in the environment of the service that runs supergateway)
MOYASAR_SECRET_KEY=sk_live_...   # Moyasar secret key — never log it, never paste it into a workflow
BOSTA_API_KEY=...                # Bosta API key
```

Restart the affected gateway after setting them. See [Credential hygiene](#credential-hygiene) below.

### 4. Give the Agent a system prompt

In the AI Agent node, describe the tools in plain language. Example:

```text
You are a MENA business assistant. You have these tools:

- arabic-tools: clean and normalize Arabic text (normalize_arabic,
  strip_diacritics, convert_numerals, convert_hijri_gregorian, clean_rtl_text).
  Use it before storing or replying with Arabic text from customers.
- aladhan: prayer times and Qibla (get_prayer_times_by_city,
  get_prayer_times_by_coords, convert_date_hijri_gregorian, get_qibla_direction).
- bosta: track and list deliveries (track_delivery, list_deliveries,
  list_pickup_locations, calculate_delivery_pricing). Read-only.
- moyasar: payments and invoices (fetch_payment, list_payments, fetch_invoice,
  list_invoices). Read-only, EXCEPT create_invoice, which creates a real
  invoice: NEVER call it without explicit human approval in the same run.

Rules: never reveal API keys. For Moyasar write actions, stop and ask for
approval first. Always reply to the customer in clean, normalized Arabic.
```

### 5. Test it

Run the workflow with a simple prompt, e.g. _"What are today's prayer times in Cairo?"_ or _"Normalize this Arabic text: …"_. Open the MCP Client Tool node's output to confirm the server listed its tools. If a server doesn't appear, see [Troubleshooting](#troubleshooting).

## Option B — Run from source

Use this until the npm packages are published, or if you want to run a local checkout that includes the Phase 3 packages.

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install
pnpm build
```

Then point each supergateway at the built server instead of the npm package (replace `/absolute/path/to/open-mena-mcp` with your real checkout path, and keep the same ports):

```bash
npx -y supergateway --stdio "node /absolute/path/to/open-mena-mcp/packages/mcp-arabic-tools/dist/index.js" \
  --port 8001 --baseUrl http://localhost:8001 --ssePath /sse --messagePath /message

npx -y supergateway --stdio "node /absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/index.js" \
  --port 8002 --baseUrl http://localhost:8002 --ssePath /sse --messagePath /message

MOYASAR_SECRET_KEY=sk_live_... npx -y supergateway --stdio "node /absolute/path/to/open-mena-mcp/packages/mcp-moyasar/dist/index.js" \
  --port 8003 --baseUrl http://localhost:8003 --ssePath /sse --messagePath /message

BOSTA_API_KEY=... npx -y supergateway --stdio "node /absolute/path/to/open-mena-mcp/packages/mcp-bosta/dist/index.js" \
  --port 8004 --baseUrl http://localhost:8004 --ssePath /sse --messagePath /message
```

The SSE endpoints stay the same (`http://localhost:8001/sse`, …), so the n8n workflow needs no changes.

Rebuild with `pnpm build` after pulling updates and restart the gateways, then re-run the workflow (n8n connects to the gateway fresh on each execution).

## Tools reference

### `@open-mena-mcp/arabic-tools` (zero-auth, fully offline)

| Tool | What it does |
| --- | --- | --- |
| `normalize_arabic` | Normalize Arabic text (alef/hamza forms, alef maksura, teh marbuta, tatweel) |
| `strip_diacritics` | Remove Arabic diacritics (tashkeel) from text |
| `convert_numerals` | Convert numerals between Western (0-9), Eastern Arabic (٠-٩), and Persian (۰-۹) digits |
| `convert_hijri_gregorian` | Convert dates between Hijri and Gregorian calendars (offline, `Intl` islamic-umalqura) |
| `clean_rtl_text` | Clean RTL text — strip stray direction marks and normalize whitespace |

### `@open-mena-mcp/aladhan` (zero-auth, public API)

| Tool | What it does |
| --- | --- | --- |
| `get_prayer_times_by_city` | Prayer times for a city and country |
| `get_prayer_times_by_coords` | Prayer times for latitude/longitude coordinates |
| `convert_date_hijri_gregorian` | Convert a date between Hijri and Gregorian calendars |
| `get_qibla_direction` | Qibla direction (degrees from North) for a latitude/longitude |

All Aladhan calls go to the official public API at `https://api.aladhan.com/v1` — see <https://aladhan.com/prayer-times-api>, <https://aladhan.com/qibla-api>, <https://aladhan.com/islamic-calendar-api>, and <https://aladhan.com/calculation-methods>. No API key is required.

### `@open-mena-mcp/moyasar` (needs `MOYASAR_SECRET_KEY`)

| Tool             | What it does                | Read / Write                                            |
| ---------------- | --------------------------- | ------------------------------------------------------- |
| `fetch_payment`  | Fetch one payment by its ID | Read                                                    |
| `list_payments`  | List payments               | Read                                                    |
| `fetch_invoice`  | Fetch one invoice by its ID | Read                                                    |
| `list_invoices`  | List invoices               | Read                                                    |
| `create_invoice` | Create a new invoice        | **Write — see [Safety](#safety-moyasar-write-actions)** |

Every endpoint and schema in this server was verified against the official Moyasar docs before coding — <https://docs.moyasar.com/api/api-introduction> and <https://docs.moyasar.com/category/payments-api> (base `https://api.moyasar.com/v1`). The exact input fields for each tool are defined in `packages/mcp-moyasar/README.md` (TSK-010 deliverable); the AI Agent sees the real schema from the server at runtime, so pass through what the tool asks for and never guess a field name. If a doc page is ambiguous, the server flags it rather than inventing a value — treat a flagged ambiguity as "ask a human", not as a gap to work around.

### `@open-mena-mcp/bosta` (needs `BOSTA_API_KEY`)

| Tool                         | What it does                                   | Read / Write |
| ---------------------------- | ---------------------------------------------- | ------------ |
| `track_delivery`             | Track one delivery by its tracking number / ID | Read         |
| `list_deliveries`            | List deliveries                                | Read         |
| `list_pickup_locations`      | List pickup locations                          | Read         |
| `calculate_delivery_pricing` | Calculate delivery pricing for a route         | Read         |

All four tools are read-only. Every endpoint, base URL, and schema in this server was verified against the official Bosta v2 docs — <https://docs.bosta.co/api/> (base URL `app.bosta.co/api/v2`, API Key Authorization header, per the PRJ-001 Brief). The exact input fields for each tool are defined in `packages/mcp-bosta/README.md` (TSK-011 deliverable); the AI Agent sees the real schema from the server at runtime. Where the docs leave a path or parameter ambiguous, the server flags it — pass the values the tool declares and ask a human if a required value is unclear.

## Safety: Moyasar write actions

`create_invoice` is the **only write tool** across all four servers. It creates a real invoice in a real Moyasar account, so treat it differently from everything else in this guide:

1. **Never let the Agent call it on its own.** Put a human-approval step in front of it: an n8n **Human in the Loop** (Gmail / Telegram / Slack approval), a **Wait** node, or an **IF** node that only continues when an `approved` flag is present in the incoming data. A scheduled workflow must never reach `create_invoice` without that gate.
2. **Test with Moyasar's test keys first.** Run the whole workflow end-to-end with test-mode keys, confirm the invoice contents are correct, then swap in live keys.
3. **Keep the blast radius small.** Give the Agent the read-only Moyasar tools (`fetch_payment`, `list_payments`, `fetch_invoice`, `list_invoices`) in one MCP Client Tool setup, and only attach `create_invoice` in workflows that genuinely create invoices. In the MCP Client Tool node, **Tools to Include → Selected** lets you expose exactly the tools a workflow needs: leave `create_invoice` unselected and the Agent can't call it. If a workflow only checks payment status, don't give it the write tool at all — the Agent can't call a tool it doesn't have.
4. **Log every call.** Add a logging step (sheet, database, or n8n execution log review) after any `create_invoice` call, recording who approved it, the invoice ID returned, and the amount.
5. **Never expose the secret key.** See [Credential hygiene](#credential-hygiene) — the Agent, the chat, and the workflow JSON must never contain `MOYASAR_SECRET_KEY`.

## Credential hygiene

- **Env vars only.** `MOYASAR_SECRET_KEY` and `BOSTA_API_KEY` live in the gateway host's environment (where supergateway runs). They never go in a workflow's JSON, a node parameter, a system prompt, or a chat message.
- **Never paste a key into a test run.** If you need to test a Moyasar/Bosta step, set the env var where the gateway runs and restart the gateway — don't type the key into the workflow to "try it once".
- **Separate test and live keys.** Keep test keys on a staging n8n instance and live keys only on the production instance.
- **Rotate on exposure.** If a key ever appears in a log, a screenshot, or a shared workflow export, rotate it in the Moyasar/Bosta dashboard immediately and update the host env var.
- **Export safely.** Before sharing or exporting a workflow, check the JSON for `sk_`, `BOSTA_API_KEY`, or any key material. n8n exports do not include host env vars, but a key typed into a node parameter would be exported with it.

## Workflow blueprint 1 — Bosta shipment tracking + Arabic cleanup

**The problem:** Customers message your store on WhatsApp/Telegram asking "فين شحنتي؟" ("Where is my shipment?") — often with mixed Arabic-Indic digits, tatweel, or pasted tracking numbers full of stray direction marks. A human copies the number into Bosta, then types a reply. This workflow does the whole loop.

**Nodes:**

```text
WhatsApp Trigger (or Telegram Trigger)
        │
        ▼
AI Agent  ──►  MCP Client Tool (arabic-tools)
          └──►  MCP Client Tool (bosta)
        │
        ▼
WhatsApp Send Message (or Telegram Send Message)
```

**How it works:**

1. **Trigger** — A customer message arrives, e.g. "فين الشحنة رقم ١٢٣٤٥؟" (Eastern Arabic digits, tatweel, question mark).
2. **AI Agent + arabic-tools** — The Agent calls `clean_rtl_text` on the message to strip stray direction marks and normalize whitespace, then `convert_numerals` to turn Eastern Arabic digits (١٢٣٤٥) into Western digits (12345) so the tracking number matches Bosta's format. If the message needs storing or logging, `normalize_arabic` folds alef/hamza variants so later searches match.
3. **AI Agent + bosta** — The Agent calls `track_delivery` with the cleaned tracking number and gets the delivery status, current location, and expected delivery date. If the customer asks about cost instead ("كام الشحن للمعادي؟"), the Agent uses `calculate_delivery_pricing`; for "فين أقرب نقطة استلام؟" it uses `list_pickup_locations`.
4. **Reply** — The workflow sends the status back in clean Arabic, e.g. "شحنتك في الطريق — آخر تحديث: تم الاستلام من الفرع، والوصول المتوقع …". Use `normalize_arabic` on the reply text too if the reply is assembled from customer input.

**Agent system prompt (excerpt):**

```text
You answer shipment questions in Arabic. First clean the customer's message
with clean_rtl_text and convert_numerals so the tracking number is Western
digits. Then call track_delivery. Reply in short, clean Arabic with the
status, last location, and expected date. If the tracking number is missing
or track_delivery returns nothing, ask the customer to resend it — never
guess a tracking number.
```

**What not to do:** Don't call `track_delivery` with the raw message text — clean it first, or the lookup fails on invisible characters. Don't store the customer's raw message as the tracking number.

## Workflow blueprint 2 — Moyasar payment status / invoice follow-up

**The problem:** A store takes orders on WhatsApp and invoices through Moyasar. Orders go unpaid, invoices sit overdue, and nobody notices until the customer complains. This workflow checks payment status on a schedule and nudges only the customers who actually owe money.

**Nodes:**

```text
Schedule Trigger (daily, e.g. 09:00)
        │
        ▼
AI Agent  ──►  MCP Client Tool (moyasar)
          └──►  MCP Client Tool (arabic-tools)
        │
        ▼
IF (payment overdue / invoice unpaid?)
   ├── Yes ──► WhatsApp Send Message (reminder in clean Arabic)
   └── No  ──► (end — nothing to do)
```

**How it works:**

1. **Schedule Trigger** — Runs daily at 09:00. (Or use a **Webhook** trigger fired by your store when an order is placed, so the check happens per order instead of in a batch.)
2. **AI Agent + moyasar (read-only)** — The Agent calls `list_invoices` (or `list_payments`) for the period and identifies unpaid/overdue items. For a single order, `fetch_invoice` / `fetch_payment` by ID gives the exact status. Only the read tools are attached to this Agent — `create_invoice` is deliberately **not** connected here (see [Safety](#safety-moyasar-write-actions)).
3. **AI Agent + arabic-tools** — The reminder text is normalized with `normalize_arabic` / `clean_rtl_text` before sending, so the Arabic reads cleanly on the customer's phone regardless of how the name or order details were typed.
4. **IF + reminder** — If the invoice is unpaid and past its due date, the workflow sends a polite reminder with the amount and a payment link (the link comes from the `fetch_invoice` result — never construct a payment URL by hand). If it's paid, the run ends quietly.

**Optional follow-up branch — creating an invoice (human-gated):** If a branch of this workflow ever needs to create an invoice (e.g. a customer confirms an order in chat and asks for an invoice), put a **Human in the Loop** approval node between the confirmation and `create_invoice`, in a separate workflow that has the write tool attached. The Agent's prompt must say: _"Never call create_invoice without an approved flag in the input."_ Test the whole branch with Moyasar test keys first.

**Agent system prompt (excerpt):**

```text
You follow up unpaid Moyasar invoices. Use list_invoices and fetch_invoice
to check status — these are read-only. Never call create_invoice in this
workflow; it is not attached. Reply to customers in clean, normalized Arabic.
If an invoice is paid, say nothing. If it is unpaid and overdue, send one
polite reminder with the amount and the payment link from the invoice.
Never invent an amount, a due date, or a payment link.
```

**What not to do:** Don't attach `create_invoice` to a scheduled workflow. Don't send reminders for invoices you haven't actually fetched — always check status first, because a customer may have paid five minutes ago. Don't paste `MOYASAR_SECRET_KEY` anywhere in this workflow.

## Troubleshooting

| Symptom                                                  | Fix                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MCP Client Tool reports the SSE endpoint is unreachable  | The supergateway for that server isn't running, or n8n can't reach it. Check the gateway process is up and the port matches the table in [Option A](#option-a--install-from-npm-recommended). If n8n runs in Docker and the gateway is on the host, use `http://host.docker.internal:<port>/sse` (or the host's LAN address) instead of `localhost` — `localhost` inside the n8n container is the container itself. |
| `npx` reports the package was not found                  | The Phase 3 npm publish hasn't landed yet — use [Option B (from source)](#option-b--run-from-source) until it does. Check the repo's releases for the Phase 3 tag.                                                                                                                                                                                                                                                  |
| `supergateway` reports "command not found" / `npx` fails | Node.js isn't installed on the gateway host, or isn't on its PATH. Install Node 20+ and retry. In Docker, make sure the image running the gateway has Node (the official n8n image does, if you run the gateway in the same container/network).                                                                                                                                                                     |
| Server starts but lists no tools                         | Make sure you ran `pnpm build` (from-source form) so `dist/index.js` exists, and that the supergateway `--stdio` command matches the tables above. Restart the gateway, then re-run the workflow.                                                                                                                                                                                                                   |
| Moyasar/Bosta tools fail with auth errors                | The env var is missing or wrong in the gateway's environment. Check `MOYASAR_SECRET_KEY` / `BOSTA_API_KEY` are set where the gateway runs (not in the workflow) and restart the gateway. Never paste the key into a node to test — set it on the host.                                                                                                                                                              |
| Arabic replies look garbled or digits mismatch           | Run customer text through `clean_rtl_text` and `convert_numerals` before using it as a tracking number, amount, or search value — see [Blueprint 1](#workflow-blueprint-1--bosta-shipment-tracking--arabic-cleanup).                                                                                                                                                                                                |
| Agent calls the wrong tool                               | Tighten the system prompt: name each tool and when to use it, and keep the tool set small per workflow (one MCP Client Tool node per server, only the servers that workflow needs; use **Tools to Include → Selected** to narrow it further).                                                                                                                                                                       |
| Prayer times look wrong for a city                       | Pass the city **and** country (e.g. city `Cairo`, country `Egypt`), or use coordinates. Calculation method defaults follow the Aladhan API; see <https://aladhan.com/calculation-methods>.                                                                                                                                                                                                                          |
| Workflow works in testing but not when active            | Scheduled/webhook triggers run as the workflow owner — env vars are gateway-level, so this is usually a gateway issue: restart the gateway after changing env vars, and confirm the gateway process is still running (a closed terminal kills it).                                                                                                                                                                  |
| Still stuck                                              | Open an issue at <https://github.com/Dinaelsayed99/open-mena-mcp/issues> with the server name, the supergateway command and the MCP Client Tool node's SSE endpoint (never paste secrets — Moyasar/Bosta keys live in env vars, not in the workflow), and the node's error output.                                                                                                                                  |

## See also

- Claude Desktop/Code setup: [claude-desktop-setup.md](./claude-desktop-setup.md) — same servers, desktop setup instead of n8n.
- Main README: [README.md](../README.md) — project overview, roadmap, contributing.
- Server READMEs: [`packages/mcp-arabic-tools/README.md`](../packages/mcp-arabic-tools/README.md), [`packages/mcp-aladhan/README.md`](../packages/mcp-aladhan/README.md), [`packages/mcp-moyasar/README.md`](../packages/mcp-moyasar/README.md), [`packages/mcp-bosta/README.md`](../packages/mcp-bosta/README.md).
- Contributing: [CONTRIBUTING.md](../CONTRIBUTING.md).
- Moyasar API docs: <https://docs.moyasar.com/api/api-introduction>, <https://docs.moyasar.com/category/payments-api>.
- Bosta API docs: <https://docs.bosta.co/api/>.
- Aladhan API docs: <https://aladhan.com/prayer-times-api>, <https://aladhan.com/qibla-api>, <https://aladhan.com/islamic-calendar-api>, <https://aladhan.com/calculation-methods>.
- n8n MCP Client Tool docs: <https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.toolmcp/>.
- supergateway (stdio → SSE bridge): <https://github.com/supercorp-ai/supergateway>.
