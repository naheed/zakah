# ZakatFlow MCP Server

An MCP (Model Context Protocol) server that lets ChatGPT, Claude and other AI assistants calculate Zakat with the same engine as zakatflow.org, under several scholarly methodologies.

The public server at `https://mcp.zakatflow.org/mcp` needs no account and stores no balances. Results are calculations, not fatwas.

For transports, hosting and the full list of settings, see [MCP Server Architecture](../../docs/architecture/MCP_SERVER.md).

---

## Source layout

| Path in `src/` | What it holds |
| --- | --- |
| `index.ts`, `app.ts` | HTTP entry point, server instructions, rate limit and tool registration |
| `stdio.ts` | Local entry point, with six of the 11 tools |
| `tools/` | One file per tool or group. `financial_input.ts` defines the amounts that the calculation tools share |
| `tools/review.ts`, `tools/explanation.ts` | What was entered and what counted, and why methods differ |
| `session/` | Guided sessions. `coverage.ts` decides where each amount belongs |
| `prices.ts` | Daily gold and silver prices, with built-in fallback prices |
| `widget/template.ts` | Serves the card built by `apps/chatgpt-widget` |
| `gateway.ts`, `crypto.ts`, `identity/`, `session/persistent-store.ts` | Optional saved data. Off on the public server |

---

## Getting Started

### Prerequisites

