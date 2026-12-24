# ZakatFlow — Product Strategy

> **Status:** Living Strategy Document  
> **Last Updated:** December 24, 2026  
> **Scope:** ZakatFlow Ecosystem (`zakatflow.org`, AI Assistants via `mcp.zakatflow.org`, and the Open ZMCS Standard)

ZakatFlow exists to solve a specific, recurring problem: **millions of Muslims want to fulfill an obligatory pillar of worship with complete integrity, yet modern personal finance has outgrown every simple calculator and spreadsheet.**

This document states from first principles **who we are solving for**, **the core product decisions we made**, and **what we explicitly chose not to do**. Engineering and system architecture details live separately in [`docs/architecture/`](architecture/).

---

## 1. The Problem (First Principles)

Zakat is not a secular tax filing; it is an annual act of worship (*ʿibādah*) performed by individuals who care deeply about getting it right. Yet every year, thoughtful givers run into three structural failures:

1. **Modern wealth is complex.** A contemporary household holds checking accounts, passive index ETFs, vested and unvested RSUs, 401(k) and Roth IRA accounts, HSAs, gold jewelry, crypto or staking positions, rental real estate, business inventory, and amortized mortgages. Simple "cash minus debt × 2.5%" forms either ignore these instruments or miscalculate them.
2. **Valid scholarly differences are treated as black boxes.** Islamic jurisprudence (*fiqh*) contains legitimate, well-evidenced differences (*ikhtilāf*) across classical schools (Hanafi, Shafi'i, Maliki, Hanbali) and contemporary authorities (Sheikh Joe Bradford, AMJA, Imam Tahir Anwar, Dr. Yusuf Al-Qaradawi). Most calculators pick one undisclosed opinion and output a single unexplained number — forcing givers to either blindly trust the box or rebuild a fragile spreadsheet from scratch.
3. **High-stakes financial privacy meets AI hallucination risk.** Asking people to enter their entire net worth into a closed-source website raises legitimate privacy concerns. Meanwhile, millions of people are now turning to general-purpose AI assistants (ChatGPT, Claude, Gemini) for Zakat help — where an ungrounded model routinely invents Nisab thresholds, conflates Hanafi and Shafi'i rulings, or makes silent arithmetic errors.

---

## 2. Who We Are Solving For

We design ZakatFlow around four distinct user groups, prioritized in order:

### P0 — The Modern Household Giver (Primary)
- **Context:** A Muslim professional or family managing diverse modern assets (retirement plans, brokerage accounts, RSUs, real estate, metals, or a small business) who wants to discharge their annual Zakat accurately in 10–15 minutes without becoming a fiqh researcher or spreadsheet engineer.
- **Core Job to Be Done:** *"Help me account for everything I own and owe according to the scholar or school I follow, show me clearly how every number was treated, and give me a clean record I can trust and revisit next year."*
- **Emotional State:** Anxious about underpaying (a spiritual failing) and protective of sensitive financial data.

### P0 — The Conversational Seeker (AI-Native Giver)
- **Context:** Someone already inside ChatGPT, Claude, or Gemini asking *"How much Zakat do I owe?"* or *"How do Hanafi and Bradford differ on my 401(k) and gold jewelry?"*
- **Core Job to Be Done:** *"Give me an immediate, trustworthy estimate and clear scholarly explanation right inside my chat — without guessing the math, asking for invasive personal details, or locking me into a wall of text."*

### P1 — The Scholar, Imam, or Community Auditor
- **Context:** A scholar, student of knowledge, or masjid board member who is asked every Ramadan, *"Which Zakat calculator can our congregation trust?"*
- **Core Job to Be Done:** *"Let me inspect the exact rules, citations, and edge cases behind each methodology in plain language — without reading application code — so I can audit, challenge, or endorse it with integrity."*

### P2 — The Open-Source Contributor
- **Context:** A developer, designer, or Islamic finance researcher who wants to add a regional methodology (for example, UK, Canada, or a local fatwa council) or improve accessibility and tooling for the Ummah.

---

## 3. Product Principles (How We Make Decisions)

When features or edge cases compete, we resolve them using five principles:

1. **Worship, Not Taxes ("The Dignified Guide").** Tone and UX must carry the care and calm of a trusted advisor and a wise community teacher — never casual slang, never cold legalese, never tax-filing framing.
2. **Calculations, Never Fatwas.** ZakatFlow applies published scholarly methodologies deterministically and cites its sources. It never claims religious authority, never declares one school "correct," and always encourages users to consult a qualified scholar for personal rulings.
3. **Show Your Work.** Every number in a report, chart, or chat card must trace back to an explicit input and a named methodology rule. Transparency is the product.
4. **Privacy by Default, Not by Opt-In.** Users should never have to trade financial privacy for convenience — whether they calculate as an anonymous web guest, sign in with encrypted cloud storage, or ask an AI assistant.
5. **One Truth Engine Across Every Surface.** The web app, PDF/CSV exports, and every AI assistant (ChatGPT, Claude, Gemini) must produce the exact same dollar result for the exact same inputs and methodology.

---

## 4. Key Product Decisions We Made (and Why)

| Product Bet | Why We Made This Decision | Trade-Off We Accepted |
| :--- | :--- | :--- |
| **Open, config-driven methodologies (ZMCS) instead of hardcoded rules** | Scholars should be able to read, audit, and propose changes to a methodology without reading software logic. Treating fiqh rules as structured data makes ZakatFlow auditable and extensible across all 8 schools. | Higher upfront discipline: every new nuance requires careful schema modeling and backward-compatibility governance (`ZMCS v1.1.0` keeps all `1.0.x` configs untouched). |
| **Default to Sheikh Joe Bradford, with 1-click switching across 8 methodologies** | Most users need a thoughtful, modern default for Western retirement accounts and ETFs rather than a blank screen, while adherents of Hanafi, Shafi'i, Maliki, Hanbali, AMJA, Tahir Anwar, or Al-Qaradawi must be able to switch or compare side-by-side effortlessly. | We must maintain and test 8 full rulebooks continuously so no methodology becomes a second-class citizen. |
| **Two-tier encryption (Managed default + Sovereign opt-in)** | Pure zero-knowledge recovery phrases cause permanent data loss for everyday users who forget their phrase; pure plaintext storage violates user trust. Offering browser-encrypted Managed storage by default — with an opt-in 12-word Sovereign mode for maximum privacy — serves both audiences honestly. | Requires clear, honest privacy copy that explicitly explains the difference between Managed and Sovereign modes rather than making vague "nobody can ever recover your key" claims. |
| **Zero-account entry on both Web and AI Assistants** | Mandatory sign-up walls create immediate distrust when asking for financial data. Users can complete an entire calculation in the browser Guest Vault or inside ChatGPT/Claude/Gemini without creating an account. | Fewer registered accounts for vanity metrics — which we do not care about. |
| **Meet users inside ChatGPT, Claude, and Gemini with interactive cards** | Users are already asking AI assistants about Zakat. Instead of fighting that behavior, we ground the assistant in ZakatFlow's deterministic engine and render scannable interactive cards (`Result`, `Comparison`, `Session`, `Nisab`) with a clean handoff to `zakatflow.org` for full PDF/Sankey reports. | Requires continuous conversational evaluation and cross-host testing across ChatGPT, Claude, and text-only clients to keep AI UX crisp. |
| **Permanently free, open source (AGPL-3.0), zero ads** | Religious obligations should never be monetized through paywalls, lead-gen funnels, or hidden charity commissions. Open source lets anyone independently verify our math and privacy claims. | Relies on community stewardship and low-overhead architecture rather than commercial revenue. |

---

## 5. What We Explicitly Chose NOT to Do (Non-Goals)

Clarity about what ZakatFlow will **not** build is just as important as what we ship:

1. **We do NOT issue fatwas or rank methodologies by lowest amount.** ZakatFlow will never recommend a methodology because it yields a smaller obligation ("save money on your Zakat!"). Choosing a scholarly opinion is a matter of religious conviction, not tax optimization.
2. **We do NOT move money, process donations, or take charity commissions.** ZakatFlow calculates your obligation and helps you log your own giving, but it never touches your funds, brokers donations, or accepts referral fees from charities. This keeps our incentives 100% neutral and avoids financial custody risk.
3. **We do NOT provide tax, legal, or investment advice.** We never advise on IRS deductibility, portfolio allocation, or Shariah stock screening beyond applying the user's chosen methodology rules.
4. **We do NOT require or store bank credentials, SSNs, or exact birthdates.** Bank sync uses read-only Plaid balances; document extraction discards raw uploaded files immediately after parsing; AI chat asks only *"Are you under 59½, or not?"* rather than a date of birth.
5. **We do NOT train AI models on user financial data.** Statement parsing uses ephemeral enterprise API calls, and public MCP calculations are processed statelessly in memory without storing raw financial inputs.
6. **We do NOT gate core accuracy behind sign-ups or paid tiers.** Every methodology, every asset class, PDF/CSV export, and AI assistant integration is free for everyone.

---

## 6. How We Measure Product Quality

Because ZakatFlow has no ad or monetization KPIs, we measure success on **trust, accuracy, and completion**:

- **Calculation & Scholarly Fidelity:** 100% parity between Web, PDF, CSV, and MCP outputs for every methodology; zero undocumented drift from primary scholarly texts.
- **Conversational Reliability:** High pass rates on synthetic multi-turn conversation evaluations — zero dropped or double-counted amounts, appropriate clarifying questions without unnecessary turns, and 100% refusal on unsupported requests (fatwas, payments, credentials).
- **Accessibility & Clarity:** Zero WCAG 2.1 AA violations across public web pages and in-chat widgets; plain, ESL-friendly language throughout.
- **Scholarly Verification:** Progressive audit and feedback from qualified scholars across all 8 official presets.

---

## Related Documents

- **Surface Product Docs:** [Web App Product Doc](../apps/web/PRODUCT.md) · [AI Assistants (MCP) Product Doc](../apps/mcp-server/PRODUCT.md)
- **Product Requirements:** [Conversational & Multi-Host Evaluation PRD](PRDs/eval-infrastructure.md)
- **Architecture & Technical Design:** [System Design](../apps/web/docs/architecture/system-design.md) · [ZMCS Architecture](architecture/ZMCS.md) · [Compute Pipeline](architecture/COMPUTE_PIPELINE.md) · [Presentation & Export](architecture/PRESENTATION_DATA.md) · [MCP Server Architecture](architecture/MCP_SERVER.md) · [Interactive Chat Widgets Architecture](architecture/CHATGPT_APPS_SDK.md)
- **Jurisprudence & Specification:** [ZMCS v1.1.0 Specification](../apps/web/docs/ZMCS_SPECIFICATION.md) · [Zakat Jurisprudence](../apps/web/docs/ZAKAT_JURISPRUDENCE.md)
