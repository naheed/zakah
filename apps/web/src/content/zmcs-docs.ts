/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */


import { Coins, Bank, Gavel, Scales, Calculator, Scroll, Buildings, Wallet, UserMinus, Icon, CurrencyBtc, HouseLine, Briefcase, ChartLineUp, PiggyBank, HandCoins } from "@phosphor-icons/react";

// =============================================================================
// ZMCS UI Documentation Content (v1.4.0)
// =============================================================================
//
// This file defines the structured content for the ZMCS specification page
// (/methodology/zmcs). Each section maps to a top-level ZMCS schema section,
// and each field documents a configurable parameter with its type, description,
// options, and default value.
//
// This is the USER-FACING documentation layer. For the machine-readable schema,
// see packages/core/src/config/schema.ts.
//

export interface ZMCSField {
    path: string;
    type: string;
    description: string;
    /** Extended scholarly explanation, shown in an expandable "Scholarly detail" section. */
    detail?: string;
    options?: { value: string; label: string }[];
    default?: string;
    required: boolean;
    group?: string;
    groupIcon?: Icon;
    /** Key in fiqhExplanations linking this config field to its user-facing Why?. */
    helpText?: string;
    /** Field category: 'calculation' (default), 'content' (UI-facing text like tooltips), or 'metadata'. */
    category?: 'calculation' | 'content' | 'metadata';
}

export interface ZMCSSection {
    id: string;
    title: string;
    icon?: Icon;
    description: string;
    fields: ZMCSField[];
}

const GUIDANCE_DESCRIPTION = "Why the rule is what it is (v1.3.0): `why` in plain words, `sources` as a list of `{ title, url }`, `basis`, and `our_reading` for a part that no source settles (v1.4.0). The basis 'published' needs a source. The basis 'our_reading' tells readers that the author explains the rule. The calculator shows it under 'Why?'.";

