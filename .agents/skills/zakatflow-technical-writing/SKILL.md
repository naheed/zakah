---
name: zakatflow-technical-writing
description: Write, audit, and maintain ZakatFlow documentation, READMEs, specifications, methodology guides, and AI-agent copy to Google Developer Documentation and Stripe Docs standards while upholding Islamic jurisprudence (fiqh) precision, scholarly attribution, and ZMCS code fidelity.
---

# ZakatFlow Technical & Jurisprudential Writing Skill

Use this skill whenever you author, review, or update documentation in ZakatFlow — including `README.md`, product guides, ZMCS specifications, architecture docs, changelogs, `/methodology` and `/jurisprudence` website pages, wizard educational copy, and MCP/AI assistant descriptions.

ZakatFlow sits at the intersection of **open-source financial software** and **sacred Islamic worship**. Every document must satisfy two bars simultaneously:
1. **Google Developer Documentation & Stripe Docs engineering rigor** — clear, scannable, concrete, verified against the codebase.
2. **Islamic jurisprudence (*fiqh*) integrity** — respectful of valid scholarly differences (*ikhtilāf*), anchored in primary texts, and faithful to the live ZMCS presets.

---

## 1. Audience & Information Architecture (Stripe + Diátaxis)

Identify your primary audience and document type before writing a single sentence.

### Two Core Audiences

| Audience | Primary Goal | Tone & Depth | Key Surfaces |
| :--- | :--- | :--- | :--- |
| **The Giver (End User)** | Understand enough to fulfill their Zakat obligation with confidence. | Calm, reassuring, educational. Lead with **principles and outcomes** ("Personal jewelry is exempt under Shafi'i"). | `/methodology`, `/jurisprudence`, wizard intros, Claude/ChatGPT prompts |
| **The Contributor (Developer / Scholar)** | Verify how fiqh maps to code, run tools, or author/audit a preset. | Precise, direct, technical. Lead with **exact schema paths, commands, and types** (`assets.precious_metals.jewelry.zakatable`). | `README.md`, `ZMCS_SPECIFICATION.md`, `CONTRIBUTING.md`, `docs/architecture/*.md` |

### Four Document Types (Do Not Mix Them)
- **Quick Start / Tutorial**: Get a reader to a working outcome in under 5 minutes with copy-pasteable commands or prompts.
- **How-To Guide**: Task-oriented steps to solve a specific problem (e.g., connecting Claude to `mcp.zakatflow.org`, adding a ZMCS preset).
- **Reference**: Exhaustive, neutral, structured tables of parameters, tools, endpoints, and types (zero marketing adjectives).
- **Explanation / Jurisprudence**: Context, rationale, and comparative scholarly analysis across classical and contemporary sources.

### Product Docs vs. Architecture Docs (Google Product Lead Standard)
Maintain a strict separation between **Product** documents (`docs/PRODUCT_STRATEGY.md`, `docs/PRDs/ZAKATFLOW_PRD.md`, `docs/PRDs/*.md`) and **Architecture** documents (`docs/architecture/*.md`, `apps/web/docs/ENGINEERING_DESIGN.md`):

- **Product Docs** are written from a **Google Product Lead** perspective:
  - Start from **first principles**: the human, financial, and spiritual problem we are solving, and prioritized user personas (Jobs to Be Done).
  - Keep **four concepts strictly distinct** — never mix them under one heading:
    1. **Goals**: Measurable user or ecosystem **outcomes** we are trying to move.
    2. **Product Principles ("Even Over" Tie-Breakers)**: Opinionated trade-offs written as **"X *even over* Y"** where **Y is a genuinely strong, defensible alternative** another good PM could argue for. Apply the **Opposite Test**: if the opposite choice is obviously negligent (e.g., inconsistent math across surfaces, issuing fake fatwas, inaccessible UI), it is a **Constraint** or **Non-Goal**, *not* a Principle. Always echo the canonical 5 principles from `docs/PRODUCT_STRATEGY.md`.
    3. **Constraints / Quality Bars**: Non-negotiable **invariants and trust boundaries** (cross-surface calculation parity, "calculations not fatwas", WCAG 2.1 AA, primary-source fidelity, honest privacy framing).
    4. **Non-Goals ("What We Chose NOT to Do")**: Product spaces, features, or monetization models we consciously decline to pursue (and why).
  - Keep Product Docs free of infrastructure, framework, environment variable, Docker, or database implementation details — link to `docs/architecture/` instead.
- **Architecture Docs** hold system diagrams, transports, data flows, schemas, environment variables, security threat models, testing layers, and deployment runbooks.

### Progressive Disclosure (Stripe Pattern)
1. **Lead with what it does and why it matters** in 1–2 plain sentences.
2. **Show the fastest concrete path** (a runnable command, live URL, or example chat prompt) near the top.
3. **Layer depth below**: summary tables first, detailed prose second, architecture/edge cases third.

---

## 2. Writing Mechanics (Google Developer Style Guide)

Apply these rules consistently across every markdown file and UI doc string:

