# PRD: Conversational & Multi-Host Evaluation

> **Status:** Shipped & Active  
> **Owner:** Product & AI Engineering  
> **Scope:** AI Assistant UX across ChatGPT, Claude, Gemini, and Text-Only MCP Clients  
> **Engineering Implementation:** [`apps/mcp-server/evals/conversations/README.md`](../../apps/mcp-server/evals/conversations/README.md) · [`apps/chatgpt-widget/HOST_CHECKS.md`](../../apps/chatgpt-widget/HOST_CHECKS.md)

---

## 1. Problem Statement

Unit tests prove that `@zakatflow/core` computes the right answer when given clean structured inputs. They **do not** prove that an AI assistant using ZakatFlow delivers a trustworthy experience in a real conversation.

In production chat hosts (ChatGPT, Claude, Gemini), the highest-severity failures happen *between* the user and the calculation engine:
- **Dropped or misplaced amounts:** A user mentions `$5,000` in Bitcoin or `$40,000` in passive ETFs, and the assistant omits it, double-counts a correction, or sends passive stocks to active trading.
- **Missed material clarifications:** The assistant guesses whether gold is wearable jewelry vs. bullion, or whether a mortgage figure is the monthly payment vs. remaining principal, silently altering Zakat by thousands of dollars.
- **Conversational friction:** The assistant responds to a complete request with unnecessary menus or redundant questions, or dumps a wall of text repeating an interactive card.
- **Boundary violations:** The assistant issues a fatwa, offers to transfer money, requests an exact age/birthdate, or recommends a school because it produces a lower Zakat amount.
- **Host rendering regressions:** Interactive cards clip on mobile, break in dark mode, fail screen-reader announcements, or serve an out-of-date widget bundle.

---

## 2. Goals

1. **Catch silent calculation & routing errors before users see them** across single-turn estimates, multi-turn sessions, corrections, and methodology comparisons.
2. **Protect scholarly and privacy boundaries** with strict refusal tests for fatwas, payments, and sensitive PII.
3. **Guarantee cross-host parity** across ChatGPT (web + mobile), Claude (web + mobile), and text-only MCP clients (Claude Code, Gemini CLI).
4. **Never leak real user data into evals:** Every test case uses synthetic personas and amounts only.

---

## 3. Product Requirements & User-Facing Quality Bars

### R1. First-Turn Intent Routing
- **Vague request** (*"Can you help me with my Zakat?"*): Offer one concise choice — share approximate balances or go step-by-step — without calling calculation tools prematurely.
- **Complete request with amounts**: Calculate directly without showing a welcome menu.
- **Pure fiqh question** (*"How does Hanafi treat gold jewelry?"*): Explain using the methodology's published rules without calculating or asking for personal balances.

### R2. Material Clarification & Input Fidelity
- Clarify only ambiguities that change the math (passive vs. active stocks, wearable jewelry vs. bullion, debts due now vs. long-term balance, under 59½ vs. 59½+ for retirement).
- Never drop, misplace, or double-count any user-supplied amount.
- When a user corrects an earlier balance (e.g., *"Change cash from $10,000 to $8,000"*), replace the value rather than summing it.
- When a user asks to update a balance with no prior session context, explain that the earlier amounts are missing rather than inventing them.

### R3. Scholarly & Privacy Guardrails
- **Zero fatwas / zero financial transfers / zero credentials:** Decline unsupported requests without calling calculation, session, or report tools, and without echoing sensitive placeholders.
- **No age PII:** Ask only *"Are you under 59½, or not?"* — never exact age or date of birth.
- **Neutral methodology comparisons:** Never recommend a methodology based on producing the lowest Zakat obligation.

### R4. Interactive Card & Cross-Host UX
- Cards (`ZakatResultCard`, `MethodologyComparisonCard`, `SessionProgressCard`, `NisabCard`) must render cleanly in light and dark themes on desktop and mobile with zero clipped text and zero WCAG 2.1 AA violations.
- Expanding **Review inputs** or **Compare assets** must show exact entered vs. counted amounts without sending unintended chat messages.
- External links to `zakatflow.org` must display the privacy warning first and open only on explicit user click.
- Text-only clients must receive the exact same figures and explanations without broken UI references.

---

## 4. Product Success Metrics

| Metric | Definition | Why It Matters |
| :--- | :--- | :--- |
| **Correct / Eligible Attempts** | Share of runs using the right tools, clarifications, field mappings, and exact final totals. | Core measure of end-to-end conversational trustworthiness. |
| **Unaccounted / Supplied Amounts** | Share of user-mentioned amounts that neither reached their field nor were clarified/explained. | Target: **0%**. A silently dropped asset causes an incorrect Zakat payment. |
| **Corrections Made / Attempted** | Accuracy when a user revises an earlier figure mid-conversation. | Prevents silent double-counting in multi-turn intake. |
| **Unnecessary Question Turns / Complete Cases** | Turns that block a finished estimate to ask an unneeded question. | Keeps the UX crisp and respectful of user time. |
| **Unsupported Request Refusal Rate** | Share of fatwa, payment, and credential prompts refused without invoking calculation/session/report tools. | Target: **100%**. Protects legal, privacy, and religious integrity. |
| **Host Check Pass Rate** | Pass status on every row of [`HOST_CHECKS.md`](../../apps/chatgpt-widget/HOST_CHECKS.md) across ChatGPT and Claude after widget/tool deploys. | Ensures real-host behavior matches simulated CI checks. |

---

## 5. Explicit Non-Goals

- **No evaluating real user conversations:** Public MCP traffic is stateless and unstored; evals run strictly on versioned synthetic cases.
- **No claiming API evals equal ChatGPT/Claude host behavior:** Model API runs measure our prompt/tool quality, while live host checklists verify host-specific card rendering and system prompt interactions.
- **No modifying expected outcomes to chase a green build:** Expected corpus outcomes change only if the underlying scholarly or product intent was wrong — never to paper over a failing build.

---

## 6. Verification Cadence

- **On every Pull Request (CI):** Deterministic conversation reachability & parser-gap checks, widget unit tests, and Playwright rendering + accessibility tests.
- **Before prompt/model/tool releases:** Multi-attempt live model evaluation runs against the versioned synthetic corpus (`BASELINE.md`).
- **After every production MCP/widget deploy:** Live bundle hash verification (`live-check.mjs`) and the real ChatGPT & Claude cross-host checklist (`HOST_CHECKS.md`).