export const ZMCS_DOCS: ZMCSSection[] = [
    // ─────────────────────────────────────────────────────────────────────
    // 1. METADATA
    // ─────────────────────────────────────────────────────────────────────
    {
        id: "meta",
        title: "Metadata",
        icon: Scroll,
        description: "Identity, versioning, and attribution for the methodology configuration.",
        fields: [
            {
                path: "meta.id",
                type: "string",
                description: "Unique slug identifier for this configuration (e.g., 'hanafi-standard'). Must be URL-safe.",
                required: true,
            },
            {
                path: "meta.name",
                type: "string",
                description: "Human-readable display name for the methodology (e.g., 'Hanafi Standard').",
                required: true,
            },
            {
                path: "meta.version",
                type: "string",
                description: "Semantic version of this config file (e.g., '1.1.0'). Tracks rule changes over time.",
                required: true,
            },
            {
                path: "meta.zmcs_version",
                type: "string",
                description: "ZMCS schema version this config targets (e.g., '1.4.0'; earlier '1.x' configs remain fully compatible).",
                default: "1.0.0",
                required: true,
            },
            {
                path: "meta.author",
                type: "string",
                description: "Organization or scholar responsible for this configuration.",
                required: true,
            },
            {
                path: "meta.description",
                type: "string",
                description: "Brief summary of the methodology's approach and key rulings.",
                required: true,
            },
            {
                path: "meta.follows",
                type: "enum",
                description: "Whose rulings the method follows (v1.4.0). The lists of methods are grouped by it. It changes no amount.",
                options: [
                    { value: "scholar", label: "Scholar: the rulings of one named scholar." },
                    { value: "organization", label: "Organization: the rulings or guidance that a council or charity publishes." },
                    { value: "school", label: "School: the general position of a classical school (madhhab)." },
                ],
                required: false,
                category: "metadata",
            },
            {
                path: "meta.ui_label",
                type: "string",
                description: "Short label for methodology selector dropdowns (e.g., 'AMJA Compliant').",
                required: false,
            },
            {
                path: "meta.ui_summary",
                type: "string",
                description: "One line for the list of methodologies: what sets this one apart. Falls back to the description.",
                required: false,
            },
            {
                path: "meta.notes",
                type: "string[]",
                description: "For the people who maintain the config: further sources, limits and open questions (v1.3.0). No product shows them.",
                required: false,
            },
            {
                path: "meta.tier",
                type: "enum",
                description: "Maintenance tier of this preset.",
                options: [
                    { value: "official", label: "Official — Maintained and tested by ZakatFlow based on published scholarly sources." },
                    { value: "community", label: "Community — Contributed by external scholars or institutions." },
                ],
                default: "community",
                required: false,
                category: "metadata",
            },
            {
                path: "meta.scholar_url",
                type: "string (url)",
                description: "Link to the scholar's website or institution's official page.",
                required: false,
            },
            {
                path: "meta.reference.authority",
                type: "string",
                description: "Name of the scholar, fiqh text, or Shariah institution whose rulings this configuration represents.",
                required: false,
                category: "metadata",
            },
            {
                path: "meta.reference.date",
                type: "string (ISO 8601)",
                description: "Publication or revision date of the referenced ruling or source text (e.g., '2026-02-26').",
                required: false,
                category: "metadata",
            },
            {
                path: "meta.reference.url",
                type: "string (url)",
                description: "Link to the public fatwa, book, or official ruling document.",
                required: false,
                category: "metadata",
            },
            {
                path: "meta.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for this section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                category: "content",
            },
        ],
    },

    // ─────────────────────────────────────────────────────────────────────
    // 2. THRESHOLDS
    // ─────────────────────────────────────────────────────────────────────
    {
        id: "thresholds",
        title: "Thresholds",
        icon: Scales,
        description: "Base constants defining the minimum zakatable wealth (Nisab) and the Zakat rates.",
        fields: [
            {
                path: "thresholds.nisab.default_standard",
                type: "enum",
                description: "Which metal sets the minimum wealth on which Zakat is due (Nisab).",
                options: [
                    { value: "silver", label: "Silver. The lower threshold today, so more people give." },
                    { value: "gold", label: "Gold. The higher threshold today, so people with modest savings do not owe Zakat." },
                ],
                required: true,
                helpText: "silverNisab",
            },
            {
                path: "thresholds.nisab.gold_only_standard",
                type: "enum",
                description: "The standard for someone whose only counted wealth is gold (v1.4.0). Any other counted wealth, even a little cash, brings back `default_standard`. Omit it to use `default_standard` for everyone.",
                options: [
                    { value: "gold", label: "Gold. Hanafi and NZF rule: gold on its own is measured by its own weight." },
                    { value: "silver", label: "Silver." },
                ],
                required: false,
            },
            {
                path: "thresholds.nisab.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Nisab section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                category: "content",
            },
            {
                path: "thresholds.nisab.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },
            {
                path: "thresholds.nisab.gold_grams",
                type: "number",
                description: "Nisab threshold in grams of gold. Classical consensus: 85g (20 Mithqal/Dinars). Some scholars use 87.48g.",
                default: "85.0",
                required: true,
            },
            {
                path: "thresholds.nisab.silver_grams",
                type: "number",
                description: "Nisab threshold in grams of silver. Classical consensus: 595g (200 Dirhams). Some scholars use 612.36g.",
                default: "595.0",
                required: true,
            },
            {
                path: "thresholds.nisab.year_rule",
                type: "enum",
                description: "What a drop below the Nisab during the year does. Omit it if the methodology has no published position.",
                options: [
                    { value: "start_and_end", label: "Only the start and the end of the year matter." },
                    { value: "continuous", label: "The year ends, and a new one starts when the Nisab is reached again." },
                ],
                required: false,
            },
            {
                path: "thresholds.nisab.description",
                type: "string",
                description: "Methodology-specific notes explaining the rationale behind the chosen Nisab standard and values.",
                required: false,
            },
            {
                path: "thresholds.zakat_rate.lunar",
                type: "number (0-1)",
                description: "Zakat rate for Hijri (Lunar) calendar year (~354 days).",
                default: "0.025 (2.5%)",
                required: true,
            },
            {
                path: "thresholds.zakat_rate.solar",
                type: "number (0-1)",
                description: "Adjusted rate for Gregorian (Solar) year (~365 days). Accounts for the 11-day difference.",
                default: "0.02577 (2.577%)",
                required: true,
            },
            {
                path: "thresholds.zakat_rate.description",
                type: "string",
                description: "Notes on how the Zakat rate was derived or any special considerations (e.g., solar year adjustment methodology).",
                required: false,
            },
            {
                path: "thresholds.zakat_rate.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Zakat Rate section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                category: "content",
            },
        ],
    },

    // ─────────────────────────────────────────────────────────────────────
    // 3. ASSETS
    // ─────────────────────────────────────────────────────────────────────
    {
        id: "assets",
        title: "Assets",
        icon: Coins,
        description: "Rules determining zakatability and valuation for each asset class. This is where methodologies diverge most significantly.",
        fields: [
            // ── Cash ──
            {
                path: "assets.cash.zakatable",
                type: "boolean",
                description: "Whether cash on hand, checking, savings, and digital wallets are zakatable. Universally true.",
                default: "true",
                required: true,
                group: "Cash",
                groupIcon: Wallet,
                helpText: "checkingAccounts",
            },
            {
                path: "assets.cash.rate",
                type: "number (0-1)",
                description: "Rate applied to cash holdings. Universally 1.0 (100% of cash is zakatable).",
                default: "1.0",
                required: true,
                group: "Cash",
            },
            {
                path: "assets.cash.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Cash section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Cash",
                category: "content",
            },
            {
                path: "assets.cash.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },


            // ── Precious Metals / Jewelry ──
            {
                path: "assets.precious_metals.investment_gold_rate",
                type: "number (0-1)",
                description: "Zakat rate on gold held as investment (bullion, coins, bars). Always 1.0 — investment gold is universally zakatable.",
                default: "1.0",
                required: true,
                group: "Precious Metals",
                groupIcon: Coins,
            },
            {
                path: "assets.precious_metals.investment_silver_rate",
                type: "number (0-1)",
                description: "Zakat rate on silver held as investment. Always 1.0 — investment silver is universally zakatable.",
                default: "1.0",
                required: true,
                group: "Precious Metals",
            },
            {
                path: "assets.precious_metals.jewelry.zakatable",
                type: "boolean",
                description: "Whether personal-use gold and silver jewelry is subject to Zakat.",
                detail: "Hanafi and Bradford methodologies hold all gold and silver as monetary by nature (thaman) and therefore zakatable. The majority view (Shafi'i, Maliki, Hanbali, AMJA) exempts jewelry worn for permissible personal adornment.",
                required: true,
                group: "Precious Metals",
                helpText: "jewelryExemption",
            },
            {
                path: "assets.precious_metals.jewelry.rate",
                type: "number (0-1)",
                description: "Rate applied to jewelry if zakatable. Typically 1.0 (100% of market value).",
                default: "1.0",
                required: true,
                group: "Precious Metals",
            },
            {
                path: "assets.precious_metals.jewelry.conditions",
                type: "string[]",
                description: "Optional conditions affecting zakatability (e.g., 'personal_use', 'excessive_amount'). Empty array means no special conditions.",
                required: false,
                group: "Precious Metals",
            },
            {
                path: "assets.precious_metals.jewelry.description",
                type: "string",
                description: "Methodology-specific explanation of the jewelry ruling and its rationale.",
                required: false,
                group: "Precious Metals",
            },
            {
                path: "assets.precious_metals.jewelry.scholarly_basis",
                type: "string",
                description: "Citation of the scholarly evidence supporting this ruling. Include hadith references, fiqh texts, fatwa numbers, or institutional standards (e.g., AAOIFI Standard No. 35). This field is critical for scholarly audit and verification.",
                required: false,
                group: "Precious Metals",
            },
            {
                path: "assets.precious_metals.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Precious Metals section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Precious Metals",
                category: "content",
            },
            {
                path: "assets.precious_metals.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },


            // ── Crypto ──
            {
                path: "assets.crypto.currency_rate",
                type: "number (0-1)",
                description: "Zakat rate on cryptocurrency held as currency/store of value (BTC, ETH, stablecoins).",
                default: "1.0",
                required: true,
                group: "Cryptocurrency",
                groupIcon: CurrencyBtc,
                helpText: "cryptoCurrency",
            },
            {
                path: "assets.crypto.trading_rate",
                type: "number (0-1)",
                description: "Zakat rate on actively traded crypto assets and NFTs. Treated as trade goods (ʿurūḍ al-tijārah).",
                default: "1.0",
                required: true,
                group: "Cryptocurrency",
            },
            {
                path: "assets.crypto.staking.principal_rate",
                type: "number (0-1)",
                description: "Zakat rate on the principal amount locked in staking/yield farming.",
                default: "1.0",
                required: true,
                group: "Cryptocurrency",
            },
            {
                path: "assets.crypto.staking.rewards_rate",
                type: "number (0-1)",
                description: "Zakat rate on staking/yield rewards. May differ from principal if rewards are considered separate income.",
                default: "1.0",
                required: true,
                group: "Cryptocurrency",
            },
            {
                path: "assets.crypto.staking.vested_only",
                type: "boolean",
                description: "If true, only vested (claimable) staking rewards are counted. Unvested/locked rewards excluded.",
                default: "true",
                required: true,
                group: "Cryptocurrency",
                helpText: "stakedAssets",
            },
            {
                path: "assets.crypto.liquidity_pool_rate",
                type: "number (0-1)",
                description: "Optional Zakat rate on DeFi liquidity pool (LP) token principal (v1.1.0). Omit to inherit trading_rate (1.0). Bradford sets 0.0 (only yield/dividends received or gross proceeds upon sale are zakatable).",
                default: "trading_rate",
                required: false,
                group: "Cryptocurrency",
                helpText: "defiLiquidity",
            },
            {
                path: "assets.crypto.description",
                type: "string",
                description: "Methodology-specific notes on the treatment of cryptocurrency and digital assets.",
                required: false,
                group: "Cryptocurrency",
            },
            {
                path: "assets.crypto.scholarly_basis",
                type: "string",
                description: "Scholarly evidence for crypto treatment (e.g., thamaniyya analogy to gold/silver, AAOIFI guidance).",
                required: false,
                group: "Cryptocurrency",
            },
            {
                path: "assets.crypto.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Crypto section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Cryptocurrency",
                category: "content",
            },
            {
                path: "assets.crypto.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },


            // ── Investments ──
            {
                path: "assets.investments.active_trading_rate",
                type: "number (0-1)",
                description: "Zakat rate on actively traded investments (day/swing trading). Treated as trade goods.",
                default: "1.0",
                required: true,
                group: "Investments",
                groupIcon: ChartLineUp,
                helpText: "activeInvestments",
            },
            {
                path: "assets.investments.passive_investments.rate",
                type: "number (0-1)",
                description: "Zakatable portion of passive investment market value.",
                detail: "1.0 counts the full market value. A rate between 0 and 1 is an estimate of the company's zakatable assets, such as Sheikh Joe Bradford's 0.30 or NZF's 0.25. 0.0 leaves the shares out: only dividends count (AMJA), or what the shares are sold for (Maliki).",
                required: true,
                group: "Investments",
                helpText: "thirtyPercentRule",
            },
            {
                path: "assets.investments.passive_investments.treatment",
                type: "enum",
                description: "Treatment philosophy for passive (long-term, buy-and-hold) investments.",
                options: [
                    { value: "market_value", label: "Market Value — Full market value is zakatable (Shafi'i, Imam Tahir Anwar)." },
                    { value: "underlying_assets", label: "Underlying Assets — Proxy % represents zakatable company assets (Bradford, Hanbali and Al-Qaradawi 30%, Hanafi and NZF 25%)." },
                    { value: "income_only", label: "Income Only — Only dividends/distributions are zakatable, NOT principal (AMJA exploited-asset view)." },
                    { value: "upon_sale", label: "Upon Sale — Nothing is due while held. What it is sold for counts as cash (Maliki, v1.4.0)." },
                ],
                required: true,
                group: "Investments",
            },
            {
                path: "assets.investments.dividends.zakatable",
                type: "boolean",
                description: "Whether dividend income is zakatable. Universally true across all methodologies.",
                default: "true",
                required: true,
                group: "Investments",
            },
            {
                path: "assets.investments.dividends.deduct_purification",
                type: "boolean",
                description: "If true, the haram purification percentage is deducted from dividends before Zakat calculation.",
                required: true,
                group: "Investments",
            },
            {
                path: "assets.investments.dividends.rate",
                type: "number (0-1)",
                description: "Share of dividends that counts, after any purification (v1.3.0).",
                default: "1.0",
                required: false,
                group: "Investments",
            },
            {
                path: "assets.investments.fund_rates",
                type: "object",
                description: "Optional zakatable share of long-term holdings by fund type (v1.2.0). Types: equity, shariah, property, mixed, fixed_income and gold. A type left out follows passive_investments.",
                required: false,
                group: "Investments",
            },
            {
                path: "assets.investments.reits_rate",
                type: "number (0-1)",
                description: "Zakat rate on Equity REITs. Usually follows passive investment rate. Avoid Mortgage REITs (Shariah compliance concern).",
                required: true,
                group: "Investments",
            },
            {
                path: "assets.investments.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Investments section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Investments",
                category: "content",
            },
            {
                path: "assets.investments.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },

            // ── Retirement ──
            {
                path: "assets.retirement.zakatability",
                type: "enum",
                description: "Primary method for calculating the zakatable amount of retirement accounts (401k, IRA).",
                detail: "This is the most divergent parameter across methodologies. Options range from full balance (strong ownership) to complete exemption, with net-accessible and conditional-age approaches in between.",
                options: [
                    { value: "full", label: "Full Balance — 100% of vested balance (Imam Tahir Anwar, Hanafi, Shafi'i)." },
                    { value: "net_accessible", label: "Net Accessible — Balance minus taxes and penalties (AMJA, Al-Qaradawi, Maliki, Hanbali)." },
                    { value: "conditional_age", label: "Conditional Age — Exempt below threshold (e.g., 59.5), then post_threshold_method applies (Bradford)." },
                    { value: "deferred_upon_access", label: "Deferred — Zakat due only when funds are actually withdrawn (Māl ḍimār strict view)." },
                    { value: "underlying_assets", label: "Underlying Assets — Zakatable share of what the fund holds, at any age, with no tax or penalty deducted (v1.2.0)." },
                    { value: "exempt", label: "Exempt — Fully exempt from Zakat." },
                ],
                required: true,
                group: "Retirement",
                groupIcon: PiggyBank,
                helpText: "retirementAccounts",
            },
            {
                path: "assets.retirement.fund_rates",
                type: "object",
                description: "Zakatable share of a pension by fund type, for the 'underlying_assets' method (v1.2.0). Types: equity, shariah, property, mixed, fixed_income and gold. A type left out uses unspecified_fund_rate.",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.unspecified_fund_rate",
                type: "number (0-1)",
                description: "Zakatable share of a retirement balance whose fund type is unknown (v1.2.0). The 'underlying_assets' method requires it.",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.exemption_age",
                type: "number",
                description: "Age threshold for 'conditional_age' rule. Below this age, retirement funds are exempt. Omit it to use the law of the account's country (US: 59.5).",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.post_threshold_method",
                type: "enum",
                description: "Calculation method once the age threshold is reached (for 'conditional_age' only).",
                options: [
                    { value: "net_accessible", label: "Net Accessible — Deduct taxes and penalties from balance." },
                    { value: "proxy_rate", label: "Proxy Rate — Apply flat percentage to market value (Bradford: 30%)." },
                    { value: "full", label: "Full — Entire balance becomes zakatable." },
                ],
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.post_threshold_rate",
                type: "number (0-1)",
                description: "Rate for the 'proxy_rate' post-threshold method (e.g., Bradford uses 0.30 / 30%).",
                default: "0.30",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.first_access_method",
                type: "enum",
                description: "One-time method for the year 'conditional_age' funds first become accessible (v1.1.0). It replaces post_threshold_method for that year only. Omit it for no one-time assessment.",
                options: [
                    { value: "net_of_tax", label: "Net of Tax — Full balance minus income tax, once (Bradford)." },
                ],
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.pension_vested_rate",
                type: "number (0-1)",
                description: "Zakat rate on the vested balance of pension/defined-benefit plans.",
                default: "1.0",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.penalty_rate",
                type: "number (0-1)",
                description: "Early withdrawal penalty rate deducted from net-accessible calculation. Omit it to use the law of the account's country (US: 0.10).",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.penalty_free_age",
                type: "number",
                description: "Age from which penalty_rate no longer applies (v1.3.0). Omit it to use the law of the account's country (US: 59.5).",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.separation_age",
                type: "number",
                description: "Age from which leaving an employer makes its plan penalty-free (v1.3.0). IRAs are not affected. Omit it to use the law of the account's country (US: 55).",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.tax_rate_source",
                type: "enum",
                description: "How the tax rate for net-accessible calculation is determined.",
                options: [
                    { value: "user_input", label: "User Input — User enters their marginal tax rate." },
                    { value: "flat_rate", label: "Flat Rate — Config specifies a fixed tax rate." },
                ],
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.flat_tax_rate",
                type: "number (0-1)",
                description: "Tax rate used when tax_rate_source is 'flat_rate' (v1.3.0).",
                default: "0.30",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.roth_contributions_rate",
                type: "number (0-1)",
                description: "Zakat rate on Roth IRA contributions (always accessible tax-free). Bradford: 0.30 (proxy). Most others: 1.0 (fully zakatable).",
                required: true,
                group: "Retirement",
                helpText: "rothContributions",
            },
            {
                path: "assets.retirement.roth_earnings_follow_traditional",
                type: "boolean",
                description: "If true, Roth IRA earnings follow the same rules as Traditional/401k retirement. If false, earnings are always fully zakatable.",
                required: true,
                group: "Retirement",
                helpText: "rothEarnings",
            },
            {
                path: "assets.retirement.roth_earnings_rate",
                type: "number (0-1)",
                description: "Share of Roth earnings that counts when they do not follow the traditional rules (v1.3.0).",
                default: "1.0",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.roth_earnings_tax_free_age",
                type: "number",
                description: "Age from which no income tax is deducted from Roth earnings (v1.3.0). Omit it to use the law of the account's country (US: 59.5).",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.distributions_always_zakatable",
                type: "boolean",
                description: "Whether retirement distributions already taken (cash in hand) are always zakatable. Universally true.",
                default: "true",
                required: true,
                group: "Retirement",
            },
            {
                path: "assets.retirement.distributions_rate",
                type: "number (0-1)",
                description: "Share of withdrawn money that counts, when distributions are zakatable (v1.3.0).",
                default: "1.0",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.hsa_rate",
                type: "number (0-1)",
                description: "Share of a Health Savings Account that counts (v1.3.0). Omit to treat it like distributions.",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.unvested_match_rate",
                type: "number (0-1)",
                description: "Share of an unvested employer match that counts (v1.3.0).",
                default: "0.0",
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.retirement.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Retirement section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Retirement",
                category: "content",
            },
            {
                path: "assets.retirement.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },

            // ── Education Savings ──
            {
                path: "assets.education_savings.zakatability",
                type: "enum",
                description: "Rule for the balance of education savings such as a US 529 plan (v1.3.0, calculated since v1.4.0). Omit the section if the methodology has no published ruling. A balance is then left out, and the result is a subtotal.",
                options: [
                    { value: "full", label: "Full — Count the whole balance (v1.4.0)." },
                    { value: "net_accessible", label: "Net Accessible — Count what could be withdrawn today. Tax and the country's penalty come off the growth." },
                    { value: "deferred_upon_access", label: "Deferred — Nothing is due until money is withdrawn." },
                ],
                required: false,
                group: "Retirement",
            },
            {
                path: "assets.education_savings.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },

            // ── Real Estate ──
            {
                path: "assets.real_estate.primary_residence.zakatable",
                type: "boolean",
                description: "Whether the primary residence is zakatable. Always false — personal dwelling is universally exempt.",
                default: "false",
                required: true,
                group: "Real Estate",
                groupIcon: HouseLine,
            },
            {
                path: "assets.real_estate.rental_property.zakatable",
                type: "boolean",
                description: "Whether rental property market value itself is zakatable. Usually false (exploited asset — only income is zakatable).",
                required: true,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.rental_property.income_zakatable",
                type: "boolean",
                description: "Whether net rental income (in bank) is zakatable. Usually true.",
                required: true,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.rental_property.income_rate",
                type: "number (0-1)",
                description: "Override Zakat rate for rental income (v1.0.1). If set, rental income uses this rate instead of the global 2.5%. Al-Qaradawi uses 0.10 (10%) based on the agricultural analogy (ʿushr rate). Omit to use the standard global rate.",
                detail: "Al-Qaradawi argues that rental buildings are analogous to land watered by rain — the income produced requires minimal ongoing effort, justifying the higher ʿushr (10%) rate. This is implemented via the ZMCS v1.0.1 multi-rate calculation, which separates override pools from the standard pool.",
                required: false,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.rental_property.income_rate_after_debts",
                type: "boolean",
                description: "If true, debts larger than the person's other wealth also reduce the rent taxed at income_rate (v1.3.0).",
                default: "false",
                required: false,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.for_sale.zakatable",
                type: "boolean",
                description: "Whether property listed for sale is zakatable (trade goods).",
                required: true,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.for_sale.rate",
                type: "number (0-1)",
                description: "Zakat rate on property listed for sale. Typically 1.0 (full market value as trade goods).",
                default: "1.0",
                required: true,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.land_banking.zakatable",
                type: "boolean",
                description: "Whether undeveloped/inactive land held for long-term appreciation is zakatable annually. Bradford and Maliki set false: it counts once, when it is sold.",
                required: true,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.land_banking.rate",
                type: "number (0-1)",
                description: "Zakat rate on land held for appreciation. Typically 1.0 (full market value) when it counts every year; 0.0 in Bradford and Maliki.",
                default: "1.0",
                required: true,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.undecided",
                type: "object",
                description: "Whether property counts while the owner has not decided what to do with it, with the ruling it comes from. Omit it to leave the property out until there is a firm intention to sell.",
                required: false,
                group: "Real Estate",
            },
            {
                path: "assets.real_estate.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Real Estate section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Real Estate",
                category: "content",
            },
            {
                path: "assets.real_estate.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },

            // ── Business ──
            {
                path: "assets.business.cash_receivables_rate",
                type: "number (0-1)",
                description: "Zakat rate on business cash and accounts receivable. Usually 1.0 (fully zakatable as liquid assets).",
                default: "1.0",
                required: true,
                group: "Business",
                groupIcon: Briefcase,
            },
            {
                path: "assets.business.service_receivables_rate",
                type: "number (0-1)",
                description: "Optional Zakat rate on money owed to the business for services (v1.2.0). Omit to inherit cash_receivables_rate.",
                default: "cash_receivables_rate",
                required: false,
                group: "Business",
            },
            {
                path: "assets.business.inventory_rate",
                type: "number (0-1)",
                description: "Zakat rate on business inventory (raw materials, finished goods for sale).",
                default: "1.0",
                required: true,
                group: "Business",
            },
            {
                path: "assets.business.fixed_assets_rate",
                type: "number (0-1)",
                description: "Zakat rate on fixed business assets (equipment, machinery, vehicles). Usually 0.0 (not zakatable).",
                default: "0.0",
                required: true,
                group: "Business",
            },
            {
                path: "assets.business.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Business section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Business",
                category: "content",
            },
            {
                path: "assets.business.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },


            // ── Debts Owed ──
            {
                path: "assets.debts_owed_to_user.good_debt_rate",
                type: "number (0-1)",
                description: "Rate for debts owed to you where borrower is willing and able to repay.",
                default: "1.0",
                required: true,
                group: "Debts Owed",
                groupIcon: HandCoins,
            },
            {
                path: "assets.debts_owed_to_user.bad_debt_rate",
                type: "number (0-1)",
                description: "Zakat rate on doubtful/bad debts (borrower unable or unwilling to repay). Usually 0.0.",
                default: "0.0",
                required: true,
                group: "Debts Owed",
            },
            {
                path: "assets.debts_owed_to_user.bad_debt_on_recovery",
                type: "boolean",
                description: "If true, bad debts only become zakatable when actually recovered (pay Zakat on recovery year).",
                required: true,
                group: "Debts Owed",
            },
            {
                path: "assets.debts_owed_to_user.bad_debt_recovery_rate",
                type: "number (0-1)",
                description: "Share of a recovered bad debt that counts when bad_debt_on_recovery is true (v1.3.0).",
                default: "1.0",
                required: false,
                group: "Debts Owed",
            },
            {
                path: "assets.debts_owed_to_user.bad_debt_past_years",
                type: "boolean",
                description: "If true, a recovered bad debt is due for every year it was owed, not only the year of recovery. Each earlier year's Zakat reduces the amount the next year counts.",
                default: "false",
                required: false,
                group: "Debts Owed",
            },
            {
                path: "assets.debts_owed_to_user.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Debts Owed section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Debts Owed",
                category: "content",
            },
            {
                path: "assets.debts_owed_to_user.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },

            // ── Optional: Illiquid Assets ──
            {
                path: "assets.illiquid_assets.rate",
                type: "number (0-1)",
                description: "Zakat rate on illiquid assets (e.g., livestock, collectibles) not covered by other categories. Default 1.0.",
                default: "1.0",
                required: false,
                group: "Illiquid Assets",
            },


            // ── Optional: Trusts ──
            {
                path: "assets.trusts.revocable_rate",
                type: "number (0-1)",
                description: "Zakat rate on revocable trusts (grantor retains control and ownership).",
                default: "1.0",
                required: false,
                group: "Trusts",
                groupIcon: Buildings,
                helpText: "revocableTrust",
            },
            {
                path: "assets.trusts.irrevocable_rate",
                type: "number (0-1)",
                description: "Zakat rate on accessible irrevocable trusts.",
                default: "1.0",
                required: false,
                group: "Trusts",
                helpText: "irrevocableTrust",
            },
            {
                path: "assets.trusts.inaccessible_irrevocable_rate",
                type: "number (0-1)",
                description: "Rate on irrevocable trusts the person can't take money from (v1.3.0).",
                default: "0.0",
                required: false,
                group: "Trusts",
            },
            {
                path: "assets.trusts.clat_rate",
                type: "number (0-1)",
                description: "Rate on a charitable lead annuity trust (CLAT) while the charity is paid (v1.3.0).",
                default: "0.0",
                required: false,
                group: "Trusts",
            },
            {
                path: "assets.trusts.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Trusts section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Trusts",
                category: "content",
            },
            {
                path: "assets.trusts.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },
        ],
    },

    // ─────────────────────────────────────────────────────────────────────
    // 4. LIABILITIES
    // ─────────────────────────────────────────────────────────────────────
    {
        id: "liabilities",
        title: "Liabilities",
        icon: UserMinus,
        description: "Rules for deducting debts from zakatable wealth. The second most divergent area across methodologies.",
        fields: [
            {
                path: "liabilities.method",
                type: "enum",
                description: "Global philosophy on how debts reduce zakatable wealth.",
                detail: "Ranges from debts that lower the wealth (Hanafi, Hanbali) to debts that have no effect (Shafi'i). How much of a long loan is deducted is set in personal_debt.types.",
                options: [
                    { value: "full_deduction", label: "Full Deduction — Debts lower the wealth that counts (Hanafi, Hanbali, Imam Tahir Anwar)." },
                    { value: "no_deduction", label: "No Deduction — Debts do NOT reduce Zakat liability (Shafi'i)." },
                    { value: "12_month_rule", label: "12-Month Rule — Debts due within the coming year (Maliki, Al-Qaradawi, NZF)." },
                    { value: "current_due_only", label: "Current Due Only — Only currently due payments are deductible (Bradford/AMJA)." },
                ],
                required: true,
                group: "Deduction Method",
                groupIcon: Gavel,
                helpText: "deductibleDebts",
            },
            {
                path: "liabilities.commercial_debt",
                type: "enum",
                description: "How business debts are handled.",
                options: [
                    { value: "fully_deductible", label: "Deductible against all wealth (Hanafi/Hanbali/Bradford)." },
                    { value: "deductible_from_business_assets", label: "Ring-fenced — Only deductible against business assets (Maliki)." },
                    { value: "none", label: "Not deductible (Shafi'i)." },
                ],
                required: true,
                group: "Commercial Debt",
                groupIcon: Briefcase,
            },
            {
                path: "liabilities.personal_debt.deductible",
                type: "boolean",
                description: "Master switch: whether personal debts can be deducted at all.",
                required: true,
                group: "Personal Debt",
                groupIcon: Bank,
            },
            {
                path: "liabilities.personal_debt.surplus_assets_first",
                type: "boolean",
                description: "If true, debts are first set against belongings beyond the owner's needs, such as a second home, and only the rest is deducted.",
                default: "false",
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.loans_only_in_hardship",
                type: "boolean",
                description: "If true, loan payments are deducted only if paying Zakat would make them hard to afford. Results that deduct them say so.",
                default: "false",
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.exclude_loan_interest",
                type: "boolean",
                description: "If true, the interest in a loan payment can't be deducted, and the calculator asks for the payment without it.",
                default: "false",
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.cap",
                type: "enum",
                description: "Maximum cap on total personal debt deduction.",
                options: [
                    { value: "none", label: "No cap — deduct full qualifying debt amount." },
                    { value: "total_assets", label: "Capped at total assets — debt deduction cannot exceed total asset value." },
                    { value: "total_cash", label: "Capped at total cash — debt deduction cannot exceed liquid cash holdings." },
                ],
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.types.housing",
                type: "enum",
                description: "How mortgage/housing payments are deducted.",
                options: [
                    { value: "full", label: "Annual approximation (12 months of payments)." },
                    { value: "12_months", label: "12 months of mortgage payments." },
                    { value: "current_due", label: "Only this month's mortgage payment." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
                helpText: "mortgageDeduction",
            },
            {
                path: "liabilities.personal_debt.types.student_loans",
                type: "enum",
                description: "How student loan debt is deducted.",
                options: [
                    { value: "full", label: "Total amount due." },
                    { value: "12_months", label: "12 months of student loan payments." },
                    { value: "current_due", label: "Only current payment due." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
                helpText: "studentLoans",
            },
            {
                path: "liabilities.personal_debt.types.credit_cards",
                type: "enum",
                description: "How credit card balance is deducted. Credit cards are due immediately by nature.",
                options: [
                    { value: "full", label: "Full outstanding balance (due immediately)." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.types.living_expenses",
                type: "enum",
                description: "How recurring living expenses (rent, utilities, food) are deducted.",
                options: [
                    { value: "full", label: "Annualized (12 months of monthly expenses)." },
                    { value: "12_months", label: "12 months of expenses." },
                    { value: "current_due", label: "Only this month's expenses." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
                helpText: "monthlyLiving",
            },
            {
                path: "liabilities.personal_debt.types.insurance",
                type: "enum",
                description: "How insurance premiums are deducted.",
                options: [
                    { value: "full", label: "Annual premium." },
                    { value: "current_due", label: "Only current payment due." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.types.unpaid_bills",
                type: "enum",
                description: "How unpaid utility/service bills are deducted.",
                options: [
                    { value: "full", label: "All outstanding bills." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.personal_debt.types.taxes",
                type: "enum",
                description: "How tax obligations (property tax, late taxes) are deducted.",
                options: [
                    { value: "full", label: "All due taxes." },
                    { value: "current_due", label: "Only taxes currently payable." },
                    { value: "none", label: "Not deductible." },
                ],
                required: false,
                group: "Personal Debt",
            },
            {
                path: "liabilities.tooltip",
                type: "string",
                description: "User-facing guidance text displayed in the calculator UI for the Liabilities section. Config authors should write clear, concise summaries that help end-users understand the ruling.",
                required: false,
                group: "Liabilities",
                category: "content",
            },
            {
                path: "liabilities.guidance",
                type: "object",
                description: GUIDANCE_DESCRIPTION,
                required: false,
                category: "content",
            },
        ],
    },
];
