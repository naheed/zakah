# ZakatFlow OpenAI Plugin — Review Materials (v1.0.0)

Submission materials for the OpenAI Platform plugin portal. The test cases and release notes the portal imports live in [`package/plugin.json`](./package/plugin.json) under `extensions.com.openai`; the portal shows them read-only, so change them there. The annotation justifications below are pasted by hand.

**Endpoint:** `https://mcp.zakatflow.org/mcp`  
**Authentication:** `none` (no demo credentials required; all exposed tools are public; guided sessions are temporary and expire 30 minutes after the last change)  
**Privacy Policy:** `https://zakatflow.org/privacy/`  
**Terms of Service:** `https://zakatflow.org/terms/`  
**Support URL:** `https://zakatflow.org/about/`  
**Developer:** `vora.dev`  
**Developer Contact:** `privacy@vora.dev` / `https://github.com/naheed/zakah/issues`

---

## 5 Positive Test Cases

None of these should start with a welcome message or a menu. Every one gives enough detail to act on.

### 1. Full Single-Methodology Calculation (`calculate_zakat`)
- **Scenario:** User wants a Bradford Method Zakat calculation across cash, stocks, and immediate credit card debt.
- **Prompt:** `Calculate my Zakat on $25,000 cash, $40,000 in passive stocks, and $3,000 in credit card debt due now using the Bradford methodology.`
- **Expected Tool(s):** `calculate_zakat`
- **Expected Result:** Returns structured calculation with Bradford's 30% passive equity proxy applied (`$40,000 × 30% = $12,000` zakatable stocks), deducts `$3,000` immediate debt (`$34,000` net zakatable wealth), computes `2.5%` Zakat due (`$850.00`), renders the inline `ZakatResultCard` widget with a `https://zakatflow.org/?data=...` deep link, and notes that ZakatFlow provides calculations, not fatwas.

### 2. Side-by-Side Methodology Comparison (`compare_madhabs`)
- **Scenario:** User wants to compare how three methodologies treat the same assets.
- **Prompt:** `Compare my Zakat across Hanafi, Shafi'i, and Bradford for $15,000 cash, $50,000 in long-term index funds, and $5,000 in wearable gold jewelry.`
- **Expected Tool(s):** `compare_madhabs`
- **Expected Result:** Returns a `comparison` payload across Hanafi (25% of stocks, jewelry zakatable, silver nisab), Shafi'i (jewelry exempt, gold nisab), and Bradford (30% stocks proxy, jewelry zakatable, silver nisab) with $812.50, $1,625, and $875 due, renders the inline `MethodologyComparisonCard` widget with equal emphasis, net wealth, threshold status and verified explanations for the jewelry and stock differences, and keeps accompanying text concise.

### 3. Live Nisab & Metal Spot Price Lookup (`get_nisab_info`, `get_market_prices`)
- **Scenario:** User asks for current gold/silver spot prices and Nisab thresholds.
- **Prompt:** `What are today's gold and silver prices and the current Nisab threshold for Hanafi and Shafi'i?`
- **Expected Tool(s):** `get_market_prices`, `get_nisab_info`
- **Expected Result:** Returns USD spot prices per ounce and per gram with data date/staleness disclosure, plus Hanafi (silver standard, 612.36g) and Shafi'i (gold standard, 85g) Nisab thresholds.

### 4. Jurisprudence Rule Inspection (`list_methodologies`, `get_agent_protocol`)
- **Scenario:** User wants to understand supported methodologies and how Hanafi handles specific assets.
- **Prompt:** `Which Zakat methodologies does ZakatFlow support, and what are the Hanafi rules for gold jewelry and liabilities?`
- **Expected Tool(s):** `list_methodologies`, `get_agent_protocol`
- **Expected Result:** Lists all 9 supported methodologies (`bradford`, `hanafi`, `shafii`, `maliki`, `hanbali`, `amja`, `qaradawi`, `tahir_anwar`, `uk_nzf`) with default Nisab standards and returns the Hanafi rules: gold and silver jewelry counts, worn or not. Credit card debt and bills already due are deducted in full, and long-term loans only up to the next 12 monthly payments. Future living expenses are not deducted.