- **Active voice, present tense, second person (`you`)**:
  - Good: "ZakatFlow calculates your obligation using the methodology you select."
  - Avoid: "The obligation will be calculated by the system once a selection has been made."
- **Condition before action**: Tell the reader when a step applies before telling them what to do.
  - Good: "If you follow a solar calendar, select **Solar (2.577%)** in Settings."
  - Avoid: "Select **Solar (2.577%)** in Settings if you follow a solar calendar."
- **Universal, ESL-friendly English**: Prefer **Subject + Verb + Object**. Avoid idioms, phrasal verbs, slang, and hype ("blazing fast", "game-changing", "revolutionary", "seamless magic").
- **Short, scannable structure**:
  - Keep paragraphs to **3 sentences or fewer**.
  - Introduce every bulleted list or table with a lead-in sentence.
  - Use tables for cross-methodology comparisons, tool catalogs, and environment variables.
- **Descriptive links**: Link text must state the destination. Never write "click here" or "read this doc."
  - Good: `See the [Claude Connector Guide](docs/claude-connector.md).`
- **Consistent formatting**:
  - Currency: `$12,500` (commas, no trailing decimals for whole amounts; `$850.00` only when showing exact cent results).
  - Rates: numerals (`2.5%`, `2.577%`, `30%`, `10%`), never spelled out.
  - Ages: `59½` in user prose; `59.5` in JSON/TypeScript code and schema tables.
  - Code elements: backticks for file paths, CLI commands, tool names, config keys, and env vars.
  - Emojis: **strictly prohibited** in production UI copy (`apps/web/src/`) and technical specifications; acceptable sparingly in developer changelogs if already established there.
- **No speculative documentation**: Never document unbuilt or roadmap features as if they exist today.

---

## 3. Privacy & Security Copy Framing

Follow [apps/web/docs/COPY_FRAMING.md](../../../apps/web/docs/COPY_FRAMING.md) strictly so privacy claims stay legally and technically accurate:

- **Be specific about encryption**: Say **"encrypted in your browser before storage"** or **"end-to-end encrypted"**, never vague phrases like "fully secure" or "military-grade."
- **Distinguish the two encryption tiers**:
  - **Managed (Default)**: For accounts, bank connections and donations, your symmetric key is stored in the database under Row Level Security so your account can recover it; ZakatFlow does not read or use your decrypted data.
  - **Sovereign (Opt-in)**: Your key is wrapped with a 12-word BIP-39 recovery phrase (`@scure/bip39`); only you hold the recovery phrase.
- **Avoid overclaiming**: Do not say "not even our team could ever access your key" when describing Managed mode. Say **"We don't have access to your decrypted data."**
- **AI / MCP privacy boundaries**: Say that single calculations are processed in memory and discarded after the response, and that guided sessions (`start_session`/`add_asset`) stay in server memory and expire 30 minutes after the last change. Say that report links, from `calculate_zakat` or `create_report_link`, contain the amounts, encrypted, so anyone with the link can read them for 90 days or until it is turned off. Say that each estimate or comparison saves an anonymized usage record, and that a report opened on the website is saved to the account only if the person saves it. Do not say that chat calculations are "never saved" or "never linked to an account" without these two facts. Do not call the whole server "stateless" or say that all inputs are "immediately discarded".
- **Plaid boundaries**: Explicitly state that Plaid accesses **account balances and holdings only** — never login credentials.

---

## 4. Islamic Jurisprudence (*Fiqh*) Standards

Read [references/fiqh-terminology.md](./references/fiqh-terminology.md) before writing or auditing any methodology, ruling, or educational content.

### 4.1 Persona: The Dignified Guide
Ask before publishing: *"Would a trusted private wealth advisor or a wise community scholar say this?"*
- **Calm and clear**: Reduce financial and spiritual anxiety through plain explanation.
- **Authoritative yet humble**: Cite sources with precision; never lecture or scold.

### 4.2 Worship, Not Taxes
Frame Zakat as an act of worship (*ʿibādah*), not a secular tax bill.
- **Use**: *obligation*, *fulfill your obligation*, *Zakatable wealth*, *exempt*, *purification*, *methodology*, *scholarly basis*.
- **Avoid**: *taxable*, *pay your bill*, *tax liability*, *religious rule* (in casual UI), *penalty* (except when referring specifically to the IRS 10% early-withdrawal penalty).

### 4.3 Concept First, Arabic Term Second
Always explain the plain-English principle first, then provide the transliterated Arabic term as scholarly context.
- **Good**: "You must hold complete ownership and practical ability to dispose of the wealth (*Milk Tām*)."
- **Avoid**: "Assets must satisfy *Milk Tām* and *Qudrah ʿalā al-Taṣarruf*."

