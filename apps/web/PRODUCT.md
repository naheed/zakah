# ZakatFlow Web Application — Product Guide

> **Surface:** [zakatflow.org](https://zakatflow.org) (`apps/web`)  
> **Last Updated:** December 24, 2026  
> **Product Strategy:** See [ZakatFlow Product Strategy](../../docs/PRODUCT_STRATEGY.md) for the canonical ecosystem strategy and 5 "Even Over" product principles.  
> **Technical Architecture:** See [Engineering Design](docs/ENGINEERING_DESIGN.md) and [Presentation & Export Architecture](../../docs/architecture/PRESENTATION_DATA.md).

---

## 1. Who We Are Solving For

The ZakatFlow web application is designed for **modern Muslim households and individuals** who want a calm, private, auditable workspace to complete their annual Zakat obligation — especially when their wealth spans investments, retirement plans, real estate, metals, crypto, trusts, or a business.

It also serves **scholars and community leaders** who want to inspect, compare, and audit how eight methodologies behave on a concrete family portfolio before recommending a tool to their community.

---

## 2. Web Product Goals (Outcomes We Pursue)

1. **Complete, confident annual filings:** Help households with complex portfolios go from raw account balances to a verified, saved annual Zakat report in 10–15 minutes.
2. **Full auditability without spreadsheets:** Let users trace every gross dollar to Zakat due, deducted liabilities, exempt holdings, or retained wealth — and export standalone PDF/CSV records.
3. **Ongoing lunar-year (Hawl) stewardship:** Help givers track Zakat payments and receipts across the year without losing multi-year history.

---

## 3. Core User Journeys

### Start However You Are Comfortable (Three Entry Paths)
1. **Manual Guided Entry (Quick Estimate or Detailed Wizard):** Walk step-by-step through only the asset categories that apply to you, or enter high-level totals for a fast estimate.
2. **Statement Upload (AI-Assisted Extraction):** Upload bank or brokerage statements to extract balances automatically. Raw files are discarded immediately; you review and confirm every extracted figure before it counts.
3. **Bank Sync (Read-Only):** Connect financial accounts to pull current balances and holdings without manual typing — read-only access, never login credentials.

### Choose, Inspect, and Compare Methodologies
- **Eight Official Methodologies:** Sheikh Joe Bradford (default), AMJA, Imam Tahir Anwar, Dr. Yusuf Al-Qaradawi, Hanafi, Shafi'i, Maliki, and Hanbali.
- **Theory vs. Practice Explorer (`/methodology`):** Compare any two methodologies side-by-side — both their scholarly principles and their live calculated impact on the canonical Ahmed Family case study.
- **Live Daily Nisab:** Applies the Nisab standard (`gold` or `silver`) associated with your chosen methodology using daily metal prices, with an option to override in Settings.

### Understand Every Dollar & Track Giving
- **Visual Flow Conservation:** Interactive Sankey diagram dividing gross assets into Zakat due, deducted liabilities, exempt holdings, and retained wealth.
- **Standalone Annual Records:** Printer-ready PDF report and formula-friendly CSV worksheet carrying inline scholarly basis.
- **Hawl & Donation Tracking:** Log payments throughout the year (with optional receipt scanning) and track progress against your annual obligation.

---

## 4. How Our Product Principles Shape the Web App

Every major product decision on `zakatflow.org` traces directly to the **"Even Over" Product Principles** in [Product Strategy](../../docs/PRODUCT_STRATEGY.md#4-product-principles-even-over-tie-breakers):

| Web Product Decision | Driving Principle | Trade-Off We Accepted |
| :--- | :--- | :--- |
| **8 full methodologies + progressive disclosure across 10+ asset classes + review-before-apply AI uploads** | **P1:** Scholarly fidelity *even over* effortless simplicity | More steps for complex portfolios and an explicit review step after uploads, rather than silently guessing or hiding valid scholarly differences. |
| **Sankey conservation chart, inline scholarly explanations, and neutral side-by-side comparisons** | **P2:** Neutral transparency *even over* conversion & optimization framing | No "lowest Zakat" badges, no playful gamification, and no embedded donation checkout — prioritizing spiritual integrity over growth hooks. |
| **No login wall (browser Guest Vault), Privacy Shield blur mode, and immediate PDF disposal** | **P3:** Data minimization & anonymous entry *even over* rich personalization | Fewer registered accounts and no stored original statements for re-parsing later, in exchange for immediate trust and low-friction anonymous entry. |
| **Two-tier cloud encryption: Managed default + Sovereign 12-word phrase opt-in** | **P4:** Recoverable safety *even over* mandatory zero-knowledge purity | Rather than forcing every family to manage a seed phrase (risking permanent data loss), Managed mode enables account recovery while encrypting data in the browser; privacy maximalists opt into Sovereign mode. |

---

## 5. Non-Negotiable Constraints & Quality Bars

These are invariants on `zakatflow.org` — not negotiable trade-offs:

- **Exact calculation parity:** Web UI totals, Sankey flows, PDF reports, CSV exports, and AI assistant outputs must match to the cent for identical inputs and methodology.
- **Calculations, never fatwas:** Every report and methodology page attributes rules to published scholarly sources and reminds users to consult a qualified scholar for personal rulings.
- **Honest encryption framing:** Copy explicitly distinguishes Managed vs. Sovereign modes (never overclaiming zero key custody in Managed mode) and states Plaid's read-only boundary.
- **WCAG 2.1 AA accessibility & Dignified Guide voice:** Accessibility is a release gate across all public pages; UI copy uses calm, ESL-friendly English with zero emojis in production UI.
- **Permanently free & open source (AGPL-3.0):** Every asset class, methodology, and export is free with zero ads.

---

## 6. Explicit Non-Goals (What the Web App Chose NOT to Do)

- **No donation checkout or payment rails:** You calculate and log your obligation here; you donate directly to recipients or charities you choose.
- **No "optimize for lowest Zakat" nudges:** Methodology comparisons never highlight a cheaper obligation as better.
- **No storing uploaded PDFs or training AI on user finances:** Statements are extracted ephemerally and discarded.
- **No paywalls, premium tiers, or charity affiliate commissions.**

---

## Related Documents

- **Product Strategy & Companion Surface:** [ZakatFlow Product Strategy](../../docs/PRODUCT_STRATEGY.md) · [AI Assistants (MCP) Product Guide](../mcp-server/PRODUCT.md)
- **Methodology & Jurisprudence:** [ZMCS v1.1.0 Specification](docs/ZMCS_SPECIFICATION.md) · [Zakat Jurisprudence](docs/ZAKAT_JURISPRUDENCE.md) · [Contributing a Methodology](docs/CONTRIBUTING_METHODOLOGY.md)
- **Engineering & Security:** [Engineering Design](docs/ENGINEERING_DESIGN.md) · [Security Policy](docs/SECURITY.md) · [Privacy Copy Framing](docs/COPY_FRAMING.md)
