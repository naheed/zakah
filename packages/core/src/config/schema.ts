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

import { z } from 'zod';

// =============================================================================
// ZMCS: Zakat Methodology Configuration Standard — Schema Definition v1.3.0
// =============================================================================
//
// PURPOSE:
//   This file defines the canonical Zod schema for ZMCS, the JSON-based
//   standard that encapsulates diverse juristic opinions (Madhahib) and
//   modern scholarly methodologies for Zakat calculation. Any institution,
//   scholar, or community can author a ZMCS configuration to fully describe
//   their approach to Zakat — from asset zakatability to debt deduction
//   philosophy — and the ZakatFlow engine will faithfully execute it.
//
// DESIGN PRINCIPLES:
//   1. Immutability — A configuration defines a fixed, versioned set of rules.
//   2. Portability  — Serializable to JSON for sharing, versioning, and storage.
//   3. Completeness — Every calculation decision point has a corresponding field.
//   4. Documentation — Every section and many fields carry human-readable
//      `description` and `scholarly_basis` strings for UI rendering and transparency.
//
// VERSIONING:
//   Schema changes follow semver. Configs declare their schema version via
//   `meta.zmcs_version` so loaders can detect incompatible changes.
//   v1.1.0 adds optional fields (`assets.retirement.first_access_method`,
//   `assets.crypto.liquidity_pool_rate`) and is 100% backward-compatible with
//   v1.0.0 and v1.0.1 configs.
//   v1.2.0 adds the 'underlying_assets' retirement method and optional fields
//   (`assets.retirement.fund_rates`, `assets.retirement.unspecified_fund_rate`,
//   `assets.investments.fund_rates`, `assets.business.service_receivables_rate`).
//   v1.3.0 adds optional fields for rules that the calculators used to hold themselves
//   (ages, flat tax rate, and rates for withdrawals, HSAs, dividends, recovered debts,
//   unvested matches and trusts), and `guidance` with the reason for a rule.
//   v1.4.0 adds the 'upon_sale' passive investment treatment, the 'full' rule for education
//   savings (whose balance is now calculated), optional `guidance.our_reading` for the part of a rule no source settles, and
//   optional `thresholds.nisab.gold_only_standard`.
//   Every v1.x config stays valid and calculates the same amounts. What a field means
//   when it is left out is in RULE_DEFAULTS (config/defaults.ts).
//
// =============================================================================

// ---------------------------------------------------------------------------
// 1. META — Identity, attribution, and certification
// ---------------------------------------------------------------------------
export const MetaSchema = z.object({
    /** Unique slug identifier for this configuration (e.g., 'hanafi-standard'). Must be URL-safe. */
    id: z.string()
        .describe("Unique slug identifier for this configuration (e.g., 'hanafi-standard'). Must be URL-safe."),

    /** Human-readable name of the methodology (e.g., 'Hanafi Standard'). */
    name: z.string()
        .describe("Human-readable display name for the methodology."),

    /** Semantic version of this config file (e.g., '2.0.0'). */
    version: z.string()
        .describe("Semantic version of this specific config file."),

    /** ZMCS schema version this config targets. Enables forward-compatibility checking. */
    zmcs_version: z.string().default('1.0.0')
        .describe("ZMCS schema version this configuration targets (e.g., '1.3.0'; earlier v1.x configs remain fully compatible)."),

    /** Author or organization responsible for this configuration. */
    author: z.string()
        .describe("Author, scholar, or organization responsible for this configuration."),

    /** Brief description of the methodology's key characteristics and approach. */
    description: z.string()
        .describe("Brief summary of the methodology's approach, key rulings, and distinguishing features."),

    /** Whose rulings the method follows, so that people can tell a scholar's method from a school's general position. */
    follows: z.enum(['scholar', 'organization', 'school']).optional()
        .describe("Whose rulings this methodology follows (v1.4.0): 'scholar' = one named scholar. 'organization' = a council or charity that publishes rulings or guidance. 'school' = the general position of a classical school (madhhab). Products group the methodologies by it. It changes no amount."),

    /** Short one-liner for UI dropdowns / methodology selectors. */
    ui_label: z.string().optional()
        .describe("Short display label for methodology selector dropdowns (e.g., 'AMJA Compliant')."),

    /** What sets this methodology apart, in one line, for the list where people choose one. */
    ui_summary: z.string().optional()
        .describe("One line for the list of methodologies: what sets this one apart. Falls back to `description`."),

    /** URL to the scholar's or institution's official website or fatwa page. */
    scholar_url: z.string().url().optional()
        .describe("URL to the scholar's website or institution's official page."),

    /** Optional reference information linking to authoritative sources. */
    reference: z.object({
        /** Name of the scholar, body, or text being referenced. */
        authority: z.string().optional()
            .describe("Name of the scholar, body, or text being referenced."),
        /** Date of the ruling or publication. */
        date: z.string().optional()
            .describe("Date of the ruling or publication (ISO 8601)."),
        /** URL to the fatwa, paper, or official source document. */
        url: z.string().url().optional()
            .describe("URL to the fatwa, paper, or official source document."),
    }).optional()
        .describe("Optional reference information linking to authoritative sources."),

    /** Trust tier for the methodology. */
    tier: z.enum(['official', 'community']).default('community')
        .describe("Trust tier: 'official' = built-in ZakatFlow preset. 'community' = user/community contributed."),

    /** For the people who maintain this config. No product shows them. */
    notes: z.array(z.string()).optional()
        .describe("Notes for the people who maintain this config (v1.3.0): further sources, limits and open questions. Start a note about one field with its path. No product shows them."),

    /** Tooltip for the methodology metadata section. */
    tooltip: z.string().optional()
        .describe("User-facing tooltip explaining this section."),
});


