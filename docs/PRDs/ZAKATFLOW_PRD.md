# ZakatFlow — Canonical Master PRD

> **Status:** Living Master PRD (Single Source of Truth)  
> **Owner:** Product Lead  
> **Last Updated:** December 24, 2026  
> **Product Strategy Anchor:** [ZakatFlow Product Strategy](../PRODUCT_STRATEGY.md)

This is the **canonical Product Requirements Document** for the ZakatFlow ecosystem. It defines shared product goals, the five "Even Over" product principles, cross-surface requirements, non-negotiable constraints, and release gates — and delegates sub-product requirements to the dedicated sub-PRDs below.

Engineering designs, schemas, transports, and deployment runbooks live separately under [`docs/architecture/`](../architecture/).

---

## 1. Sub-Product PRD Directory

Every ZakatFlow sub-product has one authoritative sub-PRD anchored to this document:

| Sub-Product | Canonical Sub-PRD | Primary Users | Core Job to Be Done | Status | Architecture Companion |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Web Application** (`zakatflow.org`) | [Web App Sub-PRD](web-app.md) | Modern Household Givers, Scholars | Complete, audit, export, and track an annual Zakat obligation across 10+ asset classes with two-tier browser encryption. | Shipped & Active | [Engineering Design](../../apps/web/docs/ENGINEERING_DESIGN.md) · [Presentation & Export](../architecture/PRESENTATION_DATA.md) |
| **AI Assistants & MCP** (`mcp.zakatflow.org`) | [AI Assistants (MCP) Sub-PRD](mcp-ai-assistants.md) | Conversational Seekers in ChatGPT, Claude & Gemini | Calculate, compare methodologies, and check live Nisab natively inside AI chats via deterministic tools and 4 interactive cards. | Shipped & Active | [MCP Server Architecture](../architecture/MCP_SERVER.md) · [Chat Widgets Architecture](../architecture/CHATGPT_APPS_SDK.md) |
| **ZMCS Open Standard** (`@zakatflow/core`) | [ZMCS Standard Sub-PRD](zmcs-standard.md) | Scholars, Shariah Boards, Contributors | Represent Islamic Zakat jurisprudence as transparent, versioned, backward-compatible configuration data (`ZMCS v1.3.0`) auditable without reading code. | Shipped (`v1.1.0`) | [ZMCS Specification](../../apps/web/docs/ZMCS_SPECIFICATION.md) · [ZMCS Architecture](../architecture/ZMCS.md) |
| **Conversational & Multi-Host Evals** | [Evaluation Sub-PRD](eval-infrastructure.md) | Product & AI Engineering | Verify end-to-end conversational reliability, refusal boundaries, and real-host widget rendering across ChatGPT, Claude, and text-only MCP clients. | Shipped & Active | [Conversation Evals README](../../apps/mcp-server/evals/conversations/README.md) · [Host Checks](../../apps/chatgpt-widget/HOST_CHECKS.md) |

---

## 2. Ecosystem Goals (Outcomes We Pursue)

1. **Completed, confident obligations (North Star):** Grow the number of Muslims reaching a completed, verifiable Zakat calculation covering everything they own — whether on `zakatflow.org` or inside ChatGPT, Claude, or Gemini.
2. **Trustworthy AI-native Zakat guidance:** Achieve high conversational pass rates with **0%** silently dropped or double-counted user amounts across multi-turn chats.
3. **Scholarly auditability & community trust:** Earn independent scholarly audits across all 8 official methodologies so masjids, educators, and families can recommend ZakatFlow with integrity.

---

## 3. Shared Product Principles ("Even Over" Tie-Breakers)

