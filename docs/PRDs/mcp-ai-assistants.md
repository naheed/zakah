# Sub-PRD: ZakatFlow for AI Assistants (MCP)

> **Parent PRD:** [ZakatFlow Canonical Master PRD](ZAKATFLOW_PRD.md)  
> **Product Strategy:** [ZakatFlow Product Strategy](../PRODUCT_STRATEGY.md)  
> **Status:** Shipped & Active (`https://mcp.zakatflow.org/mcp` — ChatGPT · Claude · Gemini · Any MCP Client)  
> **Engineering & Setup:** [MCP Server Architecture](../architecture/MCP_SERVER.md) · [Interactive Chat Widgets Architecture](../architecture/CHATGPT_APPS_SDK.md) · [Claude Connector Guide](../claude-connector.md)

---

## 1. Problem Statement

Every Ramadan, millions of Muslims ask ChatGPT, Claude, or Gemini to help calculate their Zakat. Left on its own, a general-purpose LLM fails at Zakat in four high-stakes ways:

1. **Silent arithmetic & Nisab hallucinations:** Models quote outdated gold/silver prices or miscalculate 30% equity proxies and debt deductions.
2. **Conflating schools of thought:** Ungrounded assistants mix Hanafi jewelry rules with Shafi'i debt rules in the same calculation — producing a methodology no scholar actually holds.
3. **Walls of uncheckable text:** Users cannot easily verify which assets were included, which were discounted, or how another scholar's ruling would change the outcome.
4. **Invasive or poorly routed conversations:** Unguided assistants ask for unnecessary personal details (exact birthdates, account info) or interrupt users with generic menus even after they already shared their numbers.

---

## 2. Who We Are Solving For

- **The Conversational Giver:** Prefers typing *"I have $25k cash, $40k in index funds, and $3k on my credit card — what's my Zakat under Bradford?"* instead of filling out a multi-page form.
- **The Curious Comparer:** Wants to see how Hanafi, Shafi'i, AMJA, and Bradford treat their specific portfolio side-by-side before deciding how to proceed.
- **The Guided Beginner:** Says *"Can you help me calculate my Zakat?"* and wants a calm, step-by-step intake without being overwhelmed by 15 questions at once.
- **The Scholarly Learner:** Asks *"How does Maliki treat gold jewelry and debt?"* and wants an accurate, cited explanation without an unsolicited calculation.

---

## 3. AI Assistant Goals (Outcomes We Pursue)

1. **Zero-hallucination conversational calculations:** Deliver exact, auditable Zakat answers directly inside ChatGPT, Claude, and Gemini with zero dropped or double-counted user inputs.
2. **Low-friction, high-clarity multi-turn UX:** Route first requests directly (no unnecessary welcome menus) and ask only the minimum clarifying questions needed to avoid silent miscalculations.
3. **Smooth handoff when deeper records are needed:** Let users finish in chat when that is enough, or jump in one click to `zakatflow.org` when they need PDF/CSV reports, Sankey charts, or multi-year tracking.

---

## 4. Core Product Requirements & Conversational Experiences

- **R1 — Direct Calculation & Audit (`ZakatResultCard`):** Compute deterministically across all asset classes and liabilities, rendering live Nisab status, expandable **Review inputs** (entered vs. counted amounts), ruling explanations, and one-click **Edit inputs** follow-ups. Text-only clients (Claude Code, Gemini CLI) receive identical figures in clean text.
- **R2 — Side-by-Side Methodology Comparison (`MethodologyComparisonCard`):** Compare 2 to 4 methodologies on identical inputs, with a selectable reference method and an expandable **Asset Matrix** showing *why* numbers differ.
- **R3 — Guided Step-by-Step Sessions (`SessionProgressCard`):** Provide a temporary 30-minute session supporting add, correct (replacing rather than summing), remove, and skip — transparently flagging provisional subtotals when a category is unanswered or skipped, or an amount may already be part of another balance. A corrected estimate or session names the total it replaces, the difference and everything that changed.
- **R4 — Live Nisab & Scholarly Rule Lookups (`NisabCard`):** Surface daily gold/silver spot prices, methodology-specific Nisab thresholds, and cited fiqh rules without asking for personal balances.
- **R5 — Optional Chat-to-Web Report Handoff:** Generate a pre-filled `zakatflow.org` report link only when helpful or requested, showing a clear privacy warning that anyone with the link can see the figures before opening. The report is encrypted inside the link, which opens for 90 days or until someone turns it off.
- **R6 — Cross-Host Packaging:** Support Claude through its directory or a custom connector (`docs/claude-connector.md`), ChatGPT via the OpenAI Portable Agent Plugin (`apps/openai-plugin`), and Gemini / any MCP client over Streamable HTTP or local Stdio.