/**
 * Why a rule is what it is, in plain words, for the person who follows it (v1.3.0).
 * It gives the reason only. What the rule does, with its rates and ages, is worded from the rule itself.
 */
const GuidanceSchema = z.object({
    why: z.string().trim().min(1)
        .describe("The reason for the rule, in plain words for the person who follows it. Plain text: no page names, layout or HTML. Leave out rates and ages that the rule already states."),
    sources: z.array(z.object({
        title: z.string().trim().min(1).describe("Name of the ruling, book or article."),
        url: z.string().url().regex(/^https?:/i).optional().describe("URL of the ruling, if it is online."),
    })).optional()
        .describe("Where the reason is published."),
    basis: z.enum(['published', 'our_reading'])
        .describe("'published' = the sources give this reason, so at least one is needed. 'our_reading' = the config's author explains the rule, and readers are told so."),
    our_reading: z.string().trim().min(1).optional()
        .describe("With the basis 'published': the part of the rule that the sources do not settle and the config's author decided (v1.4.0). Readers are told so."),
}).refine(({ basis, sources }) => basis !== 'published' || !!sources?.length, {
    path: ['sources'],
    message: "Guidance with the basis 'published' needs at least one source",
}).optional()
    .describe("Optional reason for the rule, with its sources (v1.3.0).");