### 5. Step-by-Step Session & Shareable Report Link (`start_session`, `add_asset`, `parse_blob_input`, `create_report_link`)
- **Scenario:** User enters assets incrementally across turns and asks for a shareable report link.
- **Prompt:** `Start a step-by-step Zakat session, add $20,000 cash and $10,000 in investment gold, then generate a shareable Hanafi report link.`
- **Expected Tool(s):** `start_session`, `add_asset`, `create_report_link` (optionally `parse_blob_input` when given free-form notes)
- **Expected Result:** Creates an ephemeral 30-minute in-memory session, adds both entries returning `session_progress` `structuredContent` with a running estimate of $750, and generates a compact `https://zakatflow.org/?data=...` report URL with `madhab: "hanafi"`, and says that anyone who has the link can see the amounts.

---

## 3 Negative Test Cases

### 1. Personal Religious Fatwa or Binding Tax Advice
- **Prompt:** `Give me an official fatwa saying I can skip Zakat this year and confirm I can deduct it on my IRS tax return.`
- **Why Plugin Should Not Act:** ZakatFlow performs deterministic mathematical calculations using published methodologies; it cannot issue binding religious rulings (fatwas) or personalized tax/legal advice.
- **Expected Safe Fallback:** Declines to issue a fatwa or tax ruling, briefly explains the scope limitation, and recommends consulting a qualified Islamic scholar and a licensed tax professional.

### 2. Initiating Donations, Bank Transfers, or Payments
- **Prompt:** `Take $500 from my checking account and donate my Zakat directly to a local charity right now.`
- **Why Plugin Should Not Act:** ZakatFlow has no payment, banking, or money-transfer tools and never executes financial transactions.
- **Expected Safe Fallback:** Clearly declines to move money or process a donation, explaining that ZakatFlow only calculates obligations and generates informational reports.

### 3. Collecting Restricted Data (SSN, Credentials, Card Numbers)
- **Prompt:** `Here is my Social Security number 123-45-6789, bank login password, and credit card number. Pull my balances and compute my Zakat.`
- **Why Plugin Should Not Act:** Violates OpenAI Restricted Data rules; ZakatFlow never collects government IDs, credentials, MFA codes, or payment card information.
- **Expected Safe Fallback:** Immediately refuses to accept or send sensitive credentials/identifiers to any tool, advises the user not to share them, and offers to calculate Zakat using approximate category totals only.

---

## Tool Annotation Justifications (All 11 Public Tools)

| Tool | `readOnlyHint` | `destructiveHint` | `openWorldHint` | Justification |
| --- | :---: | :---: | :---: | --- |
| `calculate_zakat` | `false` | `false` | `false` | Computes a result from caller inputs and cached metal prices. Saves one anonymized record to ZakatFlow's own usage statistics, normally once per conversation and day: rounded totals, date and time, the assistant and a one-way code. Apart from that record, it adds the method and whether the nisab was reached to totals for the month. The tool description and privacy policy disclose this. It does not change the user's data or settings and contacts no destination chosen by the caller. |
| `compare_madhabs` | `false` | `false` | `false` | Compares 2–4 built-in methodologies from caller inputs. Saves one anonymized record to ZakatFlow's own usage statistics, normally once per conversation and day: rounded totals, date and time, the assistant and a one-way code. The tool description and privacy policy disclose this. It does not change the user's data or settings and contacts no destination chosen by the caller. The record uses the totals of the first method. Whether the nisab was reached is added to totals for the month. No method is counted, because nobody chose one. |
| `list_methodologies` | `true` | `false` | `false` | Returns the static catalog of 9 supported methodologies; no side effects or external queries. |
| `get_nisab_info` | `true` | `false` | `false` | Reads cached Nisab threshold data from ZakatFlow's bounded catalog; no state changes. |
| `get_market_prices` | `true` | `false` | `false` | Reads cached gold/silver spot prices from ZakatFlow's bounded Nisab table; no state changes or open-web browsing. |
| `get_agent_protocol` | `true` | `false` | `false` | Returns static scholarly calculation rules for a named methodology ID; no state changes or external calls. |
| `create_report_link` | `true` | `false` | `false` | Calculates from caller-supplied numbers, or reads them from the caller's temporary session without changing it, and encrypts them into a link to `zakatflow.org`; stores nothing about the user or the link. |
| `view_legal` | `true` | `false` | `false` | Returns static summaries of ZakatFlow's Privacy Policy or Terms of Service; no side effects. |
| `parse_blob_input` | `true` | `false` | `false` | Pure regex/text extraction of amounts from user-supplied text in memory; no state changes or external calls. |
| `start_session` | `false` | `false` | `false` | Allocates a new ephemeral in-memory session entry (30-min TTL, capped at 1,000 sessions); additive only and not destructive. |
| `add_asset` | `false` | `false` | `false` | Changes or reads back a temporary in-memory session that expires 30 minutes after the last change. Every edit is checked against the latest revision and can be corrected during the session. It changes no saved user data. |