All sub-PRDs inherit the five opinionated tie-breaking principles defined in [Product Strategy](../PRODUCT_STRATEGY.md#4-product-principles-even-over-tie-breakers). Each principle rejects a genuinely strong alternative:

| ID | Principle | Strong Alternative We Reject | Sub-PRDs Most Governed |
| :--- | :--- | :--- | :--- |
| **P1** | **Scholarly fidelity *even over* effortless simplicity** | One-size-fits-all 60-second calculator hiding juristic nuance. | Web, MCP, ZMCS, Evals |
| **P2** | **Neutral transparency *even over* conversion & optimization framing** | Fintech growth playbooks ("save on Zakat", streaks, embedded donation checkout). | Web, MCP, ZMCS, Evals |
| **P3** | **Data minimization & anonymous entry *even over* rich personalization** | Mandatory accounts, persistent AI memory, retained statements, demographic tracking. | Web, MCP, Evals |
| **P4** | **Recoverable safety *even over* mandatory zero-knowledge purity** | Mandatory 12-word recovery phrases for every signed-in user (risking permanent data loss). | Web |
| **P5** | **Finishing where users already are *even over* owning the web session** | Keeping full results inside `zakatflow.org` and using AI assistants only as teasers. | MCP, Evals |

---

## 4. Cross-Product Requirements (Shared Across All Surfaces)

Every sub-product must satisfy these cross-cutting requirements:

- **XR1 — Exact Cross-Surface Calculation Parity:** Given identical financial inputs, metal prices, and methodology, `zakatflow.org`, PDF reports, CSV worksheets, ChatGPT, Claude, Gemini, and text-only MCP clients must produce the exact same Zakat obligation to the cent.
- **XR2 — Methodology-Aware Daily Nisab:** Every surface uses daily gold and silver spot prices and defaults to the Nisab standard (`gold` or `silver`) defined by the selected methodology, transparently stating the pricing date (or clearly flagging when fallback reference prices are used).
- **XR3 — Seamless Chat-to-Web Handoff:** Users who start in ChatGPT, Claude, or Gemini can open their exact calculation on `zakatflow.org` in one click for PDF/CSV export, Sankey visualization, or encrypted saving — after an explicit warning that URL-encoded links carry the figures.
- **XR4 — Scholarly Attribution Everywhere:** Every methodology outcome must identify the named scholar or school and link to primary published sources; no methodology may be labeled "correct" or ranked by lowest dollar amount.
- **XR5 — Honest, Consistent Privacy Framing:** All surfaces follow [`apps/web/docs/COPY_FRAMING.md`](../../apps/web/docs/COPY_FRAMING.md) — distinguishing Managed vs. Sovereign browser encryption on web, read-only balance scope on Plaid, immediate disposal on statement uploads, and stateless/ephemeral processing on MCP.

---

## 5. Non-Negotiable Constraints & Quality Bars

These are invariants across the entire platform (not negotiable principles):

- **Calculations, never fatwas:** ZakatFlow applies published methodologies mathematically and never issues personal religious rulings, tax advice, or legal advice.
- **Primary-source fidelity:** Rulings are audited against primary texts and published fatwas — never copied from third-party calculator bugs.
- **Backward-compatible ZMCS evolution:** Minor ZMCS updates (`1.0.x` -> `1.1.0`) must never break or alter existing official or third-party `1.0.x` methodology configurations.
- **WCAG 2.1 AA accessibility & Dignified Guide voice:** Enforced as automated release gates on both public web pages and interactive chat widgets.
- **Zero-trust boundaries:** Zero outbound network calls from chat widget iframes; 100% refusal on fatwa, money-transfer, and credential/SSN prompts in AI assistants.
- **Permanently free & open source (AGPL-3.0):** Zero ads, zero paywalls, zero charity referral fees.

---

## 6. Explicit Ecosystem Non-Goals

ZakatFlow consciously chooses **not** to build:
1. Payment processing, donation checkout, or charity brokerage/commissions.
2. "Lowest Zakat" optimization recommendations or gamified giving streaks.
3. Tax deductibility, legal, or investment advice.
4. Storage of raw uploaded statements, bank credentials, SSNs, or exact birthdates.
5. AI model training on user financial data.

---

## 7. Release Gates & Open Initiatives

### Release Quality Gates
No user-facing change ships to production unless it passes:
1. Shared calculation core & rulebook parity suites (`@zakatflow/core` + `zmcs_compliance.test.ts`).
2. Web production build from repository root (`npm run build`) and accessibility checks.
3. MCP server tests, deterministic conversation evals, OpenAI plugin package validation, and widget Playwright/a11y checks.
4. Post-deploy live widget hash verification (`live-check.mjs`) and real ChatGPT/Claude checks ([`HOST_CHECKS.md`](../../apps/chatgpt-widget/HOST_CHECKS.md)) whenever chat tools or widgets change.

### Open Ecosystem Initiatives (Tracked in GitHub Issues)
Active roadmap priorities and issue statuses live exclusively in [GitHub Issues](https://github.com/naheed/zakah/issues) (never duplicated in static snapshot files), including:
- **Scholar Audit Program** (`zmcs-audit` issues) — Formal scholarly review across all 8 presets.
- **Immutable Frozen Annual Reports** ([#10](https://github.com/naheed/zakah/issues/10)) — Encrypted point-in-time historical snapshots.
- **UK & Canada Regional Support** ([#8](https://github.com/naheed/zakah/issues/8)) — GBP/CAD parity and regional retirement/tax-advantaged account mappings.
