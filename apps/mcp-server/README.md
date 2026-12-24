# ZakatFlow MCP Server

> **The AI backbone for ZakatFlow** — An MCP (Model Context Protocol) server that enables conversational Zakat calculation through ChatGPT, Claude, and other AI assistants.

## Overview

The ZakatFlow MCP Server exposes Islamic finance calculation tools via the [Model Context Protocol](https://modelcontextprotocol.io), allowing AI assistants to compute Zakat obligations using eight scholarly methodologies. It handles user identity persistence, encrypted session storage, and interactive widget rendering — all while respecting Islamic jurisprudence (fiqh) precision.

### Key Capabilities

| Capability | Description |
|-----------|-------------|
| **8 Methodologies** | Bradford, Hanafi, Shafi'i, Maliki, Hanbali, AMJA, Imam Tahir Anwar, and Dr. Yusuf al-Qaradawi approaches |
| **Encrypted Sessions** | AES-256-GCM encryption with scrypt KDF for session data at rest |
| **ChatGPT Identity** | Persistent user profiles linked via OpenAI Apps SDK context |
| **Interactive Widgets** | Rich UI cards rendered inside ChatGPT via MCP Apps bridge |
| **Scholarly Disclaimer** | Every response includes fiqh-appropriate "calculations, not fatwas" guidance |

---

## Architecture

```
apps/mcp-server/
├── src/
│   ├── index.ts                  # HTTP entry point
│   ├── app.ts                    # Streamable HTTP app + tool registration
│   ├── stdio.ts                  # MCP stdio transport
│   ├── crypto.ts                 # AES-256-GCM encryption (Privacy Vault)
│   ├── supabase.ts               # Gateway client via edge functions
│   ├── identity/
│   │   └── chatgpt.ts            # ChatGPT user CRUD + session writes
│   ├── session/
│   │   └── persistent-store.ts   # In-memory cache + encrypted Supabase persistence
│   ├── tools/
│   │   ├── calculate_zakat.ts    # Primary calculation tool
│   │   ├── compare_madhabs.ts    # Multi-methodology comparison
│   │   └── ...                   # Additional MCP tools
│   ├── widget/
│   │   └── template.ts           # Widget URI + MIME registration
│   └── __tests__/
│       ├── tools.test.ts         # 17 tool tests
│       ├── identity.test.ts      # 11 identity tests
│       └── crypto.test.ts        # 21 crypto + session tests
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9 (workspace-aware)
- A [Supabase](https://supabase.com) project (optional — server degrades gracefully without it)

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
| `SUPABASE_URL` | Optional | Supabase project URL |
| `SUPABASE_ANON_KEY` | Optional | Publishable anon key (respects RLS) |
| `MCP_GATEWAY_SECRET` | Optional | Shared secret for mcp-gateway edge function |
| `ENCRYPTION_MASTER_KEY` | Optional | 64-char hex string for AES-256-GCM encryption |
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
| Entered | An entry in `review.inputs` with `value` and `unit` (`usd`, `usd_per_month` or `grams`) |
| Explicit zero | An entry with `value: 0`. `cash` is a required argument, so a zero there also has `provenance: "unknown"`: it may only mean that nobody mentioned cash |
| Missing | No entry |
| Counted | The item with the same `id` in `breakdown.items`, only when `breakdown.reconciled` is true. Its `gross` is the dollar value, including for grams |
| Excluded | Entered above zero, with `counted: 0` |
| Unavailable | Entered above zero, with no reconciled breakdown item. Do not show it as zero |
| Assumed | A `review.qualifiers` entry with `basis: "assumed"`, or `methodologyBasis: "default"` |

- **Deductions** have no counted amount of their own. Methods combine and limit them, so show only the total in `totalLiabilities`.
- **Comparisons** list the inputs once, because every method receives the same ones. The `retirement` argument appears as `retirement_total`, the same ID that `calculate_zakat` uses. Individual accounts keep their own IDs.
- **Nisab overrides** are in `nisabDetails.basis`. Comparisons always use each method's default.
- **Guided sessions** do not return `review`. `add_asset` lists amounts beyond the six basic categories in `details`, with the same labels and units ([coverage](../../docs/architecture/GUIDED_SESSIONS.md)). It already separates reviewed zeroes, skipped categories and unanswered ones. `calculate_zakat` requires `cash`, so a session where cash was skipped still hands over zero, and that zero has unknown provenance.
- **Confirmation** is never implied. The server knows what it was sent, not what a person agreed to.
- Edits must start from `review.inputs`, never from `counted` or a report link.

The data is in `structuredContent` and not in `_meta`, because ChatGPT has been reported to drop `_meta` before it reaches the widget. The text result states the same facts in words. MCP Apps hosts may give the model only the text, while Claude Code gives it only the structured result, so keep both complete. Put guidance that every assistant needs in tool descriptions or results, because the OpenAI plugin's `SKILL.md` never reaches Claude. Nothing is stored or logged.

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
- **`parse_blob_input`**: Reads dollar amounts from typed or pasted text. `extraction` says which `calculate_zakat` field each amount belongs to, or why it needs a question first. `found: true` does not mean everything was understood.

### Market & Reference
- **`marketTools`**: Fetches real-time precious metals and currency exchange rates.
- **`discoveryTools`**: Provides rules and insights regarding specific madhab calculations.

### Compliance & Management
- **`reportingTools`**: Generates calculation history summaries or full ledger reports.
- **`legalTools`**: Retrieves disclaimers, privacy policies, and Shariah-compliance caveats.
- **`delete_data`**: Handles user identity or session deletion (GDPR/privacy compliance).

### Agentic Protocols
- **`agentProtocol`**: Exposes the OpenClaw orchestration hooks and inter-agent routing.
- **`interactiveTools`**: Exposes the Apps SDK widget template lifecycle methods.

---

## Claude connector

Setup and usage for Claude users is in [docs/claude-connector.md](../../docs/claude-connector.md). To retake the directory screenshots from the live server, run `node apps/mcp-server/scripts/capture-listing-screenshots.mjs <output-dir>`.

---

## Interactive Widgets & CSP (Apps SDK)

The `calculate_zakat` tool returns `structuredContent` that is intended to be rendered interactively within the ChatGPT or Claude UI via the Apps SDK. The MCP server registers a `ui://zakatflow/calculator-widget.html` template.

For maximum security, the widget enforces a strict Content Security Policy (CSP):
- **`openai/widgetDomain`**: `https://mcp.zakatflow.org`, for ChatGPT only. The shared `ui.domain` key stays unset, because Claude rejects any value other than its own `claudemcpcontent.com` origin.
- **`connectDomains`** and **`resourceDomains`**: Empty. The widget is self-contained and makes no network requests.

The widget bridge securely receives messages via `window.addEventListener('message')` to render methodology badges, detailed breakdowns, and nisab checks without executing untrusted external scripts.

---

## Testing

```bash
# Run all MCP server tests
npm test --workspace=apps/mcp-server

# Watch mode
npm run test:watch --workspace=apps/mcp-server
```

**Test coverage:** 221 tests across 13 suites (tools, identity, crypto, transport, and widget integration) — runs in ~1 second.

---

## Security

- **Encryption:** AES-256-GCM with scrypt key derivation (N=16384, r=8, p=1). Unique salt + IV per encryption — ciphertext is never reused.
- **RLS:** Supabase Row Level Security enabled with zero public policies on `chatgpt_users` and `chatgpt_sessions` tables. The anon key cannot read ChatGPT data.
- **Graceful Degradation:** All features degrade gracefully when Supabase or encryption is unconfigured. The server never crashes due to missing credentials.

---

## License

[AGPL-3.0-or-later](../../LICENSE) — © 2026 ZakatFlow
