# Zakat Methodology Configuration Standard (ZMCS) v1.4.0

## Overview

The **Zakat Methodology Configuration Standard (ZMCS)** is a JSON-based schema designed to encapsulate the diverse juristic opinions (Madhahib) and modern scholarly methodologies regarding Zakat calculation. The calculator holds no ruling itself. It reads what counts, at what rate, and which debts are deducted from the configuration that it loads.

Any institution, scholar, or community can author a ZMCS configuration to fully describe their approach to Zakat.

## Core Philosophy

1. **Immutability** — A configuration defines a fixed, versioned set of rules.
2. **Portability** — The schema is serializable to JSON, allowing methodologies to be shared, versioned, and stored.
3. **Completeness** — The config provides values for *every* decision point in the calculation.
4. **Documentation** — Every section carries human-readable `description` and `scholarly_basis` strings for UI rendering and transparency.

## Supported Methodologies

The [Methodology page](https://zakatflow.org/methodology) shows the reason and the sources of each rule, and what is ZakatFlow's reading.

| ID | Name | Key Features |
|----|------|-------------|
| `bradford` | Sheikh Joe Bradford | 30% proxy, retirement exempt <59½ (net of tax in the first year of access, 30% thereafter), jewelry zakatable, this month's debts and living costs, inactive land and LP principal exempt while held, 529 plans on withdrawal |
| `amja` | AMJA (Assembly of Muslim Jurists of America) | Gold Nisab, net-accessible retirement and 529 plans, dividends only on long-term shares, jewelry exempt, this month's debts and living costs |
| `tahir_anwar` | Imam Tahir Anwar (Hanafi) | Full retirement balance, jewelry zakatable, 100% investments, this month's payments of long loans and living costs |
| `qaradawi` | Dr. Al-Qaradawi (Fiqh al-Zakah) | Jewelry exempt (paying recommended), 30% proxy, **10% rental income** (agricultural analogy), net-accessible retirement, 12-month debts, gold Nisab |
| `hanafi` | Hanafi | Jewelry zakatable, 25% proxy, REITs 0%, 12 months of loan payments, full vested retirement balance, gold Nisab for gold on its own |
| `shafii` | Shafi'i | Gold Nisab, jewelry exempt, no debt deduction, 100% investments, full vested retirement balance |
| `maliki` | Maliki | Gold Nisab, jewelry exempt, long-term shares, REITs and land count once when sold, personal loans count once repaid, 12 months of loan payments after surplus property, commercial debt ring-fenced |
| `hanbali` | Hanbali | Jewelry exempt, 30% proxy, REITs 0%, net-accessible retirement, 12 months of loan payments |
| `uk_nzf` | UK, based on NZF's published guidance (not reviewed by NZF) | Jewelry zakatable, 25% proxy, REITs 15%, pensions by fund type, 12 months of loan payments only in hardship, gold Nisab for gold on its own |
| `nzf_australia` | Australia, based on NZF Australia's published guidance (not reviewed by NZF Australia) | Jewelry zakatable, dividends only for long-term shares and REITs, super once it is accessible, only debt payments that are due |

---

### Tooltip Fields (UI Content)

Every major section can hold a `tooltip`: a short text that explains the ruling to the people who use a calculator. The ZakatFlow calculator doesn't show it. It shows [`guidance`](#guidance-why-a-rule-is-what-it-is-v130) instead, which also holds the sources.

| Field Pattern | Type | Required | Description |
|---------------|------|----------|-------------|
| `*.tooltip` | string | No | A short summary of the ruling for people without training in fiqh. |

**Sections that support it:**

| Section | Tooltip Field |
|---------|---------------|
| Metadata | `meta.tooltip` |
| Nisab | `thresholds.nisab.tooltip` |
| Zakat Rate | `thresholds.zakat_rate.tooltip` |
| Cash | `assets.cash.tooltip` |
| Precious Metals | `assets.precious_metals.tooltip` |
| Cryptocurrency | `assets.crypto.tooltip` |
| Investments | `assets.investments.tooltip` |
| Retirement | `assets.retirement.tooltip` |
| Real Estate | `assets.real_estate.tooltip` |
| Business | `assets.business.tooltip` |
| Debts Owed | `assets.debts_owed_to_user.tooltip` |
| Trusts | `assets.trusts.tooltip` |
| Liabilities | `liabilities.tooltip` |

**Authoring guidelines:**
1. Write for a general Muslim audience — assume no fiqh training.
2. Keep it under 200 characters.
3. Explain the *practical effect* of the ruling, not the juristic derivation.
4. Use the `description` and `scholarly_basis` fields for detailed scholarly evidence.

---

### Guidance: Why a Rule Is What It Is (v1.3.0)

Every section that supports a `tooltip`, except `meta` and `zakat_rate`, also supports an optional `guidance` object, and so does `assets.illiquid_assets`. The calculator shows it under "Why?", so a new methodology needs no text in the website's code.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `why` | string | Yes | The reason for the rule, in plain words for the person who follows it. |
| `sources` | array of `{ title, url? }` | If `basis` is `published` | Where the reason is published. A book needs no `url`. |
| `basis` | `"published"` \| `"our_reading"` | Yes | `published`: the sources give this reason. `our_reading`: the author explains the rule, and readers are told so. |
| `our_reading` | string | No | **v1.4.0**: With the basis `published`, the part of the rule that the sources do not settle and the author decided. Readers are told so. |

```json
"guidance": {
  "why": "It is enough that you could take the money out, even if you leave it in. What you would lose to tax and penalties isn't yours to count.",
  "sources": [
    { "title": "AMJA fatwa 82475, Zakat on 401K & Shares", "url": "https://www.amjaonline.org/fatwa/en/82475/zakat-on-401k-shares" }
  ],
  "basis": "published"
}
```

**Authoring guidelines:**
1. Give only the reason. The calculator words what the rule does, with its rates and ages, from the rule itself.
2. Use plain text, with no page names, layout or HTML.
3. Leave `guidance` out if you have no reason to give. The calculator then shows only the rule.

---

## Schema Reference

### 1. Metadata (`meta`)

Describes the configuration file itself. Required for versioning, attribution, and UI display.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string | Yes | Unique slug identifier (e.g., `hanafi-standard`). Must be URL-safe. |
| `name` | string | Yes | Human-readable methodology name. |
| `version` | string | Yes | Semantic version of this config file. |
| `zmcs_version` | string | Yes | ZMCS schema version targeted (e.g., `1.4.0`; earlier `1.x` configs remain fully compatible). |
| `author` | string | Yes | Scholar, organization, or author name. |
| `description` | string | Yes | Brief summary of the methodology's approach. |
| `follows` | `"scholar"` \| `"organization"` \| `"school"` | For built-in methods | **v1.4.0**: Whose rulings the methodology follows: one named scholar, an organization that publishes rulings or guidance, or the general position of a classical school. Products group the methodologies by it. It changes no amount. |
| `ui_label` | string | No | Short label for UI dropdowns. |
| `ui_summary` | string | No | **v1.3.0**: One line for the list of methodologies: what sets this one apart. Falls back to `description`. |
| `notes` | string[] | No | **v1.3.0**: For the people who maintain the config: further sources, limits and open questions. No product shows them. |
| `scholar_url` | string (URL) | No | Link to the scholar's website. |
| `reference.authority` | string | No | Name of the scholar, body, or text being referenced. |
| `reference.date` | string | No | Date of the ruling or publication (ISO 8601). |
| `reference.url` | string (URL) | No | Link to the official fatwa, paper, or source document. |
| `tier` | `"official"` \| `"community"` | No | Trust tier (`"official"` built-in preset vs `"community"` contributed). Default `"community"`. |

### 2. Thresholds (`thresholds`)

Defines the baseline numbers for Zakat liability.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `nisab.default_standard` | `"gold"` \| `"silver"` | Yes | Default metal standard. Silver has the lower threshold (about $800 at December 2026 prices), so more people give. Gold (about $10,000) exempts more people. |
| `nisab.gold_only_standard` | `"gold"` \| `"silver"` | No | **v1.4.0**: Standard for someone whose only counted wealth is gold. Any other counted wealth, even a little cash, brings back `default_standard`. It applies while the person keeps the default standard. When omitted, `default_standard` applies to everyone. |
| `nisab.gold_grams` | number | Yes | Nisab in grams of gold. Classical: 85g (20 Mithqal). Hanafi: 87.48g. |
| `nisab.silver_grams` | number | Yes | Nisab in grams of silver. Classical: 595g (200 Dirhams). Hanafi: 612.36g. |
| `nisab.year_rule` | `"start_and_end"` \| `"continuous"` | No | **v1.3.0**: What a drop below the Nisab during the year does: nothing, or it ends the year. The calculator explains this rule, because it can't see earlier balances. Omit it if the methodology has no published position. |
| `nisab.description` | string | No | Methodology-specific notes. |
| `zakat_rate.lunar` | number (0-1) | Yes | Rate for Hijri year. Standard: 0.025 (2.5%). |
| `zakat_rate.solar` | number (0-1) | Yes | Rate for Gregorian year. Usually 0.02577 (2.577%). Bradford gives 2.578% and AMJA 2.575%. |
| `zakat_rate.description` | string | No | Notes on rate calculation. |

### 3. Assets (`assets`)

Defines zakatability for every supported asset class.

#### 3.1 Cash (`assets.cash`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `zakatable` | boolean | Yes | Whether cash holdings are zakatable. Universally `true`. |
| `rate` | number (0-1) | Yes | Rate applied. Universally `1.0`. |
| `description` | string | No | Methodology notes. |
| `scholarly_basis` | string | No | Scholarly evidence. |

#### 3.2 Precious Metals (`assets.precious_metals`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `investment_gold_rate` | number (0-1) | Yes | Rate on investment gold. Always `1.0`. |
| `investment_silver_rate` | number (0-1) | Yes | Rate on investment silver. Always `1.0`. |
| `jewelry.zakatable` | boolean | Yes | **Key divergence**: `true` for Sheikh Joe Bradford, Imam Tahir Anwar, Hanafi and UK NZF. `false` for AMJA, Al-Qaradawi, Shafi'i, Maliki and Hanbali. |
| `jewelry.rate` | number (0-1) | Yes | Rate if zakatable. Typically `1.0`. |
| `jewelry.conditions` | string[] | No | Conditions (e.g., `personal_use`, `excessive_amount`). |
| `jewelry.description` | string | No | Ruling explanation. |
| `jewelry.scholarly_basis` | string | No | Scholarly evidence for the ruling. |

#### 3.3 Cryptocurrency (`assets.crypto`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `currency_rate` | number (0-1) | Yes | Rate on BTC, ETH, stablecoins. Typically `1.0`. |
| `trading_rate` | number (0-1) | Yes | Rate on actively traded crypto/NFTs. Typically `1.0`. |
| `liquidity_pool_rate` | number (0-1) | No | **v1.1.0**: Rate on DeFi LP token principal. Defaults to `trading_rate` if omitted. Bradford: `0.0` (only yield received or sale proceeds zakatable). |
| `staking.principal_rate` | number (0-1) | Yes | Rate on staked principal. |
| `staking.rewards_rate` | number (0-1) | Yes | Rate on staking rewards. |
| `staking.vested_only` | boolean | Yes | Whether only vested rewards count. |
| `description` | string | No | Notes on crypto treatment. |
| `scholarly_basis` | string | No | Evidence (e.g., thamaniyya analogy). |

#### 3.4 Investments (`assets.investments`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `active_trading_rate` | number (0-1) | Yes | Rate on day-traded investments. Always `1.0`. |
| `passive_investments.rate` | number (0-1) | Yes | **Key divergence**: `1.0` (Shafi'i, Imam Tahir Anwar), `0.30` (Bradford, Hanbali, Al-Qaradawi proxy), `0.25` (Hanafi, NZF proxy), `0.0` (AMJA income-only, Maliki upon sale). |
| `passive_investments.treatment` | `"market_value"` \| `"underlying_assets"` \| `"income_only"` \| `"upon_sale"` | Yes | Treatment philosophy. See below. |
| `passive_investments.description` | string | No | Detailed explanation. |
| `passive_investments.scholarly_basis` | string | No | Scholarly evidence (e.g., AAOIFI Standard 35). |
| `fund_rates` | object | No | **v1.2.0**: Zakatable share of long-term holdings by [fund type](#fund-types-v120). A type left out follows `passive_investments`. |
| `reits_rate` | number (0-1) | Yes | Rate on Equity REITs (`0.0` for Hanafi, Hanbali, Maliki, AMJA; `0.15` for UK NZF; `0.30` for Bradford, Al-Qaradawi; `1.0` for Shafi'i, Imam Tahir Anwar). |
| `dividends.zakatable` | boolean | Yes | Whether dividends are zakatable. |
| `dividends.rate` | number (0-1) | No | **v1.3.0**: Share of dividends that counts, after purification. Defaults to `1.0`. |
| `dividends.deduct_purification` | boolean | Yes | Whether to deduct haram purification %. |

**Passive Investment Treatment:**
- `"market_value"` — Rate applies to full market value (Shafi'i Southeast Asian state fatwas, Imam Tahir Anwar).
- `"underlying_assets"` — Rate is a proxy for zakatable company assets (Sheikh Joe Bradford, Hanbali Saudi/ZATCA consensus, and Al-Qaradawi presets: 30%. Hanafi and NZF: 25%).
- `"income_only"` — Only dividends/income zakatable, not principal market value (AMJA).
- `"upon_sale"` — **v1.4.0**: Nothing is due while the holding is kept. What it is sold for counts as cash (Maliki, for goods held until their price rises).

#### 3.5 Retirement (`assets.retirement`)

This is the most divergent area across methodologies.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `zakatability` | enum | Yes | Primary method. See below. |
| `fund_rates` | object | No | **v1.2.0**: Zakatable share of a pension by [fund type](#fund-types-v120), for `underlying_assets`. A type left out uses `unspecified_fund_rate`. |
| `unspecified_fund_rate` | number (0-1) | For `underlying_assets` | **v1.2.0**: Share of a retirement balance whose fund type is unknown. |
| `exemption_age` | number | No | Age threshold for `conditional_age`. Omit it to use the law of the account's country. |
| `post_threshold_method` | `"net_accessible"` \| `"proxy_rate"` \| `"full"` | No | What happens after age threshold is met. |
| `post_threshold_rate` | number (0-1) | No | Rate for `proxy_rate` method (e.g., `0.30`). |
| `first_access_method` | `"net_of_tax"` | No | **v1.1.0**: One-time method for the first year of penalty-free access. Replaces `post_threshold_method` that year. Omit for no one-time assessment. |
| `pension_vested_rate` | number (0-1) | No | Rate on vested balance. |
| `penalty_rate` | number (0-1) | No | Early withdrawal penalty. Omit it to use the law of the account's country (US: `0.10`). |
| `penalty_free_age` | number | No | **v1.3.0**: Age from which `penalty_rate` no longer applies. Omit it to use the law of the account's country (US: `59.5`). |
| `separation_age` | number | No | **v1.3.0**: Age from which leaving an employer makes its plan (401(k), 403(b)) penalty-free, so it counts as past `penalty_free_age` and `exemption_age`. IRAs are not affected. Omit it to use the law of the account's country (US: `55`). |
| `tax_rate_source` | `"user_input"` \| `"flat_rate"` | No | Tax rate determination. |
| `flat_tax_rate` | number (0-1) | No | **v1.3.0**: Tax rate for `tax_rate_source: "flat_rate"`. Defaults to `0.30`. |
| `roth_contributions_rate` | number (0-1) | Yes | **Key divergence**: `0.30` (Bradford proxy) vs `1.0` (most others). |
| `roth_earnings_follow_traditional` | boolean | Yes | Whether Roth earnings use same rules as Traditional. |
| `roth_earnings_rate` | number (0-1) | No | **v1.3.0**: Share of Roth earnings that counts when `roth_earnings_follow_traditional` is `false`. Defaults to `1.0`. |
| `roth_earnings_tax_free_age` | number | No | **v1.3.0**: Age from which no income tax is deducted from Roth earnings. Omit it to use the law of the account's country (US: `59.5`). |
| `distributions_always_zakatable` | boolean | Yes | Whether already-withdrawn funds are zakatable. |
| `distributions_rate` | number (0-1) | No | **v1.3.0**: Share of withdrawn funds that counts, when they are zakatable. Defaults to `1.0`. |
| `hsa_rate` | number (0-1) | No | **v1.3.0**: Share of a Health Savings Account that counts. Defaults to the rule for withdrawn funds. |
| `unvested_match_rate` | number (0-1) | No | **v1.3.0**: Share of an unvested employer match that counts. Defaults to `0.0`. |
| `description` | string | No | Ruling explanation. |
| `scholarly_basis` | string | No | Evidence and citations. |

The website and the chat apps only ask whether someone is over 59½. A methodology with a later age than that needs the person's exact age, which only a report link can carry today.

**Zakatability Methods:**
| Value | Description | Used By |
|-------|-------------|---------|
| `"full"` | 100% of vested balance | Imam Tahir Anwar, Hanafi, Shafi'i |
| `"net_accessible"` | Balance minus taxes and penalties | AMJA, Al-Qaradawi, Maliki, Hanbali |
| `"conditional_age"` | Exempt below age, then `post_threshold_method` | Sheikh Joe Bradford |
| `"deferred_upon_access"` | Zakat only when withdrawn | Māl ḍimār strict view |
| `"underlying_assets"` | **v1.2.0**: Zakatable share of what the fund holds, at any age, with no tax or penalty deducted | UK NZF |
| `"exempt"` | Fully exempt | N/A |

#### Fund types (v1.2.0)

`fund_rates` accepts a rate from 0 to 1 for any of these types: `equity`, `shariah`, `property`, `mixed`, `fixed_income` and `gold`.

The calculator reads amounts by fund type from `pensionFunds` and `investmentFunds`. A pension entered by fund type is counted only under `underlying_assets`. Every other method leaves it out and returns it in `unassessedAssets`, so the result must be shown as a subtotal. Applying a rule about US accounts to a pension from another country would be a new ruling.

#### Education savings (`assets.education_savings`, v1.3.0)

Optional. It covers the balance of plans that the person owns, such as a US 529 plan. The engine reads it from `educationSavings`, and the part that is growth from `educationSavingsGrowth` (calculated since **v1.4.0**). Leave the section out if the methodology has no published ruling. A balance is then left out of the total and returned in `unassessedAssets`, so the result must be shown as a subtotal.

| Field | Type | Required | Description |
|---|---|---|---|
| `zakatability` | enum | Yes | `full` (**v1.4.0**): count the whole balance. `net_accessible`: count what could be withdrawn today. Income tax (by `retirement.tax_rate_source`) and the penalty in the country file (`education_savings.law.growth_penalty_rate`) come off the growth only. If the growth isn't given, the whole balance counts. `deferred_upon_access`: nothing is due until money is withdrawn. |
| `reference` | object | Yes | `authority` and `url` of the ruling. |
| `description`, `scholarly_basis` | string | No | The ruling in words, its evidence, and any published view that differs. |
| `guidance` | object | No | **v1.4.0**: The reason for the rule, as in the other sections. Use `our_reading` for what the source does not settle, such as how much of the balance counts. |

#### 3.6 Real Estate (`assets.real_estate`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `primary_residence.zakatable` | boolean | Yes | Always `false`. |
| `rental_property.zakatable` | boolean | Yes | Property value zakatable? Usually `false`. |
| `rental_property.income_zakatable` | boolean | Yes | Rental income zakatable? Usually `true`. |
| `rental_property.income_rate` | number (0-1) | No | **v1.0.1**: Override Zakat rate for rental income. If set, this rate applies to rental income instead of the global 2.5%. Al-Qaradawi: `0.10` (10%, agricultural analogy). Omit for standard rate. |
| `rental_property.income_rate_after_debts` | boolean | No | **v1.3.0**: Whether debts larger than the person's other wealth also reduce the rent that `income_rate` applies to. Defaults to `false`. |
| `for_sale.zakatable` | boolean | Yes | Property for sale. Usually `true` (trade goods). |
| `for_sale.rate` | number (0-1) | Yes | Rate on for-sale property. |
| `land_banking.zakatable` | boolean | Yes | Inactive/undeveloped land held for appreciation. Usually `true` (Bradford, Maliki: `false` — counts once, upon sale). |
| `land_banking.rate` | number (0-1) | Yes | Rate on land banking (`1.0` if it counts every year; `0.0` in Bradford and Maliki). |
| `undecided.zakatable` | boolean | No | **v1.3.0**: Whether property counts while the owner has not decided about it. The calculator explains this rule, because it has no box for it. Omit `undecided` to leave it out until there is a firm intention to sell. |
| `undecided.reference` | object | With `undecided` | `authority` and `url` of the ruling. |

#### 3.7 Business (`assets.business`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `cash_receivables_rate` | number (0-1) | Yes | Rate on business cash/receivables. Usually `1.0`. |
| `service_receivables_rate` | number (0-1) | No | **v1.2.0**: Rate on money owed to the business for services. Defaults to `cash_receivables_rate`. |
| `inventory_rate` | number (0-1) | Yes | Rate on trade inventory. Usually `1.0`. |
| `fixed_assets_rate` | number (0-1) | Yes | Rate on fixed assets. Usually `0.0`. |

#### 3.8 Debts Owed to User (`assets.debts_owed_to_user`)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `good_debt_rate` | number (0-1) | Yes | Rate on collectible debts. Usually `1.0`. Use `0.0` if a loan counts only once it is repaid (Maliki). |
| `bad_debt_rate` | number (0-1) | Yes | Rate on doubtful debts. Usually `0.0`. |
| `bad_debt_on_recovery` | boolean | Yes | Whether bad debt is only zakatable upon recovery. |
| `bad_debt_recovery_rate` | number (0-1) | No | **v1.3.0**: Share of a recovered bad debt that counts, when `bad_debt_on_recovery` is `true`. Defaults to `1.0`. |
| `bad_debt_past_years` | boolean | No | **v1.3.0**: Whether a recovered bad debt is due for every year it was owed (Shafi'i, Hanbali). Each year counts what is left after the Zakat of the year before. Defaults to `false`. |

#### 3.9 Optional Sections

**Illiquid Assets (`assets.illiquid_assets`)** — Optional.
| Field | Type | Description |
|-------|------|-------------|
| `rate` | number (0-1) | Rate on illiquid assets/livestock. Default `1.0`. |

**Trusts (`assets.trusts`)** — Optional.
| Field | Type | Description |
|-------|------|-------------|
| `revocable_rate` | number (0-1) | Rate on revocable trusts. Default `1.0`. |
| `irrevocable_rate` | number (0-1) | Rate on irrevocable trusts. Default `1.0`. |
| `inaccessible_irrevocable_rate` | number (0-1) | **v1.3.0**: Rate on irrevocable trusts the person can't take money from. Default `0.0`. |
| `clat_rate` | number (0-1) | **v1.3.0**: Rate on a charitable lead annuity trust (CLAT) while the charity is paid. Default `0.0`. |

### 4. Liabilities (`liabilities`)

Defines how debts are deducted from wealth.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `method` | enum | Yes | Global deduction philosophy. See below. |
| `commercial_debt` | enum | Yes | `"fully_deductible"` / `"deductible_from_business_assets"` / `"none"`. It describes the rule only: the calculators don't ask for business debts, so it changes no amount yet. |
| `personal_debt.deductible` | boolean | Yes | Master switch for personal debt deduction. |
| `personal_debt.cap` | `"none"` \| `"total_assets"` \| `"total_cash"` | No | Cap on total deduction. Every debt shrinks by the same share. |
| `personal_debt.surplus_assets_first` | boolean | No | **v1.3.0**: Whether debts are first set against belongings beyond the owner's needs (Maliki). The calculator asks for this before the amounts. Defaults to `false`. |
| `personal_debt.loans_only_in_hardship` | boolean | No | **v1.3.0**: Whether loan payments are deducted only if paying Zakat would make them hard to afford (UK, NZF guidance). Results that deduct them say so. Defaults to `false`. |
| `personal_debt.exclude_loan_interest` | boolean | No | **v1.3.0**: Whether the interest in a loan payment must be left out. The calculator asks for the payment without it. Defaults to `false`, which means that the method states no rule. |
| `personal_debt.types.housing` | `"full"` \| `"12_months"` \| `"current_due"` \| `"none"` | No | Mortgage deduction rule. |
| `personal_debt.types.student_loans` | `"full"` \| `"12_months"` \| `"current_due"` \| `"none"` | No | Student loan deduction. |
| `personal_debt.types.credit_cards` | `"full"` \| `"none"` | No | Credit card deduction. |
| `personal_debt.types.living_expenses` | `"full"` \| `"12_months"` \| `"current_due"` \| `"none"` | No | Living expense deduction. |
| `personal_debt.types.insurance` | `"full"` \| `"current_due"` \| `"none"` | No | Insurance premium deduction. |
| `personal_debt.types.unpaid_bills` | `"full"` \| `"none"` | No | Unpaid bills deduction. |
| `personal_debt.types.taxes` | `"full"` \| `"current_due"` \| `"none"` | No | Tax payment deduction. |

**Deduction Methods:**
| Value | Description | Used By |
|-------|-------------|---------|
| `"full_deduction"` | Debts reduce the wealth that counts. `personal_debt.types` sets how much of each debt | Hanafi, Hanbali, Imam Tahir Anwar |
| `"no_deduction"` | Debts do NOT reduce Zakat | Shafi'i |
| `"12_month_rule"` | Debts due within coming year | Maliki, Al-Qaradawi, UK NZF |
| `"current_due_only"` | Only currently due payments | Sheikh Joe Bradford, AMJA |

**Per-Category Rule Values:**
| Value | Behavior |
|-------|----------|
| `"full"` | Annualized (12× monthly) or total balance |
| `"12_months"` | 12 months of payments |
| `"current_due"` | Current month's payment only |
| `"none"` | Not deductible |

---

## Example: The Rules of the Hanafi Preset

These are the rules of the built-in Hanafi method, without its citations, reasons and texts. The complete file is [`hanafi.json`](../../../packages/core/src/config/methods/hanafi.json).

```json
{
  "meta": {
    "id": "hanafi-standard",
    "name": "Hanafi",
    "version": "1.5.1",
    "zmcs_version": "1.4.0",
    "author": "ZakatFlow Official",
    "follows": "school",
    "tier": "official",
    "description": "The Hanafi school, with answers of today's Hanafi scholars and our own readings for modern assets. Jewelry counts, long-term shares count at 25%, rental REITs count only on their dividends, the full vested retirement balance counts, and debts are taken off, with 12 months of payments for a long loan."
  },
  "thresholds": {
    "nisab": {
      "default_standard": "silver",
      "gold_only_standard": "gold",
      "gold_grams": 87.48,
      "silver_grams": 612.36,
      "year_rule": "start_and_end"
    },
    "zakat_rate": {
      "lunar": 0.025,
      "solar": 0.02577
    }
  },
  "assets": {
    "cash": {
      "zakatable": true,
      "rate": 1
    },
    "precious_metals": {
      "investment_gold_rate": 1,
      "investment_silver_rate": 1,
      "jewelry": {
        "zakatable": true,
        "rate": 1,
        "conditions": []
      }
    },
    "crypto": {
      "currency_rate": 1,
      "trading_rate": 1,
      "staking": {
        "principal_rate": 1,
        "rewards_rate": 1,
        "vested_only": true
      }
    },
    "investments": {
      "active_trading_rate": 1,
      "passive_investments": {
        "rate": 0.25,
        "treatment": "underlying_assets"
      },
      "reits_rate": 0,
      "dividends": {
        "zakatable": true,
        "deduct_purification": true
      },
      "fund_rates": {
        "property": 0,
        "fixed_income": 1,
        "gold": 1
      }
    },
    "retirement": {
      "zakatability": "full",
      "pension_vested_rate": 1,
      "roth_contributions_rate": 1,
      "roth_earnings_follow_traditional": true,
      "distributions_always_zakatable": true
    },
    "education_savings": {
      "zakatability": "full",
      "reference": {
        "authority": "Darul Iftaa Chicago, Fatwa 1452 (March 2026)",
        "url": "https://daruliftaa.us/fatwa/1452/"
      }
    },
    "real_estate": {
      "primary_residence": {
        "zakatable": false
      },
      "rental_property": {
        "zakatable": false,
        "income_zakatable": true
      },
      "for_sale": {
        "zakatable": true,
        "rate": 1
      },
      "land_banking": {
        "zakatable": true,
        "rate": 1
      }
    },
    "business": {
      "cash_receivables_rate": 1,
      "inventory_rate": 1,
      "fixed_assets_rate": 0
    },
    "debts_owed_to_user": {
      "good_debt_rate": 1,
      "bad_debt_rate": 0,
      "bad_debt_on_recovery": true
    },
    "trusts": {
      "revocable_rate": 1,
      "irrevocable_rate": 1
    }
  },
  "liabilities": {
    "method": "full_deduction",
    "commercial_debt": "fully_deductible",
    "personal_debt": {
      "deductible": true,
      "types": {
        "housing": "12_months",
        "student_loans": "12_months",
        "credit_cards": "full",
        "living_expenses": "none",
        "insurance": "full",
        "unpaid_bills": "full",
        "taxes": "full"
      }
    }
  }
}
```

---

## Cross-Methodology Comparison

### Jewelry Zakatability
| Methodology | Jewelry Zakatable? | Basis |
|-------------|-------------------|-------|
| **Hanafi** | Yes | Gold/silver are monetary by nature |
| **Imam Tahir Anwar** | Yes | Hanafi position |
| **Sheikh Joe Bradford** | Yes | Precautionary (Ahwat) position |
| **AMJA** | No | Majority view (personal adornment exempt) |
| **Shafi'i** | No | Al-Nawawi: permissible use exemption |
| **Maliki** | No | Khalil: personal adornment exempt |
| **Hanbali** | No | Ibn Qudama: majority view |
| **Al-Qaradawi** | No (recommended) | Exempt but paying is "safer" (Ahwat) |
| **UK NZF** | Yes | NZF: gold and silver count, also if worn |

### Passive Investment Treatment
| Methodology | Rate | Treatment | Basis |
|-------------|------|-----------|-------|
| **Hanafi** | 25% (0% rental REITs) | Underlying assets | Part owner pays on company's zakatable assets (25% estimate); rental REIT building principal exempt |
| **UK NZF** | 25% (15% property funds/REITs) | Underlying assets | NZF FTSE 100 proxy (25%). 15% is its figure for property funds in a pension. Using it for REITs is ZakatFlow's reading |
| **Hanbali** | 30% (0% rental REITs) | Underlying assets | Saudi/Hanbali consensus (ZATCA Individual Guide §3.6/§3.8, Ibn ʿUthaymīn, al-Ghufailī, OIC IIFA Res. 28); 30% when the balance sheet is unavailable is ZakatFlow's reading |
| **Shafi'i** | 100% | Market value | Southeast Asian Shafi'i state fatwas (Malaysia WP 94th Meeting, Selangor LZS, Singapore MUIS); Middle Eastern Shafi'i authorities (Jordan #3279, Egypt Dar al-Ifta) use underlying assets |
| **Maliki** | 0% while held | Upon sale | Goods held until their price rises (*muḥtakir*) |
| **Imam Tahir Anwar** | 100% | Market value | Strong ownership |
| **Sheikh Joe Bradford** | 30% | Underlying assets | His estimate, from a market survey |
| **Al-Qaradawi** | 30% | Underlying assets | ZakatFlow's proxy reading; *Fiqh al-Zakāh* Vol. 1 prefers 10% of net profits for industrial shares and underlying zakatable assets for commercial shares |
| **AMJA** | 0% (dividends only) | Income only | Exploited asset analogy (2010–2011 fatwas) |

### Retirement (401k/IRA, Age 35)
| Methodology | Method | Zakatable Amount (on $100k) |
|-------------|--------|----------------------------|
| **Sheikh Joe Bradford** | Exempt (<59.5); first-year net-of-tax (`v1.1.0`), then 30% proxy | $0 |
| **AMJA** | Net accessible | $65,000 (after 25% tax + 10% penalty) |
| **Al-Qaradawi** | Net accessible | $65,000 (accessible = zakatable) |
| **Maliki/Hanbali** | Net accessible | $65,000 |
| **Hanafi/Shafi'i** | Full balance | $100,000 |
| **UK NZF** | Share by fund type | $15,000 to $100,000; $27,000 if the type is unknown |
| **Imam Tahir Anwar** | Full balance | $100,000 |

### Rental Income Treatment (v1.0.1)
| Methodology | Income Zakatable? | Rate | Basis |
|-------------|-------------------|------|-------|
| **All except Al-Qaradawi** | Yes | 2.5% (global) | Rental income enters standard asset pool |
| **Al-Qaradawi** | Yes | **10%** (override) | Agricultural analogy — rental buildings = land watered by rain (ʿushr rate). Implemented via `income_rate` override in ZMCS v1.0.1 multi-rate calculation. |

### Debt Deduction
| Methodology | Method | Mortgage Treatment | Credit Card | Living Expenses |
|-------------|--------|--------------------|-------------|-----------------|
| **Hanafi** | Debts deducted | 12 months | Full balance | None |
| **Hanbali** | Debts deducted | 12 months | Full balance | None |
| **Imam Tahir Anwar** | Debts due now | This month only | Full balance | One month |
| **Bradford** | Current due only | This month only | Full balance | One month |
| **Al-Qaradawi** | 12-month rule | 12 months | Full balance | None |
| **Maliki** | 12-month rule | 12 months | Full balance | None |
| **AMJA** | Current due only | This month only | Full balance | One month |
| **Shafi'i** | No deduction | None | None | None |
| **UK NZF** | 12-month rule, loans only in hardship | 12 months, without interest | Full balance | None |

---

## Validation

ZMCS configurations are validated at runtime using Zod schemas (`packages/core/src/config/schema.ts`). The canonical TypeScript types are inferred from these schemas (`packages/core/src/config/types.ts`).

### Validation Workflow
```
Your JSON → loadMethodologyConfig() → { config, errors, isFallback }
```

If a config is invalid, `isFallback` is `true`, `errors` says what is wrong, and `config` is the default method. Check `isFallback` before you calculate. Otherwise the result follows another methodology than the one you gave.

### Compliance Testing
All registered presets are validated by `apps/web/src/lib/__tests__/zmcs_compliance.test.ts`:
1. **Schema validation** — Every preset passes full Zod validation.
2. **Metadata completeness** — All required fields present and `zmcs_version` is a compatible `1.x` semver string.
3. **Calculation sanity** — Produces Zakat > 0 for canonical test case.
4. **Methodology-specific rules** — Jewelry, debt, retirement rules verified.
5. **Documentation completeness** — Description and scholarly_basis strings present.
6. **Cross-methodology comparison** — The presets produce distinct results.

---

## How ZMCS Drives the Calculation Engine

The ZakatFlow engine is fully config-driven. No methodology-specific `if/else` branches exist in the calculator — every decision reads from the loaded ZMCS config.

### Configuration Resolution
```
User selects "Hanafi" → engine loads methods/hanafi.json from the preset registry
Priority: explicit config > madhab preset > DEFAULT_CONFIG (Bradford)
```

### Asset Calculation
For each asset class, the engine reads the config value:
- Is jewelry zakatable? → `config.assets.precious_metals.jewelry.zakatable`
- At what rate? → `config.assets.precious_metals.jewelry.rate`
- Passive investments? → `config.assets.investments.passive_investments.rate`

### Multi-Rate Support (v1.0.1)
Some configs define rate overrides (e.g., `rental_property.income_rate = 0.10`). The engine separates override pools from the standard pool automatically and applies distinct Zakat rates per pool.

### Liability Deduction
`config.liabilities.method` determines the global deduction philosophy. Per-category rules (`housing`, `student_loans`, etc.) provide granular control.

### Result
The engine produces an identical output structure regardless of which config was loaded. Only the numbers change based on the methodology's rulings.

---

## Adding a New Methodology

1. Copy an existing method file from `packages/core/src/config/methods/`.
2. Modify the values to match the scholar's rulings.
3. Add scholarly citations in `description` and `scholarly_basis` fields, and the reasons in plain words in `guidance`.
4. Add it to the products that offer it in `packages/core/src/config/releases.json`, and build the core package.
5. The calculator immediately supports the new methodology — **no engine code changes needed**.
6. Add the expected amounts to the answer key (`methodologyRulebook.ts`), and run the tests.
7. Submit for scholar audit (see CONTRIBUTING.md, Track 3).

---

## Scalability Architecture

The ZMCS config is **exhaustive by design**. Every decision point the calculator can encounter has a corresponding config field. This means:
- No special-case code for individual methodologies (multi-rate overrides are config-driven too).
- New optional fields can be added in minor (`1.x`) releases without modifying existing configs.
- The schema is validated by Zod, so invalid configs are caught when they are loaded. Built-in methods are checked by the tests, which also find misspelled fields.
- Community configs go through the same validation pipeline as official presets.

---

## Creating a Custom Configuration

1. Start from an existing method (`packages/core/src/config/methods/*.json`).
2. Modify the parameters to match your local fatwa or institutional ruling.
3. Update `meta.id`, `meta.name`, `meta.author`, and `meta.description`.
4. Add `description` and `scholarly_basis` strings to document your choices.
5. Validate with `loadMethodologyConfig(yourConfig)`.

---

## Version History & Backward Compatibility

ZMCS follows Semantic Versioning (`MAJOR.MINOR.PATCH`). All `1.x` configs (`1.0.0`, `1.0.1`, `1.1.0`, `1.2.0`, `1.3.0`, `1.4.0`) are fully backward-compatible — configs targeting `1.0.0` require **no edits** to run on a `1.4.0` engine.

| Version | Date | Changes | Impact on Existing Configs |
|---------|------|---------|----------------------------|
| **v1.4.0** | December 27, 2026 | Added the `upon_sale` treatment for long-term shares, the `full` rule for education savings, whose balance is now calculated, optional `guidance.our_reading`, and optional `nisab.gold_only_standard`. | **None** from the schema. These built-in presets now follow confirmed contemporary and classical sources and calculate different amounts: `hanafi` 1.5.0 (long-term shares at 25%, rental REITs and property funds exempt on principal, parent-owned 529 plans `full`, gold Nisab for gold alone, no future living expenses deducted), `uk_nzf` 1.2.0 (rental REITs and property funds at NZF's 15% Direct Property Fund proxy, gold Nisab for gold alone), `maliki` 1.4.0 (long-term shares, REITs and land count when sold, no future living expenses deducted), `hanbali` 1.4.0 (long-term shares at 30% underlying-assets proxy and rental REITs/property funds exempt on principal per Saudi ZATCA & Hanbali consensus, no living expenses deducted), `qaradawi` 1.3.1 (no future living expenses deducted from year-end savings), `amja` 1.3.1 (gold Nisab, solar rate 2.575%), `bradford` 1.3.3 (solar rate 2.578%, continuous `year_rule`). |
| **v1.3.0** | December 26, 2026 | Added optional fields for every rule the calculators used to hold themselves, and for the reason behind a rule. Each one is marked **v1.3.0** in the schema reference. `personal_debt.cap` is now enforced. | **None** for built-in presets. A config that sets `cap`, or leaves out `personal_debt.types`, now follows its own rule: the cap applies, and student loans follow `method`. |
| **v1.2.0** | December 25, 2026 | Added the `underlying_assets` retirement method with `fund_rates` and `unspecified_fund_rate`, and optional `assets.investments.fund_rates` and `assets.business.service_receivables_rate`. | **None** — every new field is optional, and existing presets calculate the same amounts. |
| **v1.1.0** | December 24, 2026 | Added optional `assets.retirement.first_access_method` (`"net_of_tax"`) and optional `assets.crypto.liquidity_pool_rate` (defaults to `trading_rate`). Aligned `bradford` preset (`v1.1.0`) with *Simple Zakat Guide* (3rd Ed.). | **None** — both fields are optional with safe defaults; all `1.0.0` presets remain untouched and valid. |
| **v1.0.1** | February 17, 2026 | Added optional `assets.real_estate.rental_property.income_rate` for multi-rate Zakat calculation (Al-Qaradawi 10% agricultural analogy). | **None** — omitted field uses global rate. |
| **v1.0.0** | February 2026 | Initial ZMCS release with 8 official methodologies. | Baseline. |

---

*ZMCS v1.4.0 — December 27, 2026*
*ZakatFlow — zakatflow.org*