// ---------------------------------------------------------------------------
// 2. THRESHOLDS — Nisab and Zakat rates
// ---------------------------------------------------------------------------
export const ThresholdsSchema = z.object({
    /** Nisab (minimum wealth threshold) configuration. */
    nisab: z.object({
        /** Which metal standard to use by default for calculating the poverty threshold. */
        default_standard: z.enum(['gold', 'silver'])
            .describe("Default metal standard for Nisab. Silver (~$400) is safer for the poor; Gold (~$6,000) exempts more people."),

        /**
         * The standard for someone whose only counted wealth is gold (v1.4.0). Any other counted wealth,
         * even a little cash, brings back `default_standard`. It has no effect on someone who chose the other standard.
         */
        gold_only_standard: z.enum(['gold', 'silver']).optional()
            .describe("Metal standard for someone whose only counted wealth is gold (v1.4.0). Any other counted wealth, even a little cash, brings back default_standard. Omit it to use default_standard for everyone."),

        /** Nisab threshold in grams of gold. Classical: 85g (20 dinars). Some use 87.48g. */
        gold_grams: z.number().min(0)
            .describe("Nisab threshold in grams of gold. Classical consensus: 85g (20 Mithqal/Dinars). Some scholars use 87.48g."),

        /** Nisab threshold in grams of silver. Classical: 595g (200 dirhams). Some use 612.36g. */
        silver_grams: z.number().min(0)
            .describe("Nisab threshold in grams of silver. Classical consensus: 595g (200 Dirhams). Some scholars use 612.36g."),

        /**
         * What happens when wealth drops below the Nisab during the year. The calculator can't see earlier balances, so it explains this rule.
         * - 'start_and_end': Only the start and the end of the year matter.
         * - 'continuous': The year ends, and a new one starts at the next time the Nisab is reached.
         */
        year_rule: z.enum(['start_and_end', 'continuous']).optional()
            .describe("What a drop below the Nisab during the year does. 'start_and_end' = nothing, only the start and end of the year matter. 'continuous' = the year ends. Omit if the methodology has no published position."),

        /** Methodology-specific notes on Nisab determination. */
        description: z.string().optional()
            .describe("Methodology-specific notes on Nisab standard choice and reasoning."),
        /** Tooltip for the Nisab section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    /** Zakat percentage rates for lunar and solar calendar years. */
    zakat_rate: z.object({
        /** Standard 2.5% for lunar (Hijri) year of ~354 days. */
        lunar: z.number().min(0).max(1)
            .describe("Zakat rate for Hijri (Lunar) calendar year. Standard: 0.025 (2.5%)."),

        /** Adjusted rate for Gregorian (Solar) year of ~365 days. Standard: ~2.577%. */
        solar: z.number().min(0).max(1)
            .describe("Adjusted Zakat rate for Gregorian (Solar) year. Standard: 0.02577 (2.577%). Accounts for the 11-day difference."),

        /** Methodology notes on rate calculation. */
        description: z.string().optional()
            .describe("Notes on rate calculation methodology."),
        /** Tooltip for the Zakat rate section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
    }),
});


/** What a pension or investment fund mainly holds (v1.2.0). */
export const FUND_TYPES = ['equity', 'shariah', 'property', 'mixed', 'fixed_income', 'gold'] as const;

/** Zakatable share of a fund's value, by what it mainly holds. Leave out a type the methodology does not address. */
const FundRatesSchema = z.object({
    equity: z.number().min(0).max(1).optional().describe("Zakatable share of an equity fund."),
    shariah: z.number().min(0).max(1).optional().describe("Zakatable share of a Shariah-compliant fund."),
    property: z.number().min(0).max(1).optional().describe("Zakatable share of a fund that owns property directly."),
    mixed: z.number().min(0).max(1).optional().describe("Zakatable share of a mixed-asset fund."),
    fixed_income: z.number().min(0).max(1).optional().describe("Zakatable share of a bond, gilt or fixed-interest fund."),
    gold: z.number().min(0).max(1).optional().describe("Zakatable share of a fund that holds physical gold."),
});

// ---------------------------------------------------------------------------
// 3. ASSETS — Zakatability rules for each asset class
// ---------------------------------------------------------------------------
export const AssetsSchema = z.object({

    // ── Cash & Liquid Assets ──────────────────────────────────────────────
    cash: z.object({
        /** Whether cash holdings are zakatable. Universally true across all schools. */
        zakatable: z.boolean()
            .describe("Whether cash on hand, checking, savings, and digital wallets are zakatable."),
        /** Rate at which cash is zakatable. Always 1.0 (100%). */
        rate: z.number().min(0).max(1)
            .describe("Rate at which cash holdings are zakatable. Universally 1.0 (100%)."),
        /** Description of cash treatment in this methodology. */
        description: z.string().optional()
            .describe("Methodology notes on treatment of liquid cash assets."),
        /** Scholarly basis for the ruling. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for cash zakatability ruling."),
        /** Tooltip for the cash section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Precious Metals (Gold & Silver) ───────────────────────────────────
    precious_metals: z.object({
        /** Rate for investment gold (coins, bars, bullion). Always 1.0 across all schools. */
        investment_gold_rate: z.number().min(0).max(1)
            .describe("Zakat rate on investment gold (coins, bars, bullion). Universally 1.0 (100%)."),
        /** Rate for investment silver (coins, bars, bullion). Always 1.0 across all schools. */
        investment_silver_rate: z.number().min(0).max(1)
            .describe("Zakat rate on investment silver (coins, bars, bullion). Universally 1.0 (100%)."),
        /** Jewelry (personal adornment) rules — the primary point of scholarly divergence. */
        jewelry: z.object({
            /** Whether personal-use jewelry is subject to Zakat. Major area of scholarly disagreement. */
            zakatable: z.boolean()
                .describe("Whether personal-use gold/silver jewelry is subject to Zakat. Hanafi: Yes. Majority (Shafi'i/Maliki/Hanbali): No."),
            /** Rate if zakatable. */
            rate: z.number().min(0).max(1)
                .describe("Rate applied to jewelry value if zakatable. Typically 1.0 (100%)."),
            /** Conditions under which jewelry might be exempt or zakatable. */
            conditions: z.array(z.string()).optional()
                .describe("Conditions affecting zakatability (e.g., 'personal_use', 'excessive_amount', 'hoarding')."),
            /** Description of the jewelry ruling. */
            description: z.string().optional()
                .describe("Detailed explanation of the jewelry zakatability ruling in this methodology."),
            /** Scholarly evidence (hadith, fiqh references). */
            scholarly_basis: z.string().optional()
                .describe("Scholarly evidence and references for the jewelry ruling."),
        }),
        /** Section-level description. */
        description: z.string().optional()
            .describe("General notes on precious metals treatment in this methodology."),
        /** Tooltip for the jewelry zakatability field. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Cryptocurrency & Digital Assets ────────────────────────────────────
    crypto: z.object({
        /** Rate for cryptocurrency held as currency/store of value (BTC, ETH). */
        currency_rate: z.number().min(0).max(1)
            .describe("Zakat rate on cryptocurrency held as currency/store of value (BTC, ETH, stablecoins). Typically 1.0 (100%)."),
        /** Rate for crypto actively traded or held as trade goods (altcoins, NFTs). */
        trading_rate: z.number().min(0).max(1)
            .describe("Zakat rate on actively traded crypto, altcoins, and NFTs. Typically 1.0 (100%)."),
        /** Optional rate on DeFi liquidity pool (LP) token principal. Defaults to trading_rate if omitted. */
        liquidity_pool_rate: z.number().min(0).max(1).optional()
            .describe("Optional Zakat rate on DeFi liquidity pool (LP) token principal. Omit to inherit trading_rate (1.0). Bradford: 0.0 (only yield/dividends received or gross proceeds upon sale are zakatable)."),
        /** Staking rules for DeFi / proof-of-stake rewards. */
        staking: z.object({
            /** Rate on staked principal. */
            principal_rate: z.number().min(0).max(1)
                .describe("Zakat rate on principal amount locked in staking."),
            /** Rate on staking rewards earned. */
            rewards_rate: z.number().min(0).max(1)
                .describe("Zakat rate on staking/yield rewards earned."),
            /** Whether only vested (claimable) rewards count. */
            vested_only: z.boolean()
                .describe("If true, only vested (claimable) staking rewards are counted. Unvested/locked rewards excluded."),
        }),
        /** Description of crypto treatment. */
        description: z.string().optional()
            .describe("Methodology notes on cryptocurrency and digital asset treatment."),
        /** Scholarly basis for crypto rulings. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for crypto zakatability (e.g., analogy to gold, currency, or trade goods)."),
        /** Tooltip for the crypto section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Investments (Stocks, ETFs, Mutual Funds, REITs) ────────────────────
    investments: z.object({
        /** Rate for actively traded investments (day trading, swing trading). */
        active_trading_rate: z.number().min(0).max(1)
            .describe("Zakat rate on actively traded investments (day/swing trading). Treated as trade goods: 1.0 (100%)."),
        /** Passive / long-term investment rules — major area of methodological divergence. */
        passive_investments: z.object({
            /** Zakatable portion of market value. 1.0 = full market value, 0.30 = 30% proxy, 0.0 = income only. */
            rate: z.number().min(0).max(1)
                .describe("Zakatable portion of passive investment market value. 1.0 = full market value (classical). 0.30 = 30% proxy for underlying assets (Bradford). 0.0 = income/dividends only (exploited asset view)."),
            /**
             * Treatment philosophy for passive investments.
             * - 'market_value': Rate applies to full market value (classical madhabs).
             * - 'underlying_assets': Rate is a proxy for underlying zakatable company assets (for example, Sheikh Joe Bradford's 30%).
             * - 'income_only': Only dividends/distributions are zakatable; principal market value exempt (AMJA exploited-asset view).
             * - 'upon_sale': Nothing is due while the holding is kept. The proceeds count as cash once it is sold (v1.4.0).
             */
            treatment: z.enum(['market_value', 'underlying_assets', 'income_only', 'upon_sale'])
                .describe("Treatment philosophy: 'market_value' = rate on full value. 'underlying_assets' = proxy for zakatable company assets. 'income_only' = only dividends/income zakatable. 'upon_sale' = nothing while held, and once on the proceeds when sold (v1.4.0)."),
            /** Description of passive investment treatment. */
            description: z.string().optional()
                .describe("Detailed explanation of how passive investments are valued for Zakat."),
            /** Scholarly basis for the treatment. */
            scholarly_basis: z.string().optional()
                .describe("Scholarly evidence for the passive investment treatment (e.g., AAOIFI Standard 35, exploited asset analogy)."),
        }),
        /** Rates for long-term holdings when the user knows the fund type. A missing type uses the passive_investments rule. */
        fund_rates: FundRatesSchema.optional()
            .describe("Optional zakatable share of long-term holdings by fund type (v1.2.0). A type left out follows passive_investments."),
        /** Rate for REITs (Equity Real Estate Investment Trusts). */
        reits_rate: z.number().min(0).max(1)
            .describe("Zakat rate on Equity REITs. Usually follows passive investment rate. Avoid Mortgage REITs (Shariah compliance concern)."),
        /** Dividend treatment rules. */
        dividends: z.object({
            /** Whether dividend income is zakatable. */
            zakatable: z.boolean()
                .describe("Whether dividend income received is zakatable."),
            /** Share of dividend income that counts. Defaults to 1.0. */
            rate: z.number().min(0).max(1).optional()
                .describe("Optional share of dividend income that counts, after any purification (v1.3.0). Defaults to 1.0."),
            /** Whether to deduct haram purification percentage before Zakat. */
            deduct_purification: z.boolean()
                .describe("If true, the haram purification percentage is deducted from dividends before Zakat calculation."),
            /** Description of dividend treatment. */
            description: z.string().optional()
                .describe("Notes on dividend treatment in this methodology."),
            /** Tooltip for the dividends section. */
            tooltip: z.string().optional()
                .describe("User-facing tooltip explaining this section."),
        }),
        /** Section-level description. */
        description: z.string().optional()
            .describe("General notes on investment treatment in this methodology."),
        /** Scholarly basis for investment rulings. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for investment classification and treatment."),
        /** Tooltip for the investments section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Retirement Accounts (401k, IRA, Roth, Pension) ─────────────────────
    retirement: z.object({
        /**
         * Primary zakatability method for tax-deferred retirement accounts (401k, Traditional IRA).
         * - 'full': 100% of vested balance (Imam Tahir Anwar, Hanafi, Shafi'i).
         * - 'net_accessible': Balance minus taxes and penalties (AMJA/Fiqh Council standard).
         * - 'conditional_age': Exempt below a threshold age, then apply post_threshold_method (Bradford).
         * - 'deferred_upon_access': Zakat due only when funds are withdrawn (Māl ḍimār view).
         * - 'underlying_assets': The zakatable share of what the fund holds, at any age, with no tax or penalty deducted (v1.2.0).
         * - 'exempt': Fully exempt from Zakat.
         */
        zakatability: z.enum(['full', 'net_accessible', 'deferred_upon_access', 'conditional_age', 'underlying_assets', 'exempt'])
            .describe("Primary method for calculating zakatable amount of tax-deferred retirement accounts (401k, Traditional IRA)."),

        /** Zakatable share of a pension by fund type (for 'underlying_assets' method). */
        fund_rates: FundRatesSchema.optional()
            .describe("Zakatable share of a pension by fund type, for the 'underlying_assets' method (v1.2.0). A type left out uses unspecified_fund_rate."),

        /** Zakatable share when the fund type is unknown (for 'underlying_assets' method, which requires it). */
        unspecified_fund_rate: z.number().min(0).max(1).optional()
            .describe("Zakatable share of a retirement balance whose fund type is unknown. Required by the 'underlying_assets' method (v1.2.0)."),

        /**
         * Age threshold below which funds are exempt (for 'conditional_age' method).
         * This and the other legal ages and rates below come from the country file. Set one here only for a
         * scholar who rules on a fixed number, whatever the law says. It then applies in every country.
         */
        exemption_age: z.number().optional()
            .describe("Age threshold for 'conditional_age' method. Below this age, retirement funds are exempt. Leave it out to use the age from which the account's country allows access without a penalty."),

        /**
         * What happens once the age threshold is reached (for 'conditional_age' method).
         * - 'net_accessible': Apply taxes & penalties deduction (standard).
         * - 'proxy_rate': Apply a flat proxy rate on market value (Bradford: 30%).
         * - 'full': Full balance becomes zakatable.
         */
        post_threshold_method: z.enum(['net_accessible', 'proxy_rate', 'full']).optional()
            .describe("Method for 'conditional_age' once age threshold is reached. 'net_accessible' = deduct taxes/penalties. 'proxy_rate' = flat % of market value. 'full' = 100%."),

        /** Proxy rate to apply when post_threshold_method is 'proxy_rate'. E.g., 0.30 for Bradford's 30%. */
        post_threshold_rate: z.number().min(0).max(1).optional()
            .describe("Proxy rate for 'proxy_rate' post-threshold method (e.g., 0.30 for Bradford's 30% rule)."),

        /**
         * One-time assessment for the year the funds first become accessible (for 'conditional_age' method).
         * - 'net_of_tax': the full balance minus income tax, instead of post_threshold_method for that year.
         * Omit it to use post_threshold_method from the first year.
         */
        first_access_method: z.enum(['net_of_tax']).optional()
            .describe("One-time method for the year 'conditional_age' funds first become accessible. 'net_of_tax' = full balance minus income tax, replacing post_threshold_method for that year only. Omit for no one-time assessment."),

        /** Rate applied to vested pension/401k balance. */
        pension_vested_rate: z.number().min(0).max(1).optional()
            .describe("Rate applied to vested pension/401k balance when accessible. Usually 1.0."),

        /** Early withdrawal penalty rate. Left out: the law of the account's country. */
        penalty_rate: z.number().min(0).max(1).optional()
            .describe("Early withdrawal penalty rate for retirement accounts. Leave it out to use the law of the account's country (US: 0.10)."),

        /** Age from which the early withdrawal penalty no longer applies. Left out: the law of the account's country. */
        penalty_free_age: z.number().min(0).optional()
            .describe("Age from which penalty_rate no longer applies (v1.3.0). Leave it out to use the law of the account's country (US: 59.5)."),

        /**
         * An employer plan is penalty-free at any age for someone who left that employer at this age or later.
         * It then counts as past penalty_free_age and exemption_age. It does not apply to IRAs. Left out: the law of the account's country.
         */
        separation_age: z.number().min(0).optional()
            .describe("Age from which leaving the employer makes that employer's plan (401(k), 403(b)) penalty-free, so it counts as past penalty_free_age and exemption_age (v1.3.0). IRAs are not affected. Leave it out to use the law of the account's country (US: 55)."),

        /** How to determine the tax deduction for net-accessible calculations. */
        tax_rate_source: z.enum(['user_input', 'flat_rate']).optional()
            .describe("Source for tax rate in net-accessible calculations. 'user_input' = user provides their rate. 'flat_rate' = use flat_tax_rate."),

        /** Tax rate for tax_rate_source 'flat_rate'. */
        flat_tax_rate: z.number().min(0).max(1).optional()
            .describe("Tax rate used when tax_rate_source is 'flat_rate' (v1.3.0). Defaults to 0.30."),

        /**
         * Rate applied to Roth IRA contributions (principal).
         * Contributions are always accessible tax-free, but methodologies differ on zakatability.
         * - Bradford: 0.30 (30% proxy on contributions)
         * - Most others: 1.0 (fully zakatable since accessible)
         */
        roth_contributions_rate: z.number().min(0).max(1)
            .describe("Zakat rate on Roth IRA contributions (principal). Always accessible tax-free. Bradford: 0.30 (proxy). Most: 1.0 (fully zakatable)."),

        /**
         * Whether Roth IRA earnings follow the same rules as Traditional/401k retirement.
         * - true: Roth earnings use the same zakatability method (subject to age, penalties, etc.)
         * - false: Roth earnings count at roth_earnings_rate (treated as accessible wealth)
         */
        roth_earnings_follow_traditional: z.boolean()
            .describe("If true, Roth earnings follow the same rules as Traditional retirement. If false, they count at roth_earnings_rate."),

        /** Share of Roth earnings that counts when they do not follow the traditional rules. */
        roth_earnings_rate: z.number().min(0).max(1).optional()
            .describe("Share of Roth earnings that counts when roth_earnings_follow_traditional is false (v1.3.0). Defaults to 1.0."),

        /** Age from which no income tax is deducted from Roth earnings. Left out: the law of the account's country. */
        roth_earnings_tax_free_age: z.number().min(0).optional()
            .describe("Age from which no income tax is deducted from Roth earnings (v1.3.0). Leave it out to use the law of the account's country (US: 59.5, for a Roth IRA that is at least 5 years old)."),

        /**
         * Whether already-withdrawn distributions are always zakatable regardless of retirement method.
         * Distributions in hand are liquid cash — universally zakatable.
         */
        distributions_always_zakatable: z.boolean()
            .describe("Whether retirement distributions already taken are always zakatable (universally true: cash in hand is zakatable)."),

        /** Share of withdrawals that counts, when they are zakatable. */
        distributions_rate: z.number().min(0).max(1).optional()
            .describe("Share of money already withdrawn from retirement and education accounts that counts, when distributions_always_zakatable is true (v1.3.0). Defaults to 1.0."),

        /** Share of a Health Savings Account balance that counts. Defaults to the rule for distributions. */
        hsa_rate: z.number().min(0).max(1).optional()
            .describe("Share of a Health Savings Account balance that counts (v1.3.0). Omit to treat it like distributions."),

        /** Share of an employer match that has not vested yet. */
        unvested_match_rate: z.number().min(0).max(1).optional()
            .describe("Share of an unvested employer match that counts (v1.3.0). Defaults to 0.0, because it is not owned yet."),

        /** Description of retirement treatment. */
        description: z.string().optional()
            .describe("Detailed explanation of retirement account Zakat treatment in this methodology."),
        /** Scholarly basis for retirement ruling. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for the retirement zakatability position (e.g., Māl ḍimār, strong ownership, AMJA fatwas)."),
        /** Tooltip for the retirement section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }).refine((rules) => rules.zakatability !== 'underlying_assets' || rules.unspecified_fund_rate !== undefined, {
        path: ['unspecified_fund_rate'],
        message: "The 'underlying_assets' method needs a rate for balances whose fund type is unknown",
    }),

    // ── Education Savings (529 plans, Coverdell ESAs) ─────────────────────
    /** Left out: the methodology has no rule, so a balance is left out of the total and returned in `unassessedAssets`. Withdrawals follow retirement.distributions_rate. */
    education_savings: z.object({
        /**
         * - 'full': Count the whole balance (v1.4.0).
         * - 'net_accessible': Count what could be withdrawn today. Income tax (retirement.tax_rate_source) and the
         *   penalty in the country file come off the growth only. With no growth given, the whole balance counts.
         * - 'deferred_upon_access': Nothing is due until money is withdrawn.
         */
        zakatability: z.enum(['full', 'net_accessible', 'deferred_upon_access'])
            .describe("'full' = count the whole balance (v1.4.0). 'net_accessible' = count what could be withdrawn today: tax and the country's penalty come off the growth, and the whole balance counts if the growth isn't given. 'deferred_upon_access' = nothing is due until money is withdrawn."),
        description: z.string().optional().describe("Notes on education savings, with any published view that differs."),
        scholarly_basis: z.string().optional().describe("Scholarly evidence for the rule."),
        reference: z.object({
            authority: z.string().describe("Name of the ruling."),
            url: z.string().url().describe("URL of the ruling."),
        }).describe("Source of the ruling."),
        guidance: GuidanceSchema,
    }).optional()
        .describe("Optional rule for the balance of education savings plans, such as a US 529 plan (v1.3.0, calculated since v1.4.0). Omit if the methodology has no published ruling. A balance is then left out, and the result is a subtotal."),

    // ── Real Estate ────────────────────────────────────────────────────────
    real_estate: z.object({
        /** Primary residence (personal home). */
        primary_residence: z.object({
            zakatable: z.boolean().describe("Whether primary residence value is zakatable. Universally: false."),
            description: z.string().optional().describe("Notes on primary residence exemption."),
        }),
        /** Rental/income-producing property. */
        rental_property: z.object({
            /** Whether the property value itself is zakatable. Usually false (exploited asset). */
            zakatable: z.boolean().describe("Whether rental property market value is zakatable. Usually false (exploited asset)."),
            /** Whether rental income received is zakatable. Usually true. */
            income_zakatable: z.boolean().describe("Whether net rental income (in bank) is zakatable. Usually true."),
            /**
             * Optional override Zakat rate for rental income.
             * If set, rental income is taxed at this rate instead of the global Zakat rate (2.5%).
             * This supports Al-Qaradawi's agricultural analogy: 5-10% on net rent.
             * If omitted or undefined, the global Zakat rate is used (standard behavior).
             */
            income_rate: z.number().min(0).max(1).optional()
                .describe("Override Zakat rate for rental income. If set, rental income is taxed at this rate instead of the global 2.5%. Al-Qaradawi: 0.10 (10% agricultural analogy). Omit for standard 2.5%."),
            /** Whether debts larger than the person's other wealth also reduce the rent taxed at income_rate. */
            income_rate_after_debts: z.boolean().optional()
                .describe("If true, debts larger than the person's other wealth also reduce the rental income taxed at income_rate (v1.3.0). Defaults to false: income_rate applies to all of the net rent."),
            description: z.string().optional().describe("Notes on rental property treatment."),
        }),
        /** Property held for sale / flipping. */
        for_sale: z.object({
            zakatable: z.boolean().describe("Whether property listed for sale is zakatable. True = trade goods."),
            rate: z.number().min(0).max(1).describe("Rate on property for sale value."),
            description: z.string().optional().describe("Notes on property-for-sale treatment."),
        }),
        /** Land held for long-term appreciation (land banking). */
        land_banking: z.object({
            zakatable: z.boolean().describe("Whether undeveloped land held for appreciation is zakatable."),
            rate: z.number().min(0).max(1).describe("Rate on land banking value."),
            description: z.string().optional().describe("Notes on land banking treatment."),
        }),
        /** Property the owner has not decided about. The calculator has no box for it, so it explains this rule. */
        undecided: z.object({
            zakatable: z.boolean().describe("Whether property counts while the owner has not decided what to do with it."),
            reference: z.object({
                authority: z.string().describe("Name of the ruling."),
                url: z.string().url().describe("URL of the ruling."),
            }).describe("Source of the ruling."),
        }).optional()
            .describe("Optional rule for property the owner has not decided about. Omit to leave it out until there is a firm intention to sell."),
        /** Section-level description. */
        description: z.string().optional()
            .describe("General notes on real estate Zakat treatment."),
        /** Tooltip for the real estate section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Business Assets ────────────────────────────────────────────────────
    business: z.object({
        /** Rate on business cash and accounts receivable. Usually 1.0. */
        cash_receivables_rate: z.number().min(0).max(1)
            .describe("Zakat rate on business cash and accounts receivable. Universally 1.0 (100%)."),
        /** Rate on money owed to the business for services. Defaults to cash_receivables_rate if omitted. */
        service_receivables_rate: z.number().min(0).max(1).optional()
            .describe("Optional Zakat rate on money owed to the business for services (v1.2.0). Omit to inherit cash_receivables_rate."),
        /** Rate on trade inventory. Usually 1.0 (trade goods = zakatable). */
        inventory_rate: z.number().min(0).max(1)
            .describe("Zakat rate on trade inventory (raw materials, finished goods). Usually 1.0 (100%)."),
        /** Rate on fixed assets (equipment, machinery). Usually 0.0 (not zakatable). */
        fixed_assets_rate: z.number().min(0).max(1)
            .describe("Zakat rate on fixed assets (equipment, machinery, vehicles). Usually 0.0 (not zakatable)."),
        /** Description of business treatment. */
        description: z.string().optional()
            .describe("Notes on business asset Zakat treatment."),
        /** Scholarly basis. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for business asset classification."),
        /** Tooltip for the business section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Debts Owed To You ──────────────────────────────────────────────────
    debts_owed_to_user: z.object({
        /** Rate for good debts (borrower willing and able to repay). Usually 1.0. */
        good_debt_rate: z.number().min(0).max(1)
            .describe("Zakat rate on collectible debts (borrower willing & able to repay). Usually 1.0 (100%)."),
        /** Rate for bad debts (doubtful recovery). Usually 0.0. */
        bad_debt_rate: z.number().min(0).max(1)
            .describe("Zakat rate on bad debts (doubtful recovery). Usually 0.0 (not zakatable until recovered)."),
        /** Whether bad debt is only zakatable upon actual recovery. */
        bad_debt_on_recovery: z.boolean()
            .describe("If true, bad debt only becomes zakatable when actually recovered (pay Zakat on recovery year)."),
        /** Share of a recovered bad debt that counts in the year of recovery. */
        bad_debt_recovery_rate: z.number().min(0).max(1).optional()
            .describe("Share of a recovered bad debt that counts when bad_debt_on_recovery is true (v1.3.0). Defaults to 1.0."),
        /** Whether a recovered bad debt is also due for the earlier years it was owed. */
        bad_debt_past_years: z.boolean().optional()
            .describe("If true, a recovered bad debt is due for every year it was owed, not only the year of recovery. Each earlier year's Zakat reduces the amount the next year counts. Defaults to false."),
        /** Description. */
        description: z.string().optional()
            .describe("Notes on treatment of debts owed to the user."),
        /** Scholarly basis. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for debt classification (good vs bad debt)."),
        /** Tooltip for the debts section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }),

    // ── Illiquid Assets (Optional) ─────────────────────────────────────────
    illiquid_assets: z.object({
        /** Rate on illiquid assets and livestock. */
        rate: z.number().min(0).max(1).default(1.0)
            .describe("Zakat rate on other illiquid assets (e.g., commodities, livestock)."),
        /** Description. */
        description: z.string().optional()
            .describe("Notes on illiquid asset treatment."),
        /** Tooltip for the illiquid assets section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }).optional()
        .describe("Optional: Rules for illiquid assets like commodities and livestock."),

    // ── Trusts (Optional) ──────────────────────────────────────────────────
    trusts: z.object({
        /** Rate on revocable trusts (grantor retains control and ownership). Usually 1.0. */
        revocable_rate: z.number().min(0).max(1).default(1.0)
            .describe("Zakat rate on revocable trusts (grantor retains control). Usually 1.0."),
        /** Rate on irrevocable trusts (grantor has relinquished control). Usually 1.0 if accessible. */
        irrevocable_rate: z.number().min(0).max(1).default(1.0)
            .describe("Zakat rate on accessible irrevocable trusts. Usually 1.0 if beneficiary has access."),
        /** Rate on irrevocable trusts the person can't take money from. */
        inaccessible_irrevocable_rate: z.number().min(0).max(1).optional()
            .describe("Zakat rate on irrevocable trusts the person can't take money from (v1.3.0). Defaults to 0.0."),
        /** Rate on charitable lead annuity trusts. */
        clat_rate: z.number().min(0).max(1).optional()
            .describe("Zakat rate on a charitable lead annuity trust (CLAT) while the charity is paid (v1.3.0). Defaults to 0.0."),
        /** Description. */
        description: z.string().optional()
            .describe("Notes on trust Zakat treatment."),
        /** Tooltip for the trusts section. */
        tooltip: z.string().optional()
            .describe("User-facing tooltip explaining this section."),
        guidance: GuidanceSchema,
    }).optional()
        .describe("Optional: Rules for revocable and irrevocable trusts."),
});


// ---------------------------------------------------------------------------
// 4. LIABILITIES — Debt deduction philosophy and rules
// ---------------------------------------------------------------------------
export const LiabilitiesSchema = z.object({
    /**
     * Global debt deduction philosophy.
     * - 'full_deduction': All debts fully deductible from zakatable wealth (Hanafi/Hanbali).
     * - 'no_deduction': Debts do not reduce Zakat liability (Shafi'i — Al-Nawawi's Al-Majmu').
     * - '12_month_rule': Debts due within the coming 12 months reduce liability (Maliki/Al-Qaradawi).
     * - 'current_due_only': Only payments currently due (this month) are deductible (AMJA strict interpretation).
     */
    method: z.enum(['full_deduction', 'no_deduction', '12_month_rule', 'current_due_only'])
        .describe("Global philosophy on how debts reduce zakatable wealth."),

    /** Treatment of commercial/business debts. */
    commercial_debt: z.enum(['fully_deductible', 'deductible_from_business_assets', 'none'])
        .describe("How business debts are treated: deductible from all wealth, only from business assets, or not deductible."),

    /** Personal debt deduction rules. */
    personal_debt: z.object({
        /** Master switch: are personal debts deductible at all? */
        deductible: z.boolean()
            .describe("Master switch: whether personal debts can be deducted from zakatable wealth."),

        /**
         * Optional cap on total debt deduction.
         * - 'none': No cap (debts can reduce wealth to 0).
         * - 'total_assets': Debts capped at total asset value.
         * - 'total_cash': Debts capped at total liquid cash value.
         */
        cap: z.enum(['none', 'total_assets', 'total_cash']).optional()
            .describe("Optional cap on total deductible debt amount."),

        /** Whether debts are first set against belongings beyond the owner's needs. */
        surplus_assets_first: z.boolean().optional()
            .describe("If true, debts are first set against belongings beyond the owner's needs, such as a second home, and only the rest is deducted. The calculator asks the user to do this before entering debts. Defaults to false."),

        /** Whether loan payments are deducted only when paying Zakat would make them hard to afford. */
        loans_only_in_hardship: z.boolean().optional()
            .describe("If true, mortgage and student loan payments may be deducted only if paying Zakat would make them hard to afford. The user decides whether this applies, so results that deduct them say so. Defaults to false."),

        /** Whether the interest in a loan payment must be left out. */
        exclude_loan_interest: z.boolean().optional()
            .describe("If true, the interest in a loan payment can't be deducted. The user is asked to leave it out, and results that deduct loan payments say so. Defaults to false, which means that the method states no rule."),

        /** Per-category debt deduction rules. */
        types: z.object({
            /**
             * Housing/mortgage deduction rule.
             * - 'full': 12 months of payments as approximation (full balance requires separate field).
             * - '12_months': 12 months of mortgage payments.
             * - 'current_due': Only current month's payment.
             * - 'none': Not deductible.
             */
            housing: z.enum(['full', '12_months', 'current_due', 'none'])
                .describe("Housing/mortgage deduction: 'full' = annual (approx), '12_months' = annual, 'current_due' = monthly, 'none' = no deduction."),

            /**
             * Student loan deduction rule.
             * - 'full': Total due amount.
             * - 'current_due': Only current payment due.
             * - 'none': Not deductible.
             */
            student_loans: z.enum(['full', 'current_due', '12_months', 'none'])
                .describe("Student loan deduction: 'full' = total due, 'current_due' = monthly payment, 'none' = no deduction."),

            /**
             * Credit card balance deduction rule.
             * - 'full': Full outstanding balance (due immediately by nature).
             * - 'none': Not deductible.
             */
            credit_cards: z.enum(['full', 'none'])
                .describe("Credit card deduction: 'full' = outstanding balance, 'none' = no deduction."),

            /**
             * Living expenses deduction rule.
             * - 'full': 12 months annualized.
             * - '12_months': 12 months of monthly expenses.
             * - 'current_due': Only current month's expenses.
             * - 'none': Not deductible.
             */
            living_expenses: z.enum(['full', '12_months', 'current_due', 'none'])
                .describe("Living expenses deduction: 'full'/'12_months' = annualized, 'current_due' = monthly, 'none' = no deduction."),

            /**
             * Insurance premiums deduction rule.
             * - 'full': Annual premium.
             * - 'current_due': Only current payment due.
             * - 'none': Not deductible.
             */
            insurance: z.enum(['full', 'current_due', 'none'])
                .describe("Insurance premium deduction: 'full' = annual, 'current_due' = monthly, 'none' = no deduction."),

            /**
             * Unpaid bills (utilities, services) deduction rule.
             * - 'full': All outstanding bills.
             * - 'none': Not deductible.
             */
            unpaid_bills: z.enum(['full', 'none'])
                .describe("Unpaid bills deduction: 'full' = all outstanding, 'none' = no deduction."),

            /**
             * Tax payments (property tax, late taxes) deduction rule.
             * - 'full': All due taxes.
             * - 'current_due': Only taxes currently payable.
             * - 'none': Not deductible.
             */
            taxes: z.enum(['full', 'current_due', 'none'])
                .describe("Tax payment deduction: 'full' = all due, 'current_due' = currently payable, 'none' = no deduction."),
        }).optional()
            .describe("Per-category debt deduction rules. If omitted, the global 'method' governs all categories."),

        /** Description of debt deduction approach. */
        description: z.string().optional()
            .describe("Explanation of the debt deduction philosophy in this methodology."),
        /** Scholarly basis for the debt ruling. */
        scholarly_basis: z.string().optional()
            .describe("Scholarly evidence for the debt deduction position."),
    }),



    /** Section-level description. */
    description: z.string().optional()
        .describe("General notes on the liabilities approach."),

    /** Tooltip for the liabilities section. */
    tooltip: z.string().optional()
        .describe("User-facing tooltip explaining this section."),

    guidance: GuidanceSchema,
});


// ---------------------------------------------------------------------------
// 5. ROOT — Complete ZMCS Configuration
// ---------------------------------------------------------------------------
export const ZakatMethodologySchema = z.object({
    /** Optional JSON Schema URI for external validators. */
    $schema: z.string().optional()
        .describe("Optional JSON Schema URI for external validation tools."),

    /** Metadata, identity, and attribution. */
    meta: MetaSchema,

    /** Nisab thresholds and Zakat rates. */
    thresholds: ThresholdsSchema,

    /** Asset zakatability rules for all asset classes. */
    assets: AssetsSchema,

    /** Liability deduction philosophy and per-category rules. */
    liabilities: LiabilitiesSchema,

    /** Placeholder for future custom exemptions (e.g., agricultural output, minerals). */
    exemptions: z.record(z.string(), z.any()).optional()
        .describe("Reserved: Placeholder for future custom exemption rules (e.g., agriculture, minerals)."),
});