---

## 5. How Our Product Principles Shape the Chat Experience

Every deliberate conversational trade-off echoes the **"Even Over" Product Principles** in [Product Strategy](../PRODUCT_STRATEGY.md#4-product-principles-even-over-tie-breakers):

| Conversational UX Decision | Driving Principle | Trade-Off We Accepted |
| :--- | :--- | :--- |
| **Clarify material ambiguities (passive vs. active stocks, wearable jewelry vs. bullion, debts due now) before calculating** | **P1:** Scholarly fidelity *even over* effortless simplicity | Sometimes adds one clarifying turn instead of guessing immediately — preventing silent multi-thousand-dollar errors. |
| **Never assume a methodology or recommend one by lowest dollar amount; keep text complementary to cards** | **P2:** Neutral transparency *even over* conversion & optimization framing | No "lowest Zakat" callouts or persuasive nudges; concise text that lets the verifiable card speak for itself. |
| **Stateless zero-account access, 30-minute ephemeral sessions, and asking *"under 59½?"* instead of exact age** | **P3:** Data minimization & anonymous entry *even over* rich personalization | No cross-day AI memory or automatic annual reminders in chat, in exchange for zero sign-up friction and zero stored PII. |
| **Complete calculations and 4 native interactive cards directly inside ChatGPT & Claude; route first requests with no welcome menu** | **P5:** Finishing where users already are *even over* owning the web session | Users can complete their entire Zakat estimate without ever visiting `zakatflow.org`, and we absorb the cost of cross-host evals and widget checks. |

---

## 6. Non-Negotiable Constraints & Quality Bars

- **Cross-surface calculation parity:** Identical inputs and methodology must yield the exact same dollar result as `zakatflow.org`, PDF, and CSV exports.
- **Calculations, never fatwas:** Every response treats outputs as mathematical calculations based on published methodologies and declines requests for personal fatwas.
- **Hard privacy & security boundaries:** Zero outbound network calls from chat widget iframes; 100% refusal (without calling calculation/session/report tools) on credentials, SSNs, or payment requests; explicit privacy warning before opening report links.
- **Cross-host accessibility & verification:** Zero WCAG 2.1 AA violations in widgets; every release affecting tools or cards must pass deterministic conversation evals, Playwright rendering checks, live bundle hash verification, and [`HOST_CHECKS.md`](../../apps/chatgpt-widget/HOST_CHECKS.md).

---

## 7. Explicit Non-Goals (What AI Assistants Chose NOT to Do)

- **No issuing fatwas or tax/legal advice:** Politely declined with a referral to a qualified scholar or tax professional.
- **No moving money or executing donations:** Zero payment or bank-transfer capabilities.
- **No accepting bank logins, card numbers, or government IDs:** Refused without echoing placeholders or passing them to any tool.
- **No duplicating heavy web workflows inside chat:** Plaid bank sync, multi-page PDF statement uploads, encrypted multi-year vaults, and donation receipt tracking stay on `zakatflow.org`.

---

## Related Documents

- **Master & Sibling PRDs:** [Canonical Master PRD](ZAKATFLOW_PRD.md) · [Web App Sub-PRD](web-app.md) · [ZMCS Standard Sub-PRD](zmcs-standard.md) · [Evaluation Sub-PRD](eval-infrastructure.md)
- **End-User Setup:** [Claude Connector Guide](../claude-connector.md)
- **Engineering & Deployment:** [MCP Server Architecture](../architecture/MCP_SERVER.md) · [Interactive Chat Widgets Architecture](../architecture/CHATGPT_APPS_SDK.md) · [MCP Server README](../../apps/mcp-server/README.md) · [OpenAI Plugin README](../../apps/openai-plugin/README.md)
