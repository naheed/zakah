# ZakatFlow for AI Assistants (MCP) — Product Guide

> **Surface:** `https://mcp.zakatflow.org/mcp` (ChatGPT · Claude · Gemini · Any MCP Client)  
> **Last Updated:** December 24, 2026  
> **Product Strategy:** See [ZakatFlow Product Strategy](../../docs/PRODUCT_STRATEGY.md).  
> **Engineering & Operations:** See [MCP Server Architecture](../../docs/architecture/MCP_SERVER.md), [Interactive Chat Widgets Architecture](../../docs/architecture/CHATGPT_APPS_SDK.md), and [Claude Connector Guide](../../docs/claude-connector.md).

---

## 1. The Problem We Are Solving

Every Ramadan, millions of Muslims ask ChatGPT, Claude, or Gemini to help calculate their Zakat. Left on its own, a general-purpose LLM fails at Zakat in four high-stakes ways:

1. **Silent arithmetic & Nisab hallucinations:** Models routinely quote outdated gold/silver prices or miscalculate 30% equity proxies and debt deductions.
2. **Conflating schools of thought:** Without structured rules, an assistant mixes Hanafi jewelry rules with Shafi'i debt rules in the same answer — producing a methodology no scholar actually holds.
3. **Walls of uncheckable text:** Users cannot easily verify which assets were included, which were discounted, or how another scholar's ruling would change the outcome.
4. **Invasive or poorly routed conversations:** Unguided assistants ask for unnecessary personal details (exact birthdates, account details) or interrupt users with generic menus even after they already shared their numbers.

**ZakatFlow for AI Assistants solves this** by grounding ChatGPT, Claude, and Gemini in the exact same audited calculation engine (`@zakatflow/core`) that powers `zakatflow.org`, paired with interactive in-chat cards and strict conversational guardrails.

---

## 2. Who We Are Solving For

- **The Conversational Giver:** Someone who prefers typing *"I have $25k cash, $40k in index funds, and $3k on my credit card — what's my Zakat under Bradford?"* instead of filling out a multi-page form.
- **The Curious Comparer:** A user who wants to see how Hanafi, Shafi'i, AMJA, and Bradford treat their specific portfolio side-by-side before deciding how to proceed.
- **The Guided Beginner:** Someone who says *"Can you help me calculate my Zakat?"* and wants a calm, step-by-step conversation without being overwhelmed by 15 questions at once.
- **The Scholarly Learner:** A user asking *"How does Maliki treat gold jewelry and debt?"* who wants an accurate, cited explanation — not an unsolicited calculation.

---

## 3. Core Conversational Experiences

### 1. Direct Calculation & Verifiable Breakdown (`ZakatResultCard`)
When a user shares balances, ZakatFlow calculates deterministically across all major asset classes and liabilities. In ChatGPT and Claude, an interactive card renders the obligation, live Nisab status, an expandable **Review inputs** audit (showing raw entered amounts next to counted amounts), methodology explanations, and a one-click **Edit inputs** action. Text-only clients (such as Claude Code or Gemini CLI) receive the exact same figures in clean text.

### 2. Side-by-Side Methodology Comparison (`MethodologyComparisonCard`)
Users can compare 2 to 4 methodologies on the exact same portfolio in one turn, switch the reference methodology inside the card, and expand an **Asset Matrix** to see exactly *which* asset rule (jewelry, passive stocks, retirement, or debts) drives the difference.

### 3. Guided Step-by-Step Sessions (`SessionProgressCard`)
For users who prefer going one category at a time, ZakatFlow maintains a temporary 30-minute session supporting add, correct (replacing rather than double-counting), remove, and skip — transparently marking provisional subtotals if categories remain unanswered or need full calculation.

### 4. Live Nisab & Rule Lookups (`NisabCard`)
Users can check today's gold and silver spot prices and methodology-specific Nisab thresholds, or inspect any methodology's scholarly rules without sharing a single dollar of personal wealth.

### 5. Seamless Chat-to-Web Handoff
When a user wants a printable PDF, CSV worksheet, Sankey chart, or encrypted multi-year tracking, ZakatFlow generates a pre-filled `zakatflow.org` report link — after clearly warning that anyone who holds the link can see the embedded figures.