### 4.4 Scholarly Humility (*Adab*) & Respect for *Ikhtilāf*
Islamic jurisprudence contains multiple valid, well-evidenced scholarly opinions. Never declare one methodology "the correct ruling" or demean another school.
- **Good**: "Under the Hanafi, Sheikh Joe Bradford, and Imam Tahir Anwar methodologies, personal gold and silver jewelry is zakatable. Under the Shafi'i, Maliki, Hanbali, AMJA, and Al-Qaradawi methodologies, permissible personal jewelry is exempt."
- **Avoid**: "The right view is to pay on jewelry" or "Hanafi allows millionaires to dodge Zakat."

### 4.5 Mandatory Boundary: Calculations, Not Fatwas
Every methodology overview, jurisprudence reference, and AI/MCP documentation page must state clearly:
> ZakatFlow provides mathematical calculations based on published scholarly methodologies — not fatwas, tax advice, or legal advice. Consult a qualified scholar for personal rulings.

### 4.6 Primary Sources Over Third-Party Implementations
When auditing or documenting a scholar's position, verify against **primary published texts and formal rulings** — never copy quirks or bugs from third-party calculator UIs:
- **Sheikh Joe Bradford**: *Simple Zakat Guide* (3rd Ed., March 2022; `simplezakatguide.com`) and official ruling articles (`joebradford.net`).
- **Dr. Yusuf Al-Qaradawi**: *Fiqh al-Zakah* (2 vols.).
- **AMJA**: Published fatwas (e.g., fatwa 82475 on retirement accounts). Open the fatwa and check that it says this before you cite it.
- **Institutional Standards**: AAOIFI Shari'ah Standard No. 35 (*Zakah*) and AAOIFI FAS 39 (superseding FAS 9). Note: never cite "AAOIFI Standard No. 9" for equity Zakat.
- **Classical Schools**: *Al-Hidayah* (Hanafi), *Mukhtasar Khalil* (Maliki), *Al-Majmu'* (Shafi'i), *Al-Mughni* (Hanbali).

### 4.7 Code-First Truth Check (Zero-Drift Rule)
Never write fiqh summaries from memory. Before stating how ZakatFlow calculates any rule, verify it directly against:
1. The live presets in `packages/core/src/config/methods/*.json`
2. The Zod schema in `packages/core/src/config/schema.ts`
3. The registered MCP tools in `apps/mcp-server/src/app.ts`
4. The quick-reference matrix in [references/fiqh-terminology.md](./references/fiqh-terminology.md)

Pay special attention to historically error-prone facts:
- **Personal Jewelry**: Included (`zakatable: true`) in **Hanafi**, **Bradford**, **Tahir Anwar**, and **UK NZF**; exempt (`zakatable: false`) in **Shafi'i**, **Maliki**, **Hanbali**, **AMJA**, and **Al-Qaradawi**.
- **Hawl Continuity**: **Hanafi** and **Tahir Anwar** check Nisab at **start and end of the year only** (mid-year dips ignored); the other presets, except **UK NZF** (no rule stated), require **continuous** Nisab (any dip resets the Hawl).
- **Debt Deduction**: **Bradford** and **AMJA** use `current_due_only`; **Maliki**, **Al-Qaradawi**, and **UK NZF** use `12_month_rule`; **Hanafi**, **Hanbali**, and **Tahir Anwar** use `full_deduction`; **Shafi'i** uses `no_deduction`. The method name does not say how much of a long loan is deducted. Read `personal_debt.types`: 12 months of payments for Hanafi and Hanbali, this month's payment for Tahir Anwar.
- **Nisab Default Standard**: **Shafi'i**, **Maliki**, **Al-Qaradawi**, and **AMJA** default to **gold (85g)**; **Bradford** and **Hanbali** default to **silver (595g)**; **Hanafi**, **Tahir Anwar**, and **UK NZF** default to **silver (612.36g)**. Hanafi and UK NZF use gold (87.48g) if gold is all the wealth.
- **Al-Qaradawi Rental Income**: Rental property value is **exempt** (`zakatable: false`); net rental income is assessed at **10%** (`income_rate: 0.10`, agricultural *ʿushr* analogy).

---

## 5. Pre-PR Documentation Verification Checklist

Run through every item before committing documentation changes:

1. **Code & Preset Parity**: Every methodology table, ZMCS version, and MCP tool name matches the actual source files. Every rule with `our_reading` in its preset is marked as ZakatFlow's reading.
2. **Paths & Commands**: Every file path uses current monorepo locations (`packages/core/...`, `apps/web/...`, `apps/mcp-server/...`, `apps/chatgpt-widget/...`, `apps/openai-plugin/...`) — no stale `src/lib/config/` paths.
3. **Links & Anchors**: All relative markdown links resolve from the file's directory, and all TOC anchors match their target headings.
4. **Copy Framing**: Privacy and encryption statements distinguish Managed vs. Sovereign modes and match `apps/web/docs/COPY_FRAMING.md`.
5. **Fiqh Precision & Adab**: Concepts precede Arabic terms, rulings are attributed to specific scholars/schools, and the "calculations, not fatwas" boundary is preserved.
6. **Build & Test Gate**: If any website docs/content files (`apps/web/src/**`) changed, run workspace tests and the root `npm run build` before pushing.
