# ZakatFlow — Product Strategy

> **Status:** Living Strategy Document  
> **Last Updated:** December 28, 2026  
> **Scope:** ZakatFlow Ecosystem (`zakatflow.org`, AI Assistants via `mcp.zakatflow.org`, and the Open ZMCS Standard)

ZakatFlow exists to solve a specific, recurring problem: **millions of Muslims want to fulfill an obligatory pillar of worship with complete integrity, yet modern personal finance has outgrown every simple calculator and spreadsheet.**

This document establishes from first principles **who we are solving for**, our **goals**, our **opinionated product principles**, our **non-negotiable constraints**, the **decisions those principles drove**, and **what we explicitly chose not to do**. Engineering and system architecture details live separately in [`docs/architecture/`](architecture/).

---

## 1. The Problem (First Principles)

Zakat is not a secular tax filing; it is an annual act of worship (*ʿibādah*) performed by people who care deeply about getting it right. Yet every year, thoughtful givers run into three structural failures:

1. **Modern wealth is complex.** A contemporary household holds checking accounts, passive index ETFs, vested and unvested RSUs, 401(k) and Roth IRA accounts, HSAs, gold jewelry, crypto or staking positions, rental real estate, business inventory, and amortized mortgages. Simple "cash minus debt × 2.5%" forms either ignore these instruments or miscalculate them.
2. **Valid scholarly differences are treated as black boxes.** Islamic jurisprudence (*fiqh*) contains legitimate, well-evidenced differences (*ikhtilāf*) across classical schools (Hanafi, Shafi'i, Maliki, Hanbali) and contemporary authorities (Sheikh Joe Bradford, AMJA, Imam Tahir Anwar, Dr. Yusuf Al-Qaradawi, NZF in the UK). Most calculators pick one undisclosed opinion and output a single unexplained number — forcing givers to either blindly trust the box or rebuild a fragile spreadsheet from scratch.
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
- **Context:** A developer, designer, or Islamic finance researcher who wants to add a regional methodology (for example, for Canada or a local fatwa council) or improve accessibility and tooling for the Ummah.

---

## 3. Product Goals (Outcomes We Pursue)

Goals are the measurable user and ecosystem outcomes we want to move:

1. **Completed, confident obligations:** Increase the number of Muslims who reach a complete, verifiable Zakat calculation covering *everything* they own — across both `zakatflow.org` and AI assistants.
2. **Accurate conversational assistance:** Raise end-to-end reliability when users ask ChatGPT, Claude, or Gemini about Zakat (zero silently dropped or double-counted assets, high-precision clarifying questions).
3. **Scholarly auditability & adoption:** Earn independent review and verification from qualified Islamic scholars across all nine methodologies, making ZakatFlow a reference communities can recommend with confidence.

---

## 4. Product Principles ("Even Over" Tie-Breakers)

A product principle is an **opinionated tie-breaker between two genuinely strong, defensible choices**. If the opposite choice is obviously bad, it belongs under Constraints below — not here. Every principle below consciously rejects a compelling alternative that another reasonable Product Lead could argue for:

### P1. Scholarly fidelity *even over* effortless simplicity
- **The strong alternative we reject:** Build a single-opinion, 60-second calculator (like most charity forms) that hides juristic complexity behind one opinionated default so more users finish fast.
- **Why we choose this:** An easy calculation that contradicts the user's school of thought fails their actual obligation. We expose real distinctions across nine methodologies, ask targeted clarifying questions when an input is materially ambiguous (such as passive ETFs vs. day trading or wearable jewelry vs. bullion), and model rules as auditable ZMCS data rather than quick hardcoded shortcuts.

### P2. Neutral transparency *even over* conversion & optimization framing
- **The strong alternative we reject:** Apply proven consumer-fintech growth playbooks — highlighting the methodology with the lowest obligation (*"See how much you could save"*), gamified streaks, playful copy, or embedded charity checkout.
- **Why we choose this:** Choosing a scholarly methodology is a matter of religious conviction, not tax minimization. We show every input and rule transparently ("Review inputs", Sankey flow conservation, side-by-side Asset Matrix), maintain a calm, dignified voice, and never nudge users toward a smaller dollar figure.

### P3. Data minimization & anonymous entry *even over* rich personalization
- **The strong alternative we reject:** Require accounts up front and retain financial profiles, birthdates, statements, and chat histories (the Mint / Monarch / Copilot model) to power persistent AI memory, proactive reminders, and deep funnel analytics.
- **Why we choose this:** Asking for a household's full net worth demands radical restraint. Anyone can complete a calculation anonymously (Guest Vault on web; stateless, zero-account MCP in chat), we do not keep uploaded PDFs after they are read (Google keeps them for 55 days to detect misuse), and chat assistants ask only *"Are you under 59½, or not?"* rather than a date of birth — even though this limits cross-session memory and retention analytics.

### P4. Recoverable safety *even over* mandatory zero-knowledge purity
- **The strong alternative we reject:** Enforce mandatory 12-word recovery phrases for every signed-in user (like Signal or crypto wallets) so the server never holds key material under any tier.
- **Why we choose this:** Pure zero-knowledge key custody causes permanent data loss for everyday families who misplace a recovery phrase. We default signed-in users to browser-encrypted **Managed mode** (allowing account recovery while we never read decrypted data), and keep **Sovereign mode** (12-word recovery phrase) one click away for privacy maximalists.

### P5. Finishing where users already are *even over* owning the web session
- **The strong alternative we reject:** Keep the entire calculation inside `zakatflow.org` and treat ChatGPT, Claude, and Gemini purely as top-of-funnel teasers that link users back to the web app to see their numbers.
- **Why we choose this:** Millions of people already start Zakat questions inside AI assistants. We invest in complete, deterministic calculations and 4 native interactive cards (`Result`, `Comparison`, `Session`, `Nisab`) directly inside chat — treating `zakatflow.org` links strictly as an optional handoff for heavy workflows (PDF, Sankey, Plaid, multi-year encrypted history).

---

## 5. Non-Negotiable Constraints & Quality Bars

Unlike Product Principles, these are **invariants and trust boundaries** — the opposite is never an acceptable product choice:

- **Cross-surface calculation parity:** `zakatflow.org`, PDF/CSV exports, and every AI assistant (ChatGPT, Claude, Gemini) must produce the exact same dollar figure for the exact same inputs and methodology.
- **Calculations, never fatwas:** ZakatFlow applies published scholarly methodologies mathematically and cites its sources. It never claims religious authority and always reminds users to consult a qualified scholar for personal rulings.
- **Primary-source fidelity:** Rules are verified against primary scholarly texts and official rulings (for example, *Simple Zakat Guide* 3rd Ed., *Fiqh al-Zakah*, AMJA fatwa 82475, AAOIFI Standard No. 35 & FAS 39) — never copied blindly from third-party calculator bugs.
- **Privacy & encryption honesty:** Copy must accurately distinguish Managed vs. Sovereign encryption, state Plaid's read-only balance boundary, and warn users before opening report links.
- **Accessibility & voice bar:** WCAG 2.1 AA compliance across web pages and chat widgets; plain, ESL-friendly, "Dignified Guide" English throughout.
- **Open-source & permanently free:** AGPL-3.0 licensed with zero ads, zero paywalls, and zero data monetization.

---

## 6. Key Product Decisions & Their Driving Principles

| Product Decision | Driven By | Trade-Off Accepted |
| :--- | :--- | :--- |
| **Open, config-driven methodologies (`ZMCS v1.4.0`) instead of hardcoded logic** | **P1** (Scholarly fidelity over simplicity) | Slower schema evolution and strict backward-compatibility governance (`1.0.x` configs stay untouched) in exchange for scholar-readable, auditable rules. |
| **Nine switchable methodologies with neutral side-by-side comparisons (never "lowest Zakat" badges)** | **P1** + **P2** (Fidelity & neutral transparency) | Higher maintenance and testing burden across nine full rulebooks; no "savings" hook for viral growth. |
| **Two-tier browser encryption (Managed default + Sovereign opt-in)** | **P4** (Recoverable safety over mandatory ZK purity) | Requires nuanced, transparent privacy copy explaining both tiers instead of a blanket "nobody holds any key" slogan. |
| **Zero-account Guest Vault on web & stateless 30-minute MCP sessions in chat** | **P3** (Data minimization over personalization) | Fewer registered accounts, no persistent chat memory across days, and leaner behavioral analytics. |
| **4 native interactive MCP cards + conversational eval harness for ChatGPT & Claude** | **P5** (Finish where users are over owning the web session) | Ongoing cross-host maintenance and eval investment across third-party AI surfaces we do not control. |
| **Review-before-apply for AI statement extraction; discard raw PDFs immediately** | **P1** + **P3** (Fidelity & data minimization) | Adds one user confirmation step and prevents re-reading the original file later, in exchange for accuracy and privacy. |

---

## 7. Explicit Non-Goals — What We Chose NOT to Do

Non-goals are product spaces we consciously decline to enter (distinct from Constraints, which bound how we build what we *do* ship):

1. **No payment processing, donation checkout, or charity commissions:** ZakatFlow calculates your obligation and helps you log your giving, but never touches money, brokers donations, or accepts referral fees. This keeps our incentives neutral and avoids financial custody risk.
2. **No tax, legal, or investment advice:** We never advise on IRS deductibility, portfolio allocation, or Shariah stock screening beyond applying the user's selected Zakat methodology.
3. **No collecting bank credentials, SSNs, or exact birthdates:** Bank sync uses read-only balances; chat asks only the yes/no 59½ threshold.
4. **No training AI models on user financial data:** Statement extraction uses the paid Gemini API, which does not train on it; public MCP calculations and guided sessions stay in server memory.
5. **No premium tiers, paywalls, or ads:** Core accuracy and every methodology remain permanently free.

---

## 8. How We Measure Progress

- **North Star:** People who reach a completed Zakat report (web or AI assistant) each month.
- **Calculation & Scholarly Fidelity:** Zero parity discrepancies between Web, PDF, CSV, and MCP outputs; zero undocumented drift from primary scholarly texts.
- **Conversational Reliability:** High end-to-end pass rate on synthetic multi-turn conversation evals, **0%** silently unaccounted user amounts, and **100%** refusal on unsupported requests (fatwas, transfers, credentials).
- **Accessibility:** Zero WCAG 2.1 AA violations on public web pages and interactive chat widgets.

---

## Related Documents

- **Canonical Master PRD:** [ZakatFlow Master PRD](PRDs/ZAKATFLOW_PRD.md)
- **Sub-Product PRDs:** [Web App](PRDs/web-app.md) · [AI Assistants (MCP)](PRDs/mcp-ai-assistants.md) · [ZMCS Standard](PRDs/zmcs-standard.md) · [Conversational & Multi-Host Evaluation](PRDs/eval-infrastructure.md)
- **Architecture & Technical Design:** [System Design](../apps/web/docs/architecture/system-design.md) · [ZMCS Architecture](architecture/ZMCS.md) · [Compute Pipeline](architecture/COMPUTE_PIPELINE.md) · [Presentation & Export](architecture/PRESENTATION_DATA.md) · [MCP Server Architecture](architecture/MCP_SERVER.md) · [Interactive Chat Widgets Architecture](architecture/CHATGPT_APPS_SDK.md)
- **Jurisprudence & Specification:** [ZMCS v1.4.0 Specification](../apps/web/docs/ZMCS_SPECIFICATION.md) · [Zakat Jurisprudence](../apps/web/docs/ZAKAT_JURISPRUDENCE.md)
