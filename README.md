# ZakatFlow

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![Live App](https://img.shields.io/badge/Web-zakatflow.org-047652.svg)](https://zakatflow.org)
[![MCP Server](https://img.shields.io/badge/MCP-mcp.zakatflow.org-047652.svg)](https://mcp.zakatflow.org)
[![ZMCS Standard](https://img.shields.io/badge/ZMCS-v1.4.0-blue.svg)](apps/web/docs/ZMCS_SPECIFICATION.md)
[![Accessibility: WCAG 2.1 AA](https://img.shields.io/badge/Accessibility-WCAG%202.1%20AA-success.svg)](https://www.w3.org/WAI/WCAG2AA-Conformance)

ZakatFlow is an open-source Zakat calculation platform built on a deterministic, schema-driven jurisprudence engine (`ZMCS v1.4.0`). Calculate your annual Zakat obligation across **nine scholarly methodologies** on the web at [zakatflow.org](https://zakatflow.org), or across eight of them directly inside **ChatGPT, Claude, and Gemini** via the Model Context Protocol (MCP).

[Live Web App](https://zakatflow.org) · [Methodology Explorer](https://zakatflow.org/methodology) · [ZMCS v1.4.0 Spec](apps/web/docs/ZMCS_SPECIFICATION.md) · [Claude Connector](docs/claude-connector.md) · [Master PRD](docs/PRDs/ZAKATFLOW_PRD.md) · [Issues](https://github.com/naheed/zakah/issues)

> **Scholarly Boundary:** ZakatFlow provides mathematical calculations based on published Islamic jurisprudence methodologies — not fatwas, tax advice, or legal advice. Consult a qualified scholar for personal rulings.

---

## Three Ways to Use ZakatFlow

ZakatFlow runs the same audited `@zakatflow/core` calculation engine across every surface so web reports and AI assistant answers always agree.

| Surface | Best For | Key Capabilities |
| :--- | :--- | :--- |
| **[Web Application](https://zakatflow.org)** (`apps/web`) | Full annual calculation, bank sync, and record-keeping | Guided wizard & quick estimate, 10+ asset classes, AI statement & receipt extraction (Gemini Helium), Plaid bank sync, Sankey flow chart, PDF/CSV export, donation & Hawl tracking, two-tier AES-256-GCM encryption |
| **[AI Assistants via MCP](https://mcp.zakatflow.org)** (`apps/mcp-server`, `apps/chatgpt-widget`, `apps/openai-plugin`) | Conversational calculation & methodology Q&A in ChatGPT, Claude, and Gemini | Public Streamable HTTP endpoint (`https://mcp.zakatflow.org/mcp`), 11 MCP tools, interactive in-chat UI widget cards, per-methodology LLM protocols, live daily Nisab, and one-click deep links to full web reports |
| **[ZMCS Core Engine](apps/web/docs/ZMCS_SPECIFICATION.md)** (`packages/core`) | Scholars auditing rules or developers embedding Zakat logic | Zero-hardcoded-branch TypeScript/Zod engine (`ZMCS v1.4.0`), 9 built-in presets, 60+ parameters, full `1.0.x` backward compatibility |

---

## AI Assistants & MCP Experience (ChatGPT, Claude, Gemini)

ZakatFlow treats conversational AI as a first-class user experience — not a thin text wrapper. When you ask an AI assistant about your Zakat, the assistant calls ZakatFlow's deterministic `@zakatflow/core` engine rather than letting the LLM guess arithmetic or conflate schools of thought.

### Connect in Under a Minute

ZakatFlow hosts a free, public **Streamable HTTP** MCP server at `https://mcp.zakatflow.org/mcp`. No ZakatFlow account or sign-in is required.

- **Claude (Web, Desktop, Mobile):** Open [ZakatFlow in Claude's directory](https://claude.ai/plugins/id/plugin_01VoPx3G3EB7cL4zMTcpqvmY?via=directory), connect it, and turn it on from **+ > Connectors**. You can also add `https://mcp.zakatflow.org/mcp` as a custom connector. See the [Claude Connector Guide](docs/claude-connector.md).
- **ChatGPT:** Packaged as an OpenAI Portable Agent Plugin ([`apps/openai-plugin`](apps/openai-plugin/README.md)) with native interactive widget cards via the MCP Apps SDK ([`apps/chatgpt-widget`](apps/chatgpt-widget/README.md)).
- **Gemini & Any MCP Client (Gemini CLI, Antigravity, Cursor, Claude Desktop Stdio):** Connect to the remote Streamable HTTP endpoint or run the local Stdio server:

```json
{
  "mcpServers": {
    "zakatflow": {
      "url": "https://mcp.zakatflow.org/mcp"
    }
  }
}
```

If you prefer running locally over Stdio (for example, in Claude Desktop or a local Gemini/MCP client), build the server and point to `apps/mcp-server/dist/stdio.js`. The Stdio server has six of the 11 tools: `calculate_zakat`, `compare_madhabs`, `parse_blob_input`, `start_session`, `add_asset`, and `get_agent_protocol`.

```json
{
  "mcpServers": {
    "zakatflow": {
      "command": "node",
      "args": ["apps/mcp-server/dist/stdio.js"]
    }
  }
}
```

### Example Prompts to Try

- *"Calculate my Zakat on $25,000 cash, $40,000 in index funds, and $3,000 in credit card debt using the Bradford methodology."*
- *"Compare my Zakat across Hanafi, Shafi'i, and Bradford for $15,000 cash, $50,000 in ETFs, and $5,000 in wearable gold jewelry."*
- *"What are today's gold and silver prices and the Nisab threshold for Hanafi and Shafi'i?"*
- *"Start a step-by-step Zakat session. I have $20,000 in cash and $10,000 in gold, then create a report link I can open on ZakatFlow."*

### Interactive In-Chat Widgets (`apps/chatgpt-widget`)

| One estimate | Several methodologies |
| :--- | :--- |
| ![Estimate card showing $850.00 due under Sheikh Joe Bradford, with $12,000 of $40,000 in passive stocks counted](docs/images/estimate.png) | ![Comparison card showing $812.50 for Hanafi, $1,625.00 for Shafi'i and $875.00 for Bradford, with the reasons they differ](docs/images/comparison.png) |

*Example amounts, not real balances.*

Instead of walls of plain text, ZakatFlow serves a self-contained widget (`ui://zakatflow/calculator-widget.html`) rendered natively inside **ChatGPT** and **Claude** via the MCP Apps bridge, adapting automatically to the host's light/dark theme and typography:

- **`ZakatResultCard`**: Displays the Zakat obligation hero figure, Nisab status with the pricing date, expandable **Review inputs** audit (`InputReview`), ruling explanations (`Explanation`), one-click **Edit inputs** chat follow-ups (`Actions`), and a privacy-warned link (`ReportLink`) to open the full report on `zakatflow.org`.
- **`MethodologyComparisonCard`**: Compares 2 to 4 scholarly methodologies side-by-side with a selectable reference method, expandable **Compare assets** matrix (`AssetMatrix`), difference explanations, one chat question about the largest difference it can explain, and fullscreen state persistence.
- **`SessionProgressCard`**: Guides multi-turn conversational intake with add, correct, remove, and skip actions, provisional subtotal badges when a category is unanswered or skipped, or an amount may already be part of another balance, and out-of-order revision protection. Like the estimate card, it shows what a correction replaced and why the total changed.
- **`NisabCard`**: Displays methodology-specific gold or silver Nisab thresholds with live spot prices and pricing dates.

The widget enforces a strict Content Security Policy with empty `connectDomains` and `resourceDomains` (making **zero outbound network requests** from the iframe), includes screen-reader live status announcements (`role="status"`), and is verified with Playwright rendering/accessibility tests (`apps/chatgpt-widget/e2e/`) and live bundle hash checks (`node apps/chatgpt-widget/e2e/live-check.mjs`).

### Conversational Evals & Cross-Host Verification

ZakatFlow continuously tests how AI assistants behave across real multi-turn Zakat conversations — not just unit math:

- **Conversational Evaluation Harness ([`apps/mcp-server/evals/conversations/`](apps/mcp-server/evals/conversations/README.md)):** Runs a versioned synthetic corpus verifying that chat agents clarify ambiguous inputs (passive vs. active stocks, wearable jewelry vs. bullion, debts due now, under 59½ without asking exact age), route every amount to the right field without dropping or double-counting, handle corrections, avoid unnecessary question turns, and refuse unsupported requests (fatwas, money transfers, bank credentials).
- **Cross-Host Checklists ([`HOST_CHECKS.md`](apps/chatgpt-widget/HOST_CHECKS.md)):** Standardized ChatGPT and Claude verification checks across desktop, mobile, light/dark themes, and text-only MCP clients (such as Claude Code or Gemini CLI).

### Rules and Behavior for Assistants

The MCP server works in two parts:

- **Rules:** `get_agent_protocol` returns the methodology's published rules and scholarly basis from its preset, with no behavioral instructions.
- **Behavior:** the server instructions and tool descriptions ([`apps/mcp-server/src`](apps/mcp-server/src)) reach every assistant and ask it to:

1. Ask only whether the user is under 59½ for retirement accounts, never their exact age.
2. Clarify details that change the result, such as passive or active stocks, worn jewelry or bullion, and debts due now.
3. Treat results as estimates, not fatwas, and never recommend a methodology by its amount.
4. Route first requests cleanly (offering balances or step-by-step intake for open-ended help, calculating directly when amounts are given, and explaining rules without calculating when asked a fiqh question).

### MCP Tool Catalog (11 Public Tools)

All tools run against `@zakatflow/core` and live daily gold/silver prices from Supabase (`nisab_values`), with graceful fallback to built-in reference prices when offline.

| Category | Tool | Purpose |
| :--- | :--- | :--- |
| **Calculation** | `calculate_zakat` | Computes Zakat across cash, gold/silver (value or grams), stocks, ETFs, REITs, crypto, staking, retirement accounts, trusts, real estate, business assets, receivables, and liabilities. Returns narrated text, `structuredContent` for `ZakatResultCard`, and a deep link. |
| **Comparison** | `compare_madhabs` | Runs identical financial inputs through 2 to 4 methodologies side-by-side and renders `MethodologyComparisonCard` with `AssetMatrix`. |
| **Intake & Parsing** | `parse_blob_input` | Reads amounts in dollars or pounds from notes or pasted summaries. Each amount is matched to a calculation field or flagged with the question to ask first. |
| **Guided Sessions** | `start_session`, `add_asset` | Builds a portfolio across multiple chat turns (add, correct, reclassify, remove, skip, or finish) in an ephemeral 30-minute in-memory session (`SessionProgressCard`), covering every asset and deduction that the full calculation accepts. |
| **Discovery** | `list_methodologies`, `get_agent_protocol` | Lists supported presets with default Nisab standards and returns a methodology's published rules for each asset and debt, with their scholarly basis. |
| **Live Market Data** | `get_nisab_info`, `get_market_prices` | Returns live daily gold and silver spot prices (with date) and methodology-specific Nisab thresholds, in dollars or pounds (`NisabCard`). |
| **Web Handoff & Legal** | `create_report_link`, `view_legal` | Generates a pre-filled `zakatflow.org` report link from a guided session or any amounts that `calculate_zakat` takes, and summarizes the Privacy Policy or Terms of Service. |

> **MCP Privacy Model:** Single calculations are processed in memory and discarded after the response. Step-by-step sessions stay in server memory and expire 30 minutes after the last change. The production server also saves an anonymized usage record for each estimate or comparison, normally once per conversation and day: total assets to the nearest $1,000, Zakat due to the nearest $100, the date and time, which assistant was used, and a one-way code that prevents double counting. A report link contains the amounts, so anyone with the link can view them — share links with care. Links are encrypted, and open for 90 days or until someone turns them off. A report opened on the website while signed in, or before signing in, is saved to the ZakatFlow account, encrypted. When optional persistent gateway storage is configured (`MCP_GATEWAY_SECRET`), an additional `delete_my_data` tool is exposed for user data deletion.

---

## Web Application Highlights (`apps/web`)

<img src="docs/images/web-report.png" alt="Web report showing $1,050 due, a flow chart from gross assets to Zakat due, and a table of what counted in each asset class" width="640">

*A report for an example portfolio under Sheikh Joe Bradford.*

- **10+ Asset Classes & Granular Liabilities:** Cash, stocks/ETFs (active *Mudīr* vs. passive *Muḥtakir*), RSUs/options/ESPP, retirement accounts (401k, Traditional/Roth IRA, 403b, 457b, pension, HSA), precious metals (bullion vs. personal jewelry), cryptocurrency (currency, trading, staking, DeFi liquidity pools), real estate (rental, flipping, inactive land banking), business assets (AAOIFI FAS 39 Net Current Assets), revocable/irrevocable trusts, receivables (good vs. bad debt), and methodology-specific liability rules.
- **AI Statement & Receipt Extraction:** Upload bank statements, brokerage PDFs, or donation receipts. Edge Functions powered by **Google Gemini Helium** extract line items. We do not keep the raw file, and Google keeps it for 55 days to detect misuse; every extracted figure is reviewed by you before entering the calculation.
- **Plaid Bank Sync:** Connect bank and brokerage accounts for read-only balances and holdings — never login credentials. Plaid access tokens are encrypted with a server key, and account names, balances and holdings with your account's key (AES-256-GCM).
- **Two-Tier Encryption Architecture:** Saved calculations, assets, bank details and donations are **encrypted in your browser before storage** (AES-256-GCM).
  - **We keep the key for you (default, "Managed Mode" in the code):** Your encryption key is stored in our database under Row Level Security, so you can open your data on every device.
  - **Only you hold the key (opt-in, "Sovereign Mode" in the code):** Your encryption key is wrapped with a 12-word BIP-39 recovery phrase (`@scure/bip39`) that only you hold, so we cannot read your data.
- **Visualizations, Exports & Hawl Tracking:** Interactive Nivo Sankey flow conservation diagram, printer-ready PDF reports, formula-backed CSV exports, donation logging with receipt scanning, active Hawl progress tracking, and automated **WCAG 2.1 AA** accessibility testing (`axe-core`).

---

## Nine Scholarly Methodologies (`ZMCS v1.4.0`)

Three follow one scholar, two follow an organization, and four follow the general position of a classical school. Each preset says which in `meta.follows`, and the website groups them by it.

Every methodology is a validated JSON file in [`packages/core/src/config/methods/`](packages/core/src/config/methods/) — zero hardcoded `if/else` methodology branches exist in the engine. All `1.0.x` configs remain fully backward-compatible with `ZMCS v1.4.0`.

| Methodology | Preset ID | Default Nisab | Personal Jewelry | Passive Stocks | Traditional Retirement | Debt Approach | Follows |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sheikh Joe Bradford** *(Default)* | `bradford` | Silver (595g) | Zakatable | 30% proxy | Exempt <59½; 1st-year net-of-tax; 30% thereafter | Current due only | Scholar |
| **AMJA** *(from separate fatwas)* | `amja` | Gold (85g) | Exempt | Dividends only (`0%`) † | Net accessible | Current due only | Organization |
| **Imam Tahir Anwar** | `tahir_anwar` | Silver (612.36g) † | Zakatable | 100% market † | Full vested balance † | This month's payments † | Scholar |
| **Dr. Yusuf Al-Qaradawi** | `qaradawi` | Gold (85g) | Exempt *(paying recommended)* | 30% proxy † *(10% on net rental income)* | Net accessible † | 12 months of loan payments † | Scholar |
| **Hanafi** | `hanafi` | Silver (612.36g) ‡ | Zakatable | 25% proxy † | Full vested balance | 12 months of loan payments | School |
| **Shafi'i** | `shafii` | Gold (85g) | Exempt | 100% market | Full vested balance | No deduction | School |
| **Maliki** | `maliki` | Gold (85g) | Exempt | Once, when sold | Net accessible † | 12 months of loan payments † | School |
| **Hanbali** | `hanbali` | Silver (595g) | Exempt | 30% proxy † | Net accessible † | 12 months of loan payments † | School |
| **UK, based on NZF's published guidance** *(website only)* | `uk_nzf` | Silver (612.36g) ‡ | Zakatable | 25% proxy | Share of the fund: 15% to 100% by fund type | 12 months of loan payments, only in hardship | Organization |
| **Australia, based on NZF Australia's published guidance** *(website only)* | `nzf_australia` | Silver (595g) | Zakatable | Dividends only (`0%`) | Nothing while it is locked, then the full balance † | Current due only | Organization |

† All or part of this rule is ZakatFlow's reading, not a published ruling of that scholar or school. The [Methodology page](https://zakatflow.org/methodology) gives the reason and the sources of each rule, and says which part is our reading. `getOurReadings` in the core package and `get_agent_protocol` on the MCP server list all of them.

Every methodology counts bonds, bond funds and funds that hold gold in full. The Passive Stocks column does not apply to them.

‡ If gold is all the wealth that you have, the gold Nisab (87.48g) applies.

Methodologies can count real estate funds (REITs) and US 529 plans differently from shares and retirement accounts. The Methodology page compares both.

No scholar or institution has checked its own preset yet. ZakatFlow gives calculations based on published scholarship, not fatwas.

`uk_nzf` is ZakatFlow's own reading of [guidance published by the National Zakat Foundation](https://nzf.org.uk/zakat-calculator/). NZF has not reviewed or endorsed it. The MCP server does not offer it yet.

`nzf_australia` is ZakatFlow's own reading of [guidance published by the National Zakat Foundation Australia](https://www.nzf.org.au/). NZF Australia has not reviewed or endorsed it. The MCP server does not offer it.

> **Call for Scholar Auditors:** We actively welcome Islamic scholars, students of knowledge, and Shariah boards to audit these presets against primary texts. See [Contributing a Methodology](apps/web/docs/CONTRIBUTING_METHODOLOGY.md), open a `zmcs-audit` issue, or contact [naheed@vora.dev](mailto:naheed@vora.dev).

---

## Monorepo Architecture

```text
zakah/
├── packages/
│   └── core/               # @zakatflow/core — ZMCS v1.4.0 engine, Zod schemas, 9 presets
├── apps/
│   ├── web/                # React 18 / Vite web app (zakatflow.org), wizard, reports, methodology explorer
│   ├── mcp-server/         # Streamable HTTP + Stdio MCP server (mcp.zakatflow.org), 11+ tools, conversation evals
│   ├── chatgpt-widget/     # Self-contained MCP Apps cards (Result, Comparison, Session, Nisab) + E2E checks
│   └── openai-plugin/      # OpenAI Portable Agent Plugin manifest, companion SKILL.md, ZIP validator/builder
├── supabase/               # Edge Functions for the MCP gateway and daily metal prices
│                           # (web migrations, Gemini extraction, and Plaid functions are in apps/web/supabase/)
├── docs/                   # Product Strategy, PRDs, Claude connector guide, architecture docs, and screenshots
└── .agents/                # Workspace skills (zakatflow-technical-writing) & multi-agent telemetry
```

---

## Quick Start (Local Development)

**Prerequisites:** Node.js 22.12 or later, and npm.

```bash
# 1. Clone and install workspace dependencies
git clone https://github.com/naheed/zakah.git
cd zakah
npm install

# 2. Build the shared calculation core
npm --workspace=packages/core run build

# 3. Run the web application locally
npm run dev
```

### Run the MCP Server & Widget Locally

```bash
# Start the MCP server (Streamable HTTP on http://localhost:3001/mcp)
npm --workspace=apps/mcp-server run dev

# Inspect tools interactively with MCP Inspector
npx @modelcontextprotocol/inspector --transport http --server-url http://localhost:3001/mcp

# Build the single-file interactive chat widget
npm --workspace=apps/chatgpt-widget run build

# Validate the OpenAI Portable Agent Plugin submission package
node apps/openai-plugin/scripts/build-zip.mjs --validate-only
```

### Verification & Local Testing Principle

Before opening a pull request, run the workspace test suites and confirm that the **root production build** succeeds (deployments build from the repository root):

```bash
npm --workspace=packages/core run build
npm test        # unit tests of every package
npm run build
```

---

## Documentation Index

ZakatFlow separates **first-principles Product Strategy** (who we solve for, product bets, and explicit non-goals) from **Technical Architecture & Specifications**.

### Product Strategy & PRDs
- **[Product Strategy](docs/PRODUCT_STRATEGY.md)** — First-principles vision, target users, core product principles, and explicit non-goals.
- **[Canonical Master PRD](docs/PRDs/ZAKATFLOW_PRD.md)** — Single entry point for ecosystem requirements, principles, constraints, and sub-product PRDs:
  - **[Web App Sub-PRD](docs/PRDs/web-app.md)** — User journeys, requirements, trade-offs, and non-goals for `zakatflow.org`.
  - **[AI Assistants (MCP) Sub-PRD](docs/PRDs/mcp-ai-assistants.md)** — Conversational UX requirements, interactive widgets, and guardrails for ChatGPT, Claude, and Gemini.
  - **[ZMCS Standard & Scholar Audit Sub-PRD](docs/PRDs/zmcs-standard.md)** — Configuration schema product requirements, scholarly governance, and audit program.
  - **[Conversational & Multi-Host Evaluation Sub-PRD](docs/PRDs/eval-infrastructure.md)** — Quality metrics and evaluation harness requirements for AI assistants.
- **[Claude Connector Guide](docs/claude-connector.md)** — End-user setup, example prompts, and privacy notes for Claude.

### Architecture, Specifications & Jurisprudence
- **[ZMCS v1.4.0 Specification](apps/web/docs/ZMCS_SPECIFICATION.md)** — Complete JSON schema reference, version history, and backward compatibility rules.
- **[Zakat Jurisprudence](apps/web/docs/ZAKAT_JURISPRUDENCE.md)** — Comparative analysis of classical and contemporary Zakat rulings.
- **[Contributing a Methodology](apps/web/docs/CONTRIBUTING_METHODOLOGY.md)** — Step-by-step guide to authoring, testing, and auditing a scholarly preset.
- **[MCP Server Architecture](docs/architecture/MCP_SERVER.md)** & **[Interactive Chat Widgets Architecture](docs/architecture/CHATGPT_APPS_SDK.md)** — Transport, tool registry, widget CSP, deployment, and verification.
- **[Guided Session Coverage](docs/architecture/GUIDED_SESSIONS.md)** — How each amount is entered and counted in a step-by-step session.
- **[ZMCS Architecture](docs/architecture/ZMCS.md)**, **[Compute Pipeline](docs/architecture/COMPUTE_PIPELINE.md)** & **[Presentation & Export](docs/architecture/PRESENTATION_DATA.md)** — Core engine, single-pass calculation, Sankey conservation, and client-side encryption.
- **[System Design](apps/web/docs/architecture/system-design.md)** & **[Engineering Design](apps/web/docs/ENGINEERING_DESIGN.md)** — End-to-end infrastructure, trust zones, and testing strategy.
- **[CONTRIBUTING.md](CONTRIBUTING.md)**, **[Security Policy](SECURITY.md)** & **[Plaid User-Key Encryption](apps/web/docs/PLAID_USER_KEY_ENCRYPTION.md)** — Contributor workflow and security model.
- **[ChatGPT Widget README](apps/chatgpt-widget/README.md)** & **[OpenAI Plugin README](apps/openai-plugin/README.md)** — Widget development and Portable Agent Plugin packaging.

### For AI Agents & Technical Writers
- **[CONTEXT.md](CONTEXT.md)** — Master context index for just-in-time file loading.
- **[AGENTS.md](AGENTS.md)** — Orchestrator and specialist agent boundaries.
- **[Technical & Jurisprudential Writing Skill](.agents/skills/zakatflow-technical-writing/SKILL.md)** — Google/Stripe documentation standards paired with Islamic jurisprudence (*fiqh*) precision and a canonical methodology truth matrix.

---

## Deployment

- **Web Application:** Run `npm run build` from the repository root and deploy `dist/`.
- **Supabase Edge Functions:** From `apps/web`, run `supabase functions deploy parse-financial-document`. The Plaid, account and `report-link` functions are in the same folder. From the repository root, deploy `mcp-gateway` and `fetch-daily-nisab`.
- **MCP Server (Docker / Cloud Run):**
  ```bash
  docker build -t zakatflow-mcp -f apps/mcp-server/Dockerfile .
  # Or deploy a test copy to Cloud Run:
  SERVICE=zakatflow-mcp-test ./apps/mcp-server/deploy.sh
  ```
  Production deploys from the `production` branch. See [Releasing the MCP server](docs/architecture/MCP_RELEASES.md).

---

## License

ZakatFlow is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. See [LICENSE](LICENSE) for the full text.

- Free to use, modify, and distribute.
- Complete source visibility — independently audit every calculation and encryption claim.
- Derivative works and networked modifications remain open source under AGPL-3.0.

---

<p align="center">
  <strong>May Allah accept your Zakat and purify your wealth.</strong>
</p>