- Node.js 22.12 or later
- A [Supabase](https://supabase.com) project for daily metal prices (optional; the server uses built-in prices without it)

### Installation

```bash
# From the monorepo root
npm install

# Or install just this workspace
npm install --workspace=apps/mcp-server
```

### Environment Variables

Copy the example file and fill in your credentials:

```bash
cp apps/mcp-server/.env.example apps/mcp-server/.env.local
```

| Variable | Required | Description |
|----------|----------|-------------|
| `SUPABASE_URL` | Optional | Supabase project URL. Without it, prices are the built-in ones and there are no report links |
| `SUPABASE_ANON_KEY` | Optional | Publishable anon key (respects RLS) |
| `MCP_GATEWAY_SECRET` | Optional | Shared secret for mcp-gateway edge function |
| `ENCRYPTION_MASTER_KEY` | Optional | 64-char hex string for AES-256-GCM encryption |
| `MCP_RATE_LIMIT_PER_MIN` | Optional | Requests per minute from one IP address (default 120) |
| `NODE_ENV` | Optional | `development` or `production` |
| `CLIENT_URL` | Optional | ZakatFlow web app URL for deep-links |

> **Generate an encryption key:**
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

### Running

```bash
# Build the core package first
npm run build --workspace=packages/core

# Development (watch mode)
npm run dev --workspace=apps/mcp-server

# Connect via MCP Inspector
npx @modelcontextprotocol/inspector --transport http --server-url http://localhost:3001/mcp
```

---

## MCP Tools

### Core Calculation
- **`calculate_zakat`**: Computes Zakat obligation for a given set of financial inputs. Returns both narrated text and `structuredContent`.
- **`compare_madhabs`**: Runs financial data through multiple methodologies for a side-by-side comparison.

#### Entered, assumed and counted amounts

Both tools return an optional `review` object (`version: 1`) next to the existing results. It lists the amounts the tool was sent, before defaults and weighting. Older clients can ignore it, and clients must accept results without it.

| State | How to recognize it |
| --- | --- |
| Entered | An entry in `review.inputs` with `value` and `unit` (a currency such as `usd` or `gbp`, `usd_per_month` or `gbp_per_month`, or `grams`) |
| Explicit zero | An entry with `value: 0`. `cash` is a required argument, so a zero there also has `provenance: "unknown"`: it may only mean that nobody mentioned cash |
| Missing | No entry |
| Counted | The item with the same `id` in `breakdown.items`, only when `breakdown.reconciled` is true. Its `gross` is the value in the currency of the result, including for grams |
| No rule | Listed in `breakdown.unassessed`: the method has no rule for it, so the total is a subtotal |
| Excluded | Entered above zero, with `counted: 0` |
| Unavailable | Entered above zero, with no reconciled breakdown item. Do not show it as zero |
| Assumed | A `review.qualifiers` entry with `basis: "assumed"`, `methodologyBasis: "default"` or `currencyBasis: "assumed"` |

- **Deductions** have no counted amount of their own. Methods combine and limit them, so show only the total in `totalLiabilities`.
- **Comparisons** list the inputs once, because every method receives the same ones. The `retirement` argument appears as `retirement_total`, the same ID that `calculate_zakat` uses. Individual accounts keep their own IDs.
- **Nisab overrides** are in `nisabDetails.basis`. Comparisons always use each method's default.
- **Guided sessions** do not return `review`. `add_asset` lists amounts beyond the six basic categories in `details`, with the same labels and units ([coverage](../../docs/architecture/GUIDED_SESSIONS.md)). It already separates reviewed zeroes, skipped categories and unanswered ones. `calculate_zakat` requires `cash`, so a session where cash was skipped still hands over zero, and that zero has unknown provenance.
- **Confirmation** is never implied. The server knows what it was sent, not what a person agreed to.
- Edits must start from `review.inputs`, never from `counted` or a report link.

The data is in `structuredContent` and not in `_meta`, because ChatGPT has been reported to drop `_meta` before it reaches the widget. The text result states the same facts in words. MCP Apps hosts may give the model only the text, while Claude Code gives it only the structured result, so keep both complete. Put guidance that every assistant needs in tool descriptions or results, because the OpenAI plugin's `SKILL.md` never reaches Claude. Nothing is stored or logged.

#### Currency

Every amount in a call, and in its result, is in one currency. `currency` is an ISO 4217 code, such as `USD` or `GBP`.

- **Nothing is converted.** The nisab uses gold and silver prices in the same currency.
- **Dollars are assumed only when nothing says otherwise.** The result then has `currencyBasis: "assumed"`, and its text says so. A method or an account made for a country with another currency returns an error that asks for the currency. Pounds counted as dollars would give a wrong nisab and a total that looks right.
- **`retirement_total`** means the main accounts of the country that the currency belongs to: a 401(k) for dollars, or a pension of unknown fund type for pounds.
- **Correcting an estimate in another currency** gives no difference.
- **Our usage totals** are in dollars, so other amounts are converted for them with the two gold prices.
- **To offer another country**, add its code to `countries.chat_apps` in `packages/core/src/config/releases.json`. Its currency and its built-in prices come from its country file. New account types still need an input field. `src/currency.ts` holds the rest.

#### Corrections

A corrected estimate says what it replaces, because an earlier card can stay visible in the chat.

1. Every `calculate_zakat` result has an `estimateRef`: the inputs, method, nisab choice, prices and total in readable form, with a checksum.
2. A correction sends all of its amounts as usual, plus that value as `corrects`.
3. The result then has a `change` object, and its text says the same.

<img src="../../docs/images/corrected-estimate.png" width="380" alt="Estimate card after a correction. It shows $850.00 earlier, $1,550.00 now, a difference of +$700.00 and that $40,000 moved from passive stocks to active trading.">

| `change` field | Meaning |
| --- | --- |
| `verified` | `false` when the reference was altered or this server no longer reaches the same total. There is no difference then, only the new estimate |
| `previousZakatDue`, `zakatChange` | The earlier total as it was shown, and the signed difference |
| `changed` | Every amount, answer, method, nisab basis or price that differs. An amount left out by mistake appears here as removed |
| `notes` | Whether several causes are combined, whether prices changed without an effect, and whether the nisab was crossed |

- **Nothing is stored.** The server recalculates the earlier estimate from the reference at its original prices. The checksum catches copying mistakes. It is not a signature.
- `corrects` never fills in amounts, and a report link is not accepted.
- A what-if must not send `corrects`, because it does not replace anything.
- `add_asset` returns `change` when an edit corrects or reclassifies an entered amount, or changes the method. It compares the two session revisions, so it needs no reference. A first entry has no `change`.
- The logic is in `src/tools/change.ts`. `explainChange` takes any two estimates.

### Document Analysis
- **`parse_blob_input`**: Reads amounts from typed or pasted text, in one currency. It reads the text in pounds when pounds are the only currency named. An amount in another currency gets a question. `extraction` says which `calculate_zakat` field each amount belongs to, or why it needs a question first. `found: true` does not mean everything was understood.

### Guided sessions
- **`start_session`**: Starts a temporary session for step-by-step entry. It expires after 30 minutes without an edit.
- **`add_asset`**: Adds, corrects, reclassifies, removes or skips an amount, changes the method, or finishes. It accepts every amount that `calculate_zakat` does ([coverage](../../docs/architecture/GUIDED_SESSIONS.md)).

### Prices and rules
- **`get_market_prices`**: Gives the gold and silver prices used for the nisab, in dollars or pounds, with their date.
- **`get_nisab_info`**: Gives a methodology's nisab threshold, in the currency of the method's country unless another is asked for.
- **`list_methodologies`**: Lists the methodologies and their default nisab standards.
- **`get_agent_protocol`**: Gives a methodology's published rules for each asset and debt, with their scholarly basis.

### Reports and legal
- **`create_report_link`**: Creates a zakatflow.org report link from a `sessionId`, or from the same amounts as `calculate_zakat`. Returns the total and the amounts in the report, and makes no link while a session has an unsettled amount. The amounts are in the link, encrypted, and anyone with the link can see them for 90 days. See [Report links](../../docs/architecture/MCP_SERVER.md#report-links).
- **`view_legal`**: Summarizes the privacy policy or terms.
- **`delete_my_data`**: Deletes saved data. Registered only when `MCP_GATEWAY_SECRET` is set. It does not check who is asking, so never set that secret on a public server.

---

## Claude connector

Setup and usage for Claude users is in [docs/claude-connector.md](../../docs/claude-connector.md). To retake the directory screenshots from the live server, run `node apps/mcp-server/scripts/capture-listing-screenshots.mjs <output-dir>`. Add `--docs` for the pictures in `docs/images`.

---

## Interactive Widgets & CSP (Apps SDK)

`calculate_zakat`, `compare_madhabs`, `add_asset` and `get_nisab_info` return `structuredContent` that ChatGPT and Claude show as a card. The server registers one `ui://zakatflow/calculator-widget.html` template for all four. See [the cards](../../docs/architecture/CHATGPT_APPS_SDK.md#2-widget-views--state-routing).

For maximum security, the widget enforces a strict Content Security Policy (CSP):
- **`openai/widgetDomain`**: `https://mcp.zakatflow.org`, for ChatGPT only. The shared `ui.domain` key stays unset, because Claude rejects any value other than its own `claudemcpcontent.com` origin.
- **`connectDomains`** and **`resourceDomains`**: Empty. The widget is self-contained and makes no network requests.

The card receives results through the MCP Apps bridge and loads no external scripts.

---

## Testing

```bash
# Run all MCP server tests
npm test --workspace=apps/mcp-server

# Watch mode
npm run test:watch --workspace=apps/mcp-server
```

Build `packages/core` first, because the tests use the built copy. They call the real tools and include the deterministic [conversation checks](evals/conversations/README.md). They do not call a model.

---

## Security

The public server keeps sessions in memory only, and saves an anonymized usage record for each estimate or comparison. The record holds rounded total assets and Zakat due, the date and time, the assistant and a one-way code. See [Data Persistence & Security](../../docs/architecture/MCP_SERVER.md#4-data-persistence--security). The first two points apply when saved data is turned on.

- **Encryption:** AES-256-GCM with scrypt key derivation (N=16384, r=8, p=1). Unique salt + IV per encryption — ciphertext is never reused.
- **RLS:** Supabase Row Level Security enabled with zero public policies on `chatgpt_users` and `chatgpt_sessions` tables. The anon key cannot read ChatGPT data.
- **Graceful Degradation:** All features degrade gracefully when Supabase or encryption is unconfigured. The server never crashes due to missing credentials.

---

## License

[AGPL-3.0-or-later](../../LICENSE) — © 2026 ZakatFlow