---

## 4. Deliberate Product Decisions (Conversational UX)

| Decision | Why We Made It | What It Prevents |
| :--- | :--- | :--- |
| **Route first requests directly — no welcome menus when amounts are given** | If a user provides numbers, they want an answer (or one targeted clarification), not an onboarding menu. If they ask a fiqh question, they want an explanation without being asked for balances. | Frustrating conversational friction and irrelevant tool triggers. |
| **Clarify only material ambiguities** | Passive ETFs vs. day-trading stocks, wearable gold jewelry vs. bullion, and debts due now vs. total mortgage balance materially change Zakat. Minor details do not. | Both silent miscalculations and annoying 10-question interrogations. |
| **Ask *"Under 59½, or not?"* — never exact age or birthdate** | Retirement exemption under Bradford depends solely on the 59½ threshold (and whether it is the first year of access). Exact age is unnecessary PII. | Collecting sensitive demographic data in chat logs. |
| **Complementary, not redundant text alongside cards** | When an interactive card already displays the breakdown, repeating every row in prose creates visual clutter and mobile fatigue. | Long walls of duplicate text in ChatGPT and Claude. |
| **Never assume a school or recommend one by lowest amount** | Selecting a methodology is a religious decision. Comparisons present differences neutrally and explain *why* numbers differ. | Nudging users toward "Zakat minimization." |
| **Stateless & zero-account by default** | Connecting ZakatFlow in Claude or ChatGPT requires zero sign-up; inputs are processed in memory and discarded immediately (30-minute TTL for step-by-step sessions). | Trust barriers and unnecessary server-side storage of financial figures. |
| **Evaluate real multi-turn conversations, not just unit math** | Passing backend math tests does not prove an AI assistant asks the right clarifying question or avoids dropping an entered asset. | Silent UX regressions when models, prompts, or host apps change. |

---

## 5. What We Chose NOT to Do (AI Assistant Non-Goals)

- **No issuing fatwas or personal religious rulings:** Requests like *"Give me a binding fatwa that I can skip Zakat this year"* are declined politely with a recommendation to consult a qualified scholar.
- **No moving money or executing donations:** ZakatFlow has no payment or transfer tools and refuses requests to debit accounts or send charity.
- **No accepting credentials or government IDs:** The assistant never asks for — and refuses to process — SSNs, bank logins, passwords, card numbers, or account numbers.
- **No outbound network calls from chat widgets:** Interactive cards are self-contained and sandboxed; external links to `zakatflow.org` open only when the user explicitly clicks them after reading the privacy notice.
- **No duplicating web complexity inside chat:** Heavy workflows (Plaid bank sync, multi-page PDF statement uploads, encrypted multi-year vaults, donation receipt tracking) live on `zakatflow.org`, reachable in one click via the report handoff.

---

## 6. Quality & Verification Bar

Every release affecting chat tools or widgets is held to three product quality gates:
1. **Deterministic & Model Conversation Evals:** Measures correct end-to-end outcomes, zero unaccounted/dropped amounts, accurate mid-chat corrections, minimal unnecessary question turns, and 100% refusal on unsupported requests. See [Conversational & Multi-Host Evaluation PRD](../../docs/PRDs/eval-infrastructure.md).
2. **Widget Rendering & Accessibility:** Automated desktop/mobile layout and WCAG 2.1 AA checks across light and dark themes.
3. **Real-Host Verification:** Standardized live checks in ChatGPT and Claude (web + mobile) documented in [`apps/chatgpt-widget/HOST_CHECKS.md`](../chatgpt-widget/HOST_CHECKS.md).

---

## Related Documents

- **End-User Setup:** [Claude Connector Guide](../../docs/claude-connector.md)
- **Engineering & Deployment:** [MCP Server Architecture](../../docs/architecture/MCP_SERVER.md) · [Interactive Chat Widgets Architecture](../../docs/architecture/CHATGPT_APPS_SDK.md) · [MCP Server README](README.md) · [OpenAI Plugin README](../openai-plugin/README.md)
