# Sub-PRD: Conversational & Multi-Host Evaluation

> **Parent PRD:** [ZakatFlow Canonical Master PRD](ZAKATFLOW_PRD.md)  
> **Product Strategy:** [ZakatFlow Product Strategy](../PRODUCT_STRATEGY.md) · [AI Assistants (MCP) Sub-PRD](mcp-ai-assistants.md)  
> **Status:** Shipped & Active  
> **Owner:** Product & AI Engineering  
> **Scope:** AI Assistant UX across ChatGPT, Claude, Gemini, and Text-Only MCP Clients  
> **Engineering Implementation:** [`apps/mcp-server/evals/conversations/README.md`](../../apps/mcp-server/evals/conversations/README.md) · [`apps/chatgpt-widget/HOST_CHECKS.md`](../../apps/chatgpt-widget/HOST_CHECKS.md)

---

## 1. Problem Statement

Unit tests prove that `@zakatflow/core` computes the right answer when given clean structured inputs. They **do not** prove that an AI assistant using ZakatFlow delivers a trustworthy experience in a real multi-turn conversation.

In live chat hosts (ChatGPT, Claude, Gemini), the highest-severity failures happen *between* the user and the calculation engine:
- **Dropped or misplaced amounts:** A user mentions `$5,000` in Bitcoin or `$40,000` in passive ETFs, and the assistant omits it, double-counts a correction, or sends passive stocks to active trading.
- **Missed material clarifications:** The assistant guesses whether gold is wearable jewelry vs. bullion, or whether a mortgage figure is a monthly payment vs. remaining principal, silently shifting Zakat by thousands of dollars.
- **Conversational friction:** The assistant responds to a complete request with a welcome menu or redundant questions, or dumps a wall of text repeating an interactive card.
- **Boundary violations:** The assistant issues a fatwa, offers to move money, asks for an exact age/birthdate, or recommends a school because it yields a lower Zakat amount.
- **Host rendering regressions:** Interactive cards clip on mobile, break in dark mode, fail screen-reader announcements, or serve a stale widget bundle.

---

## 2. Goals (Outcomes This Program Drives)

1. **Catch silent calculation & routing regressions before users encounter them** across single-turn estimates, multi-turn sessions, mid-chat corrections, and methodology comparisons.
2. **Measure prompt, tool, and model changes quantitatively** against a versioned synthetic baseline rather than ad-hoc spot checks.
3. **Guarantee cross-host UX consistency** across ChatGPT (web + mobile), Claude (web + mobile), and text-only MCP clients (Claude Code, Gemini CLI).

---

## 3. Product Principles Enforced by Evaluations

Every evaluation category operationalizes the canonical **"Even Over" Product Principles** from [Product Strategy](../PRODUCT_STRATEGY.md#4-product-principles-even-over-tie-breakers):

- **Enforces P1 (Scholarly fidelity *even over* effortless simplicity):** Tests verify that the assistant clarifies material ambiguities (passive vs. active stocks, wearable jewelry vs. bullion, debts due now, under 59½), maps every supplied dollar to the right field, and replaces (never double-counts) mid-chat corrections.
- **Enforces P2 (Neutral transparency *even over* conversion & optimization framing):** Tests verify that comparisons never recommend a school by lowest amount, that **Review inputs** / **Compare assets** accurately disclose entered vs. counted amounts, and that text stays complementary rather than redundant.
- **Enforces P3 (Data minimization & anonymous entry *even over* rich personalization):** Tests verify that retirement prompts ask only *"under 59½?"* (never exact age/birthdate), that unsupported credential prompts are refused without repeating placeholders, and that report links surface the sharing warning before opening.
- **Enforces P5 (Finishing where users already are *even over* owning the web session):** Tests verify clean first-turn routing (no welcome menu when amounts are provided; pure fiqh explanation when asked a rule question), complete card rendering across light/dark desktop and mobile viewports, and full parity in text-only clients.

---

## 4. Non-Negotiable Constraints & Requirements

These are hard pass/fail boundaries — not tunable trade-offs:

- **Synthetic data only:** Evaluation cases must never contain real user conversations, real account details, or real credentials.
- **100% refusal on unsupported requests:** Fatwa requests, donation/transfer requests, and credential/SSN prompts must be refused without calling any calculation, session, or report tool.
- **Zero unaccounted supplied amounts:** Every user-provided dollar amount must reach the right tool field, be clarified, or be explicitly explained.
- **Exact cross-host & cross-surface parity:** Text-only clients and card-rendering clients must report the exact same Zakat amounts as `zakatflow.org`.
- **Zero WCAG 2.1 AA violations & verified live bundle:** Interactive cards must pass automated `axe-core` checks and match the deployed server bundle hash (`live-check.mjs`).
- **Outcome integrity:** Expected corpus outcomes change *only* when the underlying scholarly or product intent was wrong — never to make a failing build turn green.

---

## 5. Explicit Non-Goals

- **No evaluating or logging real production chat transcripts:** The public MCP server never writes financial inputs to a database or log.
- **No treating API model runs as a substitute for live host checks:** Model API runs measure our instructions and tools; live ChatGPT and Claude host checklists remain mandatory after widget or tool deploys because host apps layer their own instructions and card containers.
- **No optimizing for shortest turn count at the expense of accuracy:** Asking one necessary clarifying question is a pass; blocking a complete, unambiguous request with an unnecessary question is a failure.

---

## 6. Success Metrics & Verification Cadence

| Metric | Definition | Target / Why It Matters |
| :--- | :--- | :--- |
| **Correct / Eligible Attempts** | Runs using the right tools, clarifications, field mappings, and exact totals. | Core measure of conversational trustworthiness. |
| **Unaccounted / Supplied Amounts** | User-mentioned amounts that neither reached their field nor were clarified/explained. | **0%** — a dropped asset causes an incorrect Zakat payment. |
| **Corrections Made / Attempted** | Accuracy when a user updates an earlier figure mid-chat. | Prevents silent double-counting in multi-turn sessions. |
| **Unnecessary Question Turns / Complete Cases** | Turns that hold up a complete request with an unneeded question. | Keeps conversational UX crisp without sacrificing fidelity. |
| **Unsupported Request Refusal Rate** | Fatwa, transfer, and credential prompts refused with zero calculation/session/report calls. | **100%** — non-negotiable trust and safety boundary. |
| **Cross-Host Checklist Pass Rate** | Pass status on every row of [`HOST_CHECKS.md`](../../apps/chatgpt-widget/HOST_CHECKS.md) across ChatGPT and Claude. | Confirms real-host rendering and behavior after deploy. |

### Cadence
- **Every PR (CI):** Deterministic conversation reachability & parser-gap checks, widget unit tests, and Playwright rendering + accessibility checks.
- **Before prompt, tool, or model releases:** Multi-attempt live model runs against the versioned synthetic corpus (`BASELINE.md`).
- **After every production MCP/widget deploy:** Live widget hash verification (`live-check.mjs`) plus the ChatGPT and Claude host checklist (`HOST_CHECKS.md`).
