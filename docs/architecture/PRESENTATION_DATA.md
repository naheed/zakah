# Architecture: Presentation, Data Flow & Export

Technical reference for how `apps/web` renders calculation results, persists encrypted user data, and maintains strict parity across Web UI, PDF, and CSV exports.

> For user-facing product requirements and design trade-offs, see [Web App Sub-PRD](../PRDs/web-app.md).

---

## 1. Presentation Parity

`apps/web` consumes `ZakatCalculationResult` directly from `@zakatflow/core` and normalizes display rows through shared helpers (`apps/web/src/lib/reportRows.ts`). This enforces **exact numeric parity** across three outputs:

1. **Interactive Web Report** (breakdown tables + Sankey conservation diagram)
2. **PDF Report** (`ZakatPDFDocumentV2`)
3. **CSV Worksheet Export**

<img src="../images/web-worked-out.png" alt="The list of what counts and what is taken off: $137,000 counts, $8,000 of debts is taken off, and $129,000 is Zakatable" width="480">

*The same rows are in the report, the PDF and the CSV file. This is the Ahmed family of the Methodology page, by Sheikh Joe Bradford's method.*

---

## 2. The Sankey Chart (Flow Conservation)

`ZakatSankeyChart` renders a visual conservation proof so users can audit where every gross asset dollar goes.

<img src="../images/web-flow-chart.png" alt="Flow chart from five kinds of assets, $700,000 in all, to $3.2K of Zakat, $125.8K retained, $8K of liabilities and $563K that is not Zakatable" width="560">

*The same family. $3,225 + $125,775 + $8,000 + $563,000 = $700,000.*

### Conservation Invariant
```text
Gross Assets = Zakat Due + Retained Wealth + Deducted Liabilities + Exempt Assets
```

### Nodes & Links
- **Assets (Sources):** Dynamically generated from non-zero asset categories.
- **Zakat Due (Target):** Obligatory Zakat (2.5% lunar, 2.577% solar, or asset-class override such as Al-Qaradawi's 10% net rental income). Always sorted to the top.
- **Retained Wealth (Target):** `Net Zakatable Asset - Zakat Contribution - Proportional Liability`.
- **Deducted Liabilities (Target):** Rendered only when `totalLiabilities > 0`, distributed proportionally across zakatable assets.
- **Exempt Assets (Target):** `Gross Asset - Zakatable Portion` (for example, primary residence, under-59½ retirement under Bradford, or the 70% non-zakatable portion of passive stocks under the 30% proxy). Always sorted to the bottom.

---

## 3. Local-First State & Two-Tier Encryption

`apps/web` computes all Zakat calculations locally in the browser and encrypts persisted user data client-side before it reaches cloud storage:

- **Wizard & Guest Vault:** Active form state is managed in React and stored in a session-encrypted browser vault (AES-256-GCM via Web Crypto `SubtleCrypto`) so users can calculate without creating an account.
- **Saved report prices:** A report is stored with the gold and silver prices it was calculated with. Opening it uses those prices and saves nothing. It is saved again only when an answer changes or the person selects **Update to today's prices**. Reports saved without prices use the prices of the day they were last saved.
- **Signed-In Cloud Persistence (Two-Tier Encryption):** Reports, accounts, bank data and donations are encrypted in the browser with AES-256-GCM before they are written to Postgres. Reports have a key of their own, which stays in the browser that made it (`useEncryptionKeys.ts`). They open only there, whichever mode the account uses. For everything else:
  - **Managed Mode (Default):** User's symmetric key is stored in `user_profiles` under Postgres Row Level Security so account recovery works across devices.
  - **Sovereign Mode (Opt-in):** User's symmetric key is wrapped with a 12-word BIP-39 recovery phrase (`@scure/bip39` with the English wordlist — no Node `Buffer` polyfill required).
- **Plaid Tokens:** Encrypted with per-user derived AES-256-GCM keys and revoked via Edge Function cascade on disconnect or account deletion. See [Plaid User-Key Encryption](../../apps/web/docs/PLAID_USER_KEY_ENCRYPTION.md).

The MCP server handles data in its own way. See [MCP Server Architecture](MCP_SERVER.md).

---

## 4. Export Pipeline (PDF & CSV)

### PDF Export (`@react-pdf/renderer`)
- Renders `ZakatPDFDocumentV2` client-side so financial inputs never leave the browser to generate a PDF.
- Shares row definitions with the web breakdown to preserve parity across asset classes, methodology attribution, and Nisab details.
- Imports `@zakatflow/core` strictly via ESM for Vite production build compatibility.

### CSV Export
- Produces a formula-friendly worksheet containing **Inputs**, **Gross Assets**, **Deducted Liabilities**, **Calculated Zakat**, and inline **Methodology & Scholarly Basis** annotations.
- Designed to stand alone as an offline annual record without requiring the user to return to `zakatflow.org` to verify how a figure was computed.
