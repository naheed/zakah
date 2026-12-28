# Sub-PRD: ZakatFlow Web Application (`zakatflow.org`)

> **Parent PRD:** [ZakatFlow Canonical Master PRD](ZAKATFLOW_PRD.md)  
> **Product Strategy:** [ZakatFlow Product Strategy](../PRODUCT_STRATEGY.md)  
> **Status:** Shipped & Active (`apps/web`)  
> **Technical Architecture:** [Engineering Design](../../apps/web/docs/ENGINEERING_DESIGN.md) · [Presentation & Export Architecture](../architecture/PRESENTATION_DATA.md)

---

## 1. Who We Are Solving For

The ZakatFlow web application serves **modern Muslim households and individuals** who want a calm, private, auditable workspace to complete their annual Zakat obligation — especially when their wealth spans investments, retirement plans, real estate, metals, crypto, trusts, or a business.

It also serves **scholars and community leaders** who want to inspect, compare, and audit how nine methodologies behave on a concrete family portfolio before recommending a tool to their congregation.

---

## 2. Web Product Goals (Outcomes We Pursue)

1. **Complete, confident annual filings:** Help households with complex portfolios go from raw account balances to a verified, saved annual Zakat report in 10–15 minutes.
2. **Full auditability without spreadsheets:** Let users trace every gross dollar to Zakat due, deducted liabilities, exempt holdings, or retained wealth — and export standalone PDF/CSV records.
3. **Ongoing lunar-year (Hawl) stewardship:** Help givers track Zakat payments and receipts across the year without losing multi-year history.

---

## 3. Core Product Requirements & User Journeys

### R1. Three Entry Paths (Start However You Are Comfortable)
- **Manual Guided Entry (Quick Estimate or Detailed Wizard):** Walk step-by-step through only the asset categories relevant to your household (progressive disclosure), or enter high-level totals for a fast estimate.
- **Statement Upload (AI-Assisted Extraction):** Upload bank or brokerage statements to extract balances automatically. We do not keep raw files, and Google keeps them for 55 days to detect misuse; users review and confirm every extracted figure before it counts.
- **Bank Sync (Read-Only):** Connect financial accounts to pull current balances and holdings — read-only access, never login credentials.

### R2. Transparent Multi-Methodology Calculation & Exploration
- **Nine Built-in Methodologies:** Sheikh Joe Bradford (default), AMJA, Imam Tahir Anwar, Dr. Yusuf Al-Qaradawi, Hanafi, Shafi'i, Maliki, Hanbali, and one for the UK based on NZF's published guidance — switchable at any time via a persistent indicator.
- **Methodology page (`/methodology`):** Choose a methodology and read only its rules, with their reasons and sources. One section shows the four questions on which methodologies differ most, and an example family shows the result of every methodology.
- **Live Daily Nisab:** Applies the Nisab standard (`gold` or `silver`) of the selected methodology using daily metal prices, with an option to override in Settings.

### R3. "Show Your Work" Reports, Exports & Hawl Tracking
- **Visual Flow Conservation:** Interactive Sankey diagram dividing gross assets into Zakat due, deducted liabilities, exempt holdings, and retained wealth.
- **Standalone Annual Records:** Printer-ready PDF report and formula-friendly CSV worksheet carrying inline scholarly basis.
- **Hawl & Donation Tracking:** Log payments across the lunar year (with optional receipt scanning) and maintain encrypted year-over-year history when signed in. A saved report opens only in the browser that saved it, because its key never leaves that browser.

---

## 4. How Our Product Principles Shape the Web App

Every major product decision on `zakatflow.org` traces directly to the **"Even Over" Product Principles** in [Product Strategy](../PRODUCT_STRATEGY.md#4-product-principles-even-over-tie-breakers):

| Web Product Decision | Driving Principle | Trade-Off We Accepted |
| :--- | :--- | :--- |
| **Nine full methodologies + progressive disclosure across 10+ asset classes + review-before-apply AI uploads** | **P1:** Scholarly fidelity *even over* effortless simplicity | More steps for complex portfolios and an explicit review step after uploads, rather than silently guessing or hiding valid scholarly differences. |
| **Sankey conservation chart, inline scholarly explanations, and neutral side-by-side comparisons** | **P2:** Neutral transparency *even over* conversion & optimization framing | No "lowest Zakat" badges, no playful gamification, and no embedded donation checkout — prioritizing spiritual integrity over growth hooks. |
| **No login wall (browser Guest Vault), Privacy Shield blur mode, and immediate PDF disposal** | **P3:** Data minimization & anonymous entry *even over* rich personalization | Fewer registered accounts and no stored original statements for re-parsing later, in exchange for immediate trust and low-friction anonymous entry. |
| **Two-tier cloud encryption: Managed default + Sovereign 12-word phrase opt-in** | **P4:** Recoverable safety *even over* mandatory zero-knowledge purity | Rather than forcing every family to manage a seed phrase (risking permanent data loss), Managed mode enables account recovery while encrypting data in the browser; privacy maximalists opt into Sovereign mode. |

---

## 5. Non-Negotiable Constraints & Quality Bars

- **Exact calculation parity:** Web UI totals, Sankey flows, PDF reports, CSV exports, and AI assistant outputs must match to the cent for identical inputs and methodology.
- **Calculations, never fatwas:** Every report and methodology page attributes rules to published scholarly sources and reminds users to consult a qualified scholar for personal rulings.
- **Honest encryption framing:** Copy explicitly distinguishes Managed vs. Sovereign modes (never overclaiming zero key custody in Managed mode) and states Plaid's read-only boundary.
- **WCAG 2.1 AA accessibility & Dignified Guide voice:** Accessibility is a release gate across all public pages; UI copy uses calm, ESL-friendly English with zero emojis in production UI.
- **Permanently free & open source (AGPL-3.0):** Every asset class, methodology, and export is free with zero ads.

---

## 6. Explicit Non-Goals (What the Web App Chose NOT to Do)

- **No donation checkout or payment rails:** Users calculate and log their obligation here and donate directly to recipients or charities they choose.
- **No "optimize for lowest Zakat" nudges:** Methodology comparisons never highlight a cheaper obligation as better.
- **No storing uploaded PDFs or training AI on user finances:** We do not keep the file. Google Gemini (paid service) keeps it for 55 days to detect misuse, and does not train on it.
- **No paywalls, premium tiers, or charity affiliate commissions.**

---

## Related Documents

- **Master & Sibling PRDs:** [Canonical Master PRD](ZAKATFLOW_PRD.md) · [AI Assistants (MCP) Sub-PRD](mcp-ai-assistants.md) · [ZMCS Standard Sub-PRD](zmcs-standard.md)
- **Methodology & Jurisprudence:** [ZMCS v1.4.0 Specification](../../apps/web/docs/ZMCS_SPECIFICATION.md) · [Zakat Jurisprudence](../../apps/web/docs/ZAKAT_JURISPRUDENCE.md) · [Contributing a Methodology](../../apps/web/docs/CONTRIBUTING_METHODOLOGY.md)
- **Engineering & Security:** [Engineering Design](../../apps/web/docs/ENGINEERING_DESIGN.md) · [Security Policy](../../apps/web/docs/SECURITY.md) · [Privacy Copy Framing](../../apps/web/docs/COPY_FRAMING.md)