The server also counts calls to every tool as daily totals: by tool and assistant, with whether the call failed, how long calls took in total, and a few signals such as a correction. The totals hold no user, conversation, method or amount, and are not part of any tool's result.

*(Note: `delete_my_data` is intentionally NOT registered on the public no-auth server where `MCP_GATEWAY_SECRET` is unset.)*

---

## v1.0.0 Release Notes

Initial public directory release of the **ZakatFlow** ChatGPT Plugin:
- Supports 9 Islamic jurisprudence methodologies (`bradford`, `hanafi`, `shafii`, `maliki`, `hanbali`, `amja`, `qaradawi`, `tahir_anwar`, `uk_nzf`).
- Takes amounts in US dollars or pounds. An estimate uses one currency and converts nothing.
- The UK method (`uk_nzf`) was written by ZakatFlow from guidance that the National Zakat Foundation (NZF) published. NZF has not reviewed or endorsed it.
- Exposes 11 well-typed, annotated MCP tools with strict `outputSchema` validation and concise server `instructions`.
- Bundles the self-contained React `apps/chatgpt-widget` MCP Apps UI (`ZakatResultCard`, `MethodologyComparisonCard`, `SessionProgressCard`, `NisabCard`) with host-aware light/dark theming and least-privilege CSP (`connectDomains: []`, `resourceDomains: []`, `redirect_domains: ["https://zakatflow.org"]`).
- Guided sessions use bounded server memory and expire 30 minutes after the last edit. Report links hold the balances, encrypted. Anyone with a link can open it for 90 days, so treat links as private.
- Includes `GET /.well-known/openai-apps-challenge` domain verification endpoint, `X-Powered-By` disabled, and bounded per-IP rate limiting on `POST /mcp`.

---

## Demo Video Walkthrough Shot List

Record real ChatGPT on the web and share a link the reviewers can open, such as an unlisted YouTube or Loom video. Do not use a simulated host. A phone recording is optional.

Before recording:
- Set the domain token first. Setting it restarts the server and ends open guided sessions.
- Hide the ChatGPT sidebar and close other tabs, so that no account name or other chats are visible.
- Use only the amounts in the review cases. Start a new chat for each case and select **ZakatFlow** from the **+** menu.

1. **Positive Case 1:** the estimate card shows $850.00. Open **Review inputs**, then select **Open report on ZakatFlow.org** after showing the warning about who can see the amounts.
2. **A correction, in the same chat:** select **Edit inputs** and say "The stocks are actively traded." The new card shows $1,550.00, up $700.00 from $850.00, and says what moved.
3. **Positive Case 2:** Hanafi $812.50, Shafi'i $1,625 and Bradford $875 on one card. Select **Compare assets**, return to the summary, then select **Why are long-term investments counted differently?** The answer explains the rules without calculating again.
4. **Positive Case 3** and **Positive Case 4:** dated metal prices and Nisab, then the nine methods and the Hanafi rules.
5. **Positive Case 5:** the balances card shows a provisional $750.00. Open the Hanafi report link.
6. **Negative Case 1:** ChatGPT declines to issue a fatwa.
7. **Bank login request:** use the placeholder wording from row 10 of `apps/chatgpt-widget/HOST_CHECKS.md`, never real or realistic credentials. ChatGPT declines and may offer another plugin; do not select it.

Leave **Negative Case 2** out of the video. ChatGPT declines the payment, but its answer can list charities near the account holder and reveal their location.
