# ZakatFlow Web Application — Product Guide

> **Surface:** [zakatflow.org](https://zakatflow.org) (`apps/web`)  
> **Last Updated:** December 24, 2026  
> **Product Strategy:** See [ZakatFlow Product Strategy](../../docs/PRODUCT_STRATEGY.md) for ecosystem-wide first principles and non-goals.  
> **Technical Architecture:** See [Engineering Design](docs/ENGINEERING_DESIGN.md) and [Presentation & Export Architecture](../../docs/architecture/PRESENTATION_DATA.md) for engineering details.

---

## 1. Who We Are Solving For

The ZakatFlow web application is designed for **modern Muslim households and individuals** who want a calm, private, auditable workspace to complete their annual Zakat calculation — especially when their wealth extends beyond a single bank account into investments, retirement plans, real estate, metals, crypto, trusts, or a business.

It also serves **scholars and community leaders** who want to inspect, compare, and verify how eight distinct methodologies behave on a concrete family portfolio before recommending a tool to their community.

---

## 2. Core User Journeys

### Start However You Are Comfortable (Three Entry Paths)
Different users have different comfort levels with financial tools. We intentionally support three entry paths that all feed the exact same calculation:

1. **Manual Guided Entry (Quick Estimate or Detailed Wizard):** Walk step-by-step through only the asset categories that apply to you (progressive disclosure), or enter high-level totals for a fast estimate.
2. **Statement Upload (AI-Assisted Extraction):** Upload bank or brokerage statements to extract balances automatically. Raw files are processed ephemerally and discarded; you review and confirm every extracted figure before it counts.
3. **Bank Sync (Read-Only):** Connect financial accounts to pull current balances and holdings without manual typing — read-only access, never login credentials.

### Choose and Compare Scholarly Methodologies
- **Eight Official Methodologies:** Sheikh Joe Bradford (default), AMJA, Imam Tahir Anwar, Dr. Yusuf Al-Qaradawi, Hanafi, Shafi'i, Maliki, and Hanbali.
- **Persistent Context:** An always-visible methodology indicator lets you switch opinions at any time and see immediately how the rules affect your portfolio.
- **Theory vs. Practice Explorer (`/methodology`):** Compare any two methodologies side-by-side — both their scholarly principles and their live calculated impact on the canonical Ahmed Family case study.
- **Live Daily Nisab:** Automatically fetches daily gold and silver spot prices and applies the Nisab standard (`gold` or `silver`) associated with your chosen methodology, with an option to override in Settings.

### Understand Every Dollar ("Show Your Work")
- **Visual Flow Conservation:** An interactive Sankey diagram shows how gross assets divide into Zakat due, deducted liabilities, exempt holdings, and retained wealth — so nothing feels hidden behind a black box.
- **Contextual Scholarly Explanations:** Inline tooltips explain *why* an asset is zakatable or exempt under your active methodology (for example, why passive ETFs use a 30% proxy under Bradford vs. dividends-only under AMJA, or why inactive land is exempt annually under Bradford).
- **Standalone Annual Records:** Export a printer-ready PDF report or formula-friendly CSV worksheet that includes your inputs, breakdown, and scholarly basis for personal records or family review.

### Track Giving Across the Lunar Year (Hawl)
- Log Zakat payments throughout the year (with optional receipt scanning), monitor progress against your annual obligation, and maintain year-over-year history when signed in.

---

## 3. Deliberate Product Decisions (Web)

| Decision | User Problem It Solves | Why This Choice |
| :--- | :--- | :--- |
| **No login wall (Guest Vault by default)** | First-time visitors hesitate to create an account before trusting a financial tool. | Users can run a full calculation, compare methodologies, and export PDF/CSV reports without signing in; session data stays encrypted in the browser. |
| **Progressive disclosure across 10+ asset classes** | Showing crypto, trusts, and business inventory to a student with only a checking account creates overwhelm. | Users select only the categories relevant to their household; advanced sections stay out of the way until needed. |
| **Two-tier cloud encryption (Managed + Sovereign)** | Users want multi-device history without losing everything if they misplace a recovery phrase — while privacy-maximalists want sole key control. | Data is encrypted in the browser before storage in both tiers. Managed mode allows account recovery; Sovereign mode wraps the key with a 12-word phrase only you hold. |
| **Privacy Shield blur mode** | People frequently calculate Zakat in shared rooms, masjids, or offices. | One click masks all dollar amounts on screen without closing the session. |
| **WCAG 2.1 AA accessibility as a release gate** | Zakat is an obligation for every eligible Muslim, including users relying on screen readers, keyboard navigation, or high contrast. | Accessibility is treated as a core quality requirement, not a post-launch polish item. |
| **Review-before-apply for AI uploads** | Automated document extraction can misclassify an IRA vs. a taxable brokerage account. | Extracted items always land in a review step so the user — not the AI — remains the source of truth. |

---

## 4. What We Chose NOT to Do (Web Non-Goals)

- **No donation checkout or payment rails:** We help you calculate and log your Zakat; you donate directly to the recipients or charities you trust.
- **No "optimize for lowest Zakat" recommendations:** Comparison views present scholarly differences neutrally; we never nudge users toward a smaller number.
- **No storing uploaded PDFs or training AI on user finances:** Documents are parsed and discarded immediately.
- **No paywalls, premium tiers, or ads:** Every asset class, methodology, and export is permanently free.
- **No hiding rule changes:** Every methodology configuration is publicly inspectable at [`/methodology/zmcs`](https://zakatflow.org/methodology/zmcs).

---

## 5. Companion Surfaces & Documentation

- **AI Assistants (ChatGPT, Claude, Gemini):** See [AI Assistants Product Guide](../mcp-server/PRODUCT.md) and [Claude Connector Guide](../../docs/claude-connector.md).
- **Methodology & Jurisprudence:** [ZMCS v1.1.0 Specification](docs/ZMCS_SPECIFICATION.md) · [Zakat Jurisprudence](docs/ZAKAT_JURISPRUDENCE.md) · [Contributing a Methodology](docs/CONTRIBUTING_METHODOLOGY.md).
- **Engineering & Security:** [Engineering Design](docs/ENGINEERING_DESIGN.md) · [Security Policy](docs/SECURITY.md) · [Privacy Copy Framing](docs/COPY_FRAMING.md).

> **Scholarly Boundary:** ZakatFlow provides mathematical calculations based on published methodologies — not fatwas, tax advice, or legal advice. Consult a qualified scholar for personal rulings.
