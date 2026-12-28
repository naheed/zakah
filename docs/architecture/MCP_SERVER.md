# Architecture: ZakatFlow MCP Server

Technical architecture, transport design, configuration, and deployment reference for `apps/mcp-server` (`mcp.zakatflow.org`).

> For the product requirements, user personas, conversational UX principles, and explicit non-goals, see [AI Assistants (MCP) Sub-PRD](../PRDs/mcp-ai-assistants.md). For end-user Claude setup, see [Claude Connector Guide](../claude-connector.md).

---

## 1. System Context

`apps/mcp-server` exposes the shared `@zakatflow/core` calculation engine (`ZMCS v1.4.0`) over the [Model Context Protocol](https://modelcontextprotocol.io). All Zakat calculation math, Nisab rules, and scholarly presets live exclusively in `@zakatflow/core` — the server contains zero duplicated fiqh logic.

```text
┌─────────────────────────────────────────────────────────┐
│                     MCP Clients                         │
│      ChatGPT · Claude · Gemini · Custom Agents          │
└──────────────────────────┬──────────────────────────────┘
                           │ Streamable HTTP (POST /mcp) or Stdio
                           ▼
┌─────────────────────────────────────────────────────────┐
│                ZakatFlow MCP Server                     │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Tool Registry (11 Public + Optional Delete)      │  │
│  │  calculate_zakat · compare_madhabs · parse_blob   │  │
│  │  start_session · add_asset · list_methodologies   │  │
│  │  get_agent_protocol · get_nisab_info              │  │
│  │  get_market_prices · create_report_link           │  │
│  │  view_legal · (delete_my_data if gateway enabled) │  │
│  └──────────────┬────────────────────────┬───────────┘  │
│                 │                        │              │
│  ┌──────────────▼────────────┐ ┌─────────▼───────────┐  │
│  │ Ephemeral Session Store   │ │ Widget Resource     │  │
│  │ Map<sessionId, State>     │ │ ui://zakatflow/     │  │
│  │ (30 min after last edit)  │ │ calculator-widget   │  │
│  └───────────────────────────┘ └─────────────────────┘  │
└──────────────────────────┬──────────────────────────────┘
                           │ imports
                           ▼
┌─────────────────────────────────────────────────────────┐
│                   @zakatflow/core                       │
│  calculateZakat() · calculateNisab() · ZAKAT_PRESETS    │
│  Methodology presets · Zod Schemas                      │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Transport Modes

### Streamable HTTP (`POST /mcp`)
Primary transport for remote clients (ChatGPT, Claude connectors, Gemini, and remote MCP clients):

- **Endpoint:** `POST /mcp` — Stateless per-request execution. Each incoming request constructs an isolated `McpServer` instance and `StreamableHTTPServerTransport`, so no long-lived connection is pinned to a process.
- **Health check:** `GET /health` — Returns the status, the released version and the Cloud Run revision.
- **Status page:** `GET /` — Returns a minimal HTML status page.
- **Rate limiting:** Built-in per-IP one-minute window (`120` requests by default, set with `MCP_RATE_LIMIT_PER_MIN`, bounded to `10,000` active buckets) returning JSON-RPC `-32000` with `Retry-After`.
- **Client attribution:** Inspects `User-Agent` and `Origin` headers (`detectMcpClientSource`) to set `utm_source` (`claude`, `chatgpt`, or `mcp`) on generated web report links.
- **Legacy SSE removed:** The deprecated HTTP+SSE endpoints (`/sse` and `/messages`) are no longer served.

### Stdio (`apps/mcp-server/dist/stdio.js`)
Local transport for desktop and CLI MCP hosts (Claude Desktop, Gemini CLI, local dev tools):

- **Entry point:** `apps/mcp-server/src/stdio.ts` (compiled to `dist/stdio.js`).
- **Transport:** Single `McpServer` instance communicating over `stdin`/`stdout` with no HTTP listener.
- **Tools:** Six of the 11 public tools: `calculate_zakat`, `compare_madhabs`, `parse_blob_input`, `start_session`, `add_asset`, and `get_agent_protocol`. It does not send the server instructions that the HTTP server sends.

---

## 3. Tool Registry & Validation

Every tool validates inputs strictly with Zod (`src/tools/financial_input.ts` rejects unknown keys to prevent silent input drops):

| Tool | File | Behavior |
| :--- | :--- | :--- |
| `calculate_zakat` | `tools/calculate_zakat.ts` | Full deterministic calculation across all asset classes & liabilities; returns narrated summary, `structuredContent` for `ZakatResultCard` (with `InputReview`, `ChangeSummary` and `Explanation`), and optional deep link. A correction sends the earlier `estimateRef` as `corrects` and gets `change` back. See [Corrections](../../apps/mcp-server/README.md#corrections). |
| `compare_madhabs` | `tools/compare_madhabs.ts` | Runs identical inputs through 2–4 methodologies; returns `MethodologyComparisonCard` payload with `AssetMatrix` and difference explanations. |
| `parse_blob_input` | `tools/parse_blob.ts`, `extract_amounts.ts` | Deterministic extractor that places each amount it finds in notes exactly once: in a `calculate_zakat` field, or flagged with the question to ask. |
| `start_session`, `add_asset` | `tools/interactive.ts`, `session/coverage.ts` | Manages ephemeral 30-minute in-memory step-by-step intake (add, correct, reclassify, remove, skip, finish) across six basic categories and every other `calculate_zakat` amount. See [guided session coverage](GUIDED_SESSIONS.md). |
| `list_methodologies`, `get_nisab_info` | `tools/discovery.ts`, `nisab_details.ts` | Lists presets with their main rules and sources, and returns methodology-specific gold/silver Nisab thresholds (`NisabCard`). |
| `get_agent_protocol` | `tools/agent_protocol.ts` | Returns a methodology's published rules and scholarly basis from its `@zakatflow/core` preset, and names the sections with no recorded basis. It leaves out behavioral instructions, which app directories do not allow in tool results. |
| `get_market_prices` | `tools/market.ts` | Fetches daily gold/silver spot prices from Supabase `nisab_values` (cached 1 hour), falling back transparently to built-in reference prices if unreachable. |
| `create_report_link` | `tools/reporting.ts`, `report_link.ts` | Makes a shareable `zakatflow.org` link from a guided session or from any amounts that `calculate_zakat` takes. Its fields come from the shared `financialFields`, so a new amount is never missing. The link carries the figures, encrypted. See [Report links](#report-links). |
| `view_legal` | `tools/legal.ts` | Returns concise Privacy Policy and Terms of Service summaries with links to `zakatflow.org`. |
| `delete_my_data` | `tools/delete_data.ts` | Registered **only** when persistent gateway storage (`MCP_GATEWAY_SECRET`) is configured. |

---

## 4. Data Persistence & Security

- **No saved user data:** Without `MCP_GATEWAY_SECRET`, the server saves no accounts, sessions or exact amounts. Single calculations run in memory and are discarded after the response. Guided sessions stay in memory and expire 30 minutes after the last change. Expired amounts are cleared the next time the session store is used, or on restart.
- **Usage totals (`src/analytics.ts`):** `calculate_zakat` and `compare_madhabs` add a record to the website's usage statistics, through the `track-zakat-calculation` Edge Function. The record holds total assets to the nearest $1,000, Zakat due to the nearest $100, the date and time, the source (`chatgpt`, `claude` or `mcp`) and a one-way code. A comparison records the totals of its first method. The code allows one record per day for each `openai/session` ID. If the client sends no ID, it allows one per day for each set of amounts, and corrections sent with `corrects` are not counted again. Only the production service (`zakah-git`) counts, so test copies and local servers never change the public totals. Report links from `calculate_zakat` carry `utm_source` and `utm_medium=widget`, so the website does not count the same estimate again. The method of an estimate, and whether it reached the nisab, are sent with it, and only added to totals for the month.
- **Tool use (`src/tool_use.ts`):** How often each tool is called from each assistant, whether it worked and how long it took, plus events such as a correction or fallback prices. The totals wait in memory and are sent to the `count-tool-use` Edge Function with a later request, at most once a minute, and when Cloud Run stops the server. Nothing is logged per call. To check the live server without being counted, send the header `X-ZakatFlow-Eval: 1`. See the [metric dictionary](../analytics/METRIC_DICTIONARY.md).
- **Report links (`src/link_keys.ts`):** Encrypted, and closed after 90 days. See [Report links](#report-links).
- **Single-instance Cloud Run:** Production runs with `max-instances=1` while sessions remain in-memory so follow-up `add_asset` calls hit the same session map.
- **Envelope encryption (`src/crypto.ts`):** When optional gateway persistence is enabled, session payloads are encrypted with AES-256-GCM using scrypt-derived keys (`N=16384, r=8, p=1`) with unique random salt and IV per write.
- **Widget CSP:** See [ChatGPT & Claude MCP Apps SDK Architecture](CHATGPT_APPS_SDK.md).

### Report links

A link from `calculate_zakat` or `create_report_link` holds the whole report, so ZakatFlow doesn't store it:

```text
https://zakatflow.org/?data=1&utm_source=claude&utm_medium=widget#data=<day>.<point>.<encrypted report>
```

1. The `report-link` Edge Function makes one X25519 key pair a day. The MCP server fetches the public key and keeps it for the day. It needs no secret.
2. For each link, the server makes a second key pair, derives an AES-256-GCM key from the two (HKDF-SHA256), encrypts the report and throws the private half away. The public half goes in the link as `<point>`.
3. When the link opens, the browser sends the day and the point to `report-link`, gets the key of that link, and decrypts the report. Browsers don't send the part after the `#`, so neither the website host nor the function receives the report.

| Event | What happens |
| :--- | :--- |
| 90 days pass | The function refuses the link and deletes the key pair of that day (`report_link_keys`) the next time it is called. Copies in database backups last until those expire, but can't open anything without a link. |
| Someone turns a link off | Its point is added to `report_links_off`, until the key pair is deleted. Everyone who has the link can do this. |
| The function can't be reached | The server uses its last key. If it has none, it gives no link. `calculate_zakat` then returns the website's address as `reportLink`, for which the card shows no button. |
| The server has no Supabase project | It gives no link. |

The website reads links in `apps/web/src/lib/reportLink.ts`.

To close every encrypted link at once, for example after a leak, delete all rows of `report_link_keys`. The MCP server keeps the key it has until the end of the day (UTC), so also restart it.

---

## 5. Configuration & Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | Runtime mode (`development` or `production`). |
| `PORT` | `8080` (Docker) / `3001` (local) | HTTP listen port. |
| `MCP_RATE_LIMIT_PER_MIN` | `120` | Requests per minute allowed from one IP address. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | *(none)* | Read access to the daily `nisab_values` metal price table, and calls to the `track-zakat-calculation`, `count-tool-use` and `report-link` Edge Functions. Without them, the server gives no report links. |
| `CLIENT_URL` | `https://zakatflow.org` (prod) / `http://localhost:8080` (dev) | Base URL for generated report deep links. |
| `MCP_GATEWAY_SECRET` | *(none)* | Optional shared secret for the authenticated `mcp-gateway` Edge Function. Leave unset on unauthenticated public deployments. |
| `ENCRYPTION_MASTER_KEY` | *(none)* | Optional 64-char hex key for AES-256-GCM session envelope encryption when persistence is enabled. |
| `OPENAI_APPS_CHALLENGE_TOKEN` | *(none)* | Domain-verification token served at `/.well-known/openai-apps-challenge`. |

---

## 6. Local Development, Evals & Deployment

```bash
# Build shared core first
npm --workspace=packages/core run build

# Start local Streamable HTTP dev server (http://localhost:3001/mcp)
npm --workspace=apps/mcp-server run dev

# Inspect tools interactively
npx @modelcontextprotocol/inspector --transport http --server-url http://localhost:3001/mcp

# Run all unit, HTTP, plugin, and deterministic conversation eval tests
npm --workspace=apps/mcp-server run test

# Run live model conversation evaluations (optional, billed to API key)
cd apps/mcp-server && OPENAI_API_KEY=... npm run eval:conversations -- run --model MODEL
# Or use a Claude subscription through a signed-in Claude Code command line
npm run eval:conversations -- run --model claude-opus-5-6 --claude-cli --instructions server_only
```

### Docker & Cloud Run Deployment

```bash
# Build container from repository root (required for monorepo workspace resolution)
docker build -t zakatflow-mcp -f apps/mcp-server/Dockerfile .

# Run locally
docker run -d -p 8080:8080 -e NODE_ENV=production -e CLIENT_URL=https://zakatflow.org zakatflow-mcp

# Deploy a test copy to Cloud Run
SERVICE=zakatflow-mcp-test ./apps/mcp-server/deploy.sh
```

Production deploys from the `production` branch. See [Releasing the MCP server](MCP_RELEASES.md).

After deploying changes to tools or widgets, verify the live widget bundle hash and run the cross-host checklist:

```bash
node apps/chatgpt-widget/e2e/live-check.mjs
```

See [apps/chatgpt-widget/HOST_CHECKS.md](../../apps/chatgpt-widget/HOST_CHECKS.md) and [apps/mcp-server/evals/conversations/README.md](../../apps/mcp-server/evals/conversations/README.md).
