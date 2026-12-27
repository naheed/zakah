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

// =============================================================================
// Fiqh Explanations — User-Facing Scholarly Content
// =============================================================================
//
// This module centralizes all inline fiqh explanations displayed behind "Why?"
// throughout the calculator. Content is separated from the visualization layer
// (Why.tsx) to maintain a clean content/component boundary.
//
// ARCHITECTURE:
//   - `staticExplanations`: Content that is universally true across all
//     ZMCS methodologies (e.g., why cash is zakatable, milk tām definition).
//   - `getFiqhExplanations(config)`: Factory function returning methodology-aware
//     explanations. ~7 entries adapt their title/explanation based on the active
//     ZMCS configuration (liabilities method, passive rate, jewelry ruling, etc.).
//
// CONTENT STANDARDS:
//   - Follow the "Dignified Guide" persona (see docs/CONTENT_STANDARDS.md)
//   - Use "This methodology..." not "We..." for methodology-specific text
//   - Keep explanations ESL-friendly: Subject + Verb + Object
//   - Cite scholarly sources where possible without being academic
//
// ZMCS INTEGRATION:
//   The following config paths trigger text variations:
//   - `config.liabilities.method` → deductibleDebts
//   - `config.liabilities.personal_debt.types` → monthlyLiving, mortgageDeduction, studentLoans
//   - `config.assets.investments.passive_investments.rate` → thirtyPercentRule
//   - `config.assets.precious_metals.jewelry.zakatable` → jewelryExemption
//   - `config.assets.retirement.zakatability` → retirementAccounts, traditional401k
//   - `config.meta.name` → calculationModes
//

import { type Country, DEFAULT_COUNTRY, ZakatMethodologyConfig, applyLaw, getAccounts } from '@zakatflow/core';
import { formatAge } from '@/lib/region';

// =============================================================================
// Types
// =============================================================================

/** A single fiqh explanation entry displayed behind "Why?". */
export interface FiqhExplanation {
    title: string;
    explanation: string;
}

/** Complete set of fiqh explanations used across the calculator. */
export interface FiqhExplanations {
    // ── General Legal Principles ──
    milkTam: FiqhExplanation;
    qudrahTasarruf: FiqhExplanation;
    malDimar: FiqhExplanation;
    nama: FiqhExplanation;

    // ── Methodology ──
    calculationModes: FiqhExplanation;
    beforeAccess: FiqhExplanation;

    // ── Liquid Assets ──
    checkingAccounts: FiqhExplanation;
    interestEarned: FiqhExplanation;

    // ── Investments ──
    activeInvestments: FiqhExplanation;
    passiveInvestments: FiqhExplanation;
    thirtyPercentRule: FiqhExplanation;

    // ── Retirement ──
    retirementAccounts: FiqhExplanation;
    rothIRA: FiqhExplanation;
    rothContributions: FiqhExplanation;
    rothEarnings: FiqhExplanation;
    traditional401k: FiqhExplanation;
    openAccount: FiqhExplanation;

    // ── Precious Metals ──
    goldSilver: FiqhExplanation;
    jewelryExemption: FiqhExplanation;

    // ── Liabilities ──
    deductibleDebts: FiqhExplanation;
    daynMustaghriq: FiqhExplanation;
    monthlyLiving: FiqhExplanation;
    mortgageDeduction: FiqhExplanation;
    studentLoans: FiqhExplanation;

    // ── Crypto ──
    cryptoCurrency: FiqhExplanation;
    cryptoTrading: FiqhExplanation;
    stakedAssets: FiqhExplanation;
    defiLiquidity: FiqhExplanation;

    // ── Trusts ──
    revocableTrust: FiqhExplanation;
    irrevocableTrust: FiqhExplanation;
    clatTrust: FiqhExplanation;

    // ── Nisab & Calendar ──
    silverNisab: FiqhExplanation;
    lunarYear: FiqhExplanation;
}

// =============================================================================
// Static Explanations — Universal across all methodologies
// =============================================================================

const staticExplanations = {
    // ── General Legal Principles ──
    milkTam: {
        title: "Milk Tām (Complete Ownership)",
        explanation: "Full, unrestricted ownership with legal title (raqabah) and ability to dispose (yad). Required for Zakat liability on any asset.",
    },
    qudrahTasarruf: {
        title: "Qudrah 'ala al-Tasarruf",
        explanation: "The legal and practical ability to dispose of wealth freely. Without this capacity, wealth may be exempt from Zakat.",
    },
    malDimar: {
        title: "Māl Ḍimār (Inaccessible Wealth)",
        explanation: "Wealth that is out of hand and may not return—like seized property or contested inheritance. Classical exemption applies.",
    },
    nama: {
        title: "Namā' (Growth Potential)",
        explanation: "Assets must have potential for growth to be zakatable. Personal items like furniture lack namā' and are exempt.",
    },

    // ── Liquid Assets ──
    checkingAccounts: {
        title: "Why is cash zakatable?",
        explanation: "Fiat currency takes the ruling of gold and silver as a store of value. The full closing balance is zakatable.",
    },
    interestEarned: {
        title: "Why purify interest?",
        explanation: "Interest (riba) is impure money that does not belong to you. It must be donated to charity without reward expectation.",
    },

    // ── Investments ──
    activeInvestments: {
        title: "Mudir (Active Trader)",
        explanation: "One who trades frequently with short-term intent. Stocks are commercial merchandise (ʿurūḍ al-tijārah)—100% of market value is zakatable.",
    },
    passiveInvestments: {
        title: "Muḥtakir (Long-Term Investor)",
        explanation: "One who holds for appreciation/dividends. Zakat shifts to the company's zakatable assets—estimated as a share of the market value.",
    },

    // ── Precious Metals ──
    goldSilver: {
        title: "Why melt value only?",
        explanation: "Zakat is due on the metal content only. Gemstones and craftsmanship are not zakatable unless the jewelry is trade inventory.",
    },

    // ── Liabilities (static entries) ──
    daynMustaghriq: {
        title: "Dayn al-Mustaghriq",
        explanation: "Overwhelming debt that consumes all assets. Classical scholars debated whether this eliminates Zakat—the modern synthesis limits deduction to current obligations.",
    },
    // ── Crypto ──
    cryptoCurrency: {
        title: "Why is crypto zakatable?",
        explanation: "Major cryptocurrencies function as currency/store of value, taking the ruling of gold and silver (medium of exchange). Full market value is zakatable.",
    },
    cryptoTrading: {
        title: "Trading vs. holding crypto",
        explanation: "Actively traded tokens are commercial goods (ʿurūḍ al-tijārah). Even NFTs held for flipping are zakatable at full value.",
    },
    stakedAssets: {
        title: "Staking and Zakat",
        explanation: "Your staked principal remains your wealth and is fully zakatable. Locked staking affects accessibility, not ownership.",
    },
    defiLiquidity: {
        title: "DeFi liquidity pools",
        explanation: "LP tokens represent redeemable value. Calculate based on what you could withdraw now, accounting for impermanent loss.",
    },

    // ── Trusts ──
    revocableTrust: {
        title: "Why revocable = zakatable?",
        explanation: "You retain full control (milk tām) and can dissolve the trust anytime. The assets remain yours legally and Islamically.",
    },
    irrevocableTrust: {
        title: "Why control matters?",
        explanation: "Zakat requires milk tām (complete possession). If you irrevocably transferred assets and cannot access principal, you lack this requirement.",
    },
    clatTrust: {
        title: "CLAT treatment",
        explanation: "During the annuity term, the charity owns the income stream (usufruct). The remainder interest is contingent until the term ends.",
    },

    // ── Nisab & Calendar ──
    silverNisab: {
        title: "Why silver standard?",
        explanation: "Silver captures more Muslims in the obligation (anfa' li'l-fuqarā'—most beneficial for the poor). Gold standard is valid for those holding wealth exclusively in gold.",
    },
    lunarYear: {
        title: "Why adjust for solar year?",
        explanation: "The solar year is 11 days longer. Rate is adjusted to about 2.58% to prevent shortchanging recipients over a lifetime.",
    },
} as const satisfies Record<string, FiqhExplanation>;

/** How a monthly payment is deducted. The rule for each kind of debt wins over the general method. */
export function getMonthlyDebtTreatment(config: Pick<ZakatMethodologyConfig, 'liabilities'>, rule: string | undefined): 'annual' | 'current' | 'none' {
    const { method, personal_debt: personalDebt } = config.liabilities;
    if (method === 'no_deduction' || !personalDebt.deductible || rule === 'none') return 'none';
    if (rule) return rule === 'current_due' ? 'current' : 'annual';
    return method === 'current_due_only' ? 'current' : 'annual';
}

// =============================================================================
// Factory Function — Returns ZMCS-aware explanations
// =============================================================================

/**
 * Returns a complete set of fiqh explanations, with dynamic entries adapted
 * to the active ZMCS methodology configuration.
 *
 * **Dynamic entries and their ZMCS triggers:**
 *
 * | Entry              | Config Path                                        | Variations                              |
 * |--------------------|----------------------------------------------------|-----------------------------------------|
 * | `calculationModes` | `config.meta.name`                                 | Methodology name in title               |
 * | `thirtyPercentRule` | `config.assets.investments.passive_investments.rate`| Actual rate percentage                  |
 * | `retirementAccounts`| `config.assets.retirement.zakatability`            | exempt / conditional / full treatment   |
 * | `rothContributions`| `config.assets.retirement.roth_contributions_rate` | Percentage of contributions zakatable   |
 * | `rothEarnings`     | `config.assets.retirement.roth_earnings_follow_traditional` | Follows traditional or always zakatable |
 * | `traditional401k`  | `config.assets.retirement.zakatability`            | exempt / net_accessible / full          |
 * | `jewelryExemption` | `config.assets.precious_metals.jewelry.zakatable`  | Zakatable vs exempt                     |
 * | `monthlyLiving`    | `config.liabilities.personal_debt.types`           | 12-month annualized vs current month    |
 * | `mortgageDeduction`| `config.liabilities.personal_debt.types`           | 12-month rule vs current due            |
 * | `studentLoans`     | `config.liabilities.personal_debt.types`           | 12-month rule vs current due            |
 * | `deductibleDebts`  | `config.liabilities.method`                        | Methodology-specific debt approach      |
 *
 * @example
 * ```ts
 * // 1. Add key to FiqhExplanations interface
 * // 2. For static content, add to staticExplanations object
 * // 3. For dynamic content, add inside getFiqhExplanations return:
 * myNewEntry: {
 *   title: config.someFlag ? "Title A" : "Title B",
 *   explanation: `This methodology uses ${config.someValue}...`,
 * },
 * // 4. Set helpText: "myNewEntry" on the matching ZMCSField in zmcs-docs.ts
 * ```
 */
export function getFiqhExplanations(methodology: ZakatMethodologyConfig, country: Country = DEFAULT_COUNTRY): FiqhExplanations {
    const config = applyLaw(methodology, country);
    const { law } = country.retirement;
    const { retirement } = config.assets;
    const age = formatAge(retirement.exemption_age ?? retirement.penalty_free_age ?? law?.penalty_free_age ?? 0);
    const taxFreeAge = formatAge(retirement.roth_earnings_tax_free_age ?? law?.tax_free_growth_age ?? 0);
    const penalty_rate = retirement.penalty_rate ?? law?.penalty_rate ?? 0;
    const penalty = `${Math.round(penalty_rate * 100)}% penalty`;
    const [contributions, growth, open] = (['contributions', 'growth', 'open'] as const).map(kind => getAccounts(country, kind)[0]);
    const liabMethod = config.liabilities.method;
    const passive = config.assets.investments.passive_investments;
    const passiveRate = passive.rate;
    const isOtherProxy = passive.treatment === 'underlying_assets' && passiveRate !== 0.3;
    const passivePercent = Math.round(passiveRate * 100);
    const jewelryZakatable = config.assets.precious_metals.jewelry.zakatable;
    const retirementMethod = config.assets.retirement.zakatability;
    const rothContributionsPercent = Math.round((config.assets.retirement.roth_contributions_rate ?? 1) * 100);
    const rothContributionsShare = rothContributionsPercent === 100 ? 'they are fully' : `${rothContributionsPercent}% of what you put in is`;
    const methodologyName = config.meta.name;

    const { types } = config.liabilities.personal_debt;
    const living = getMonthlyDebtTreatment(config, types?.living_expenses);
    const mortgage = getMonthlyDebtTreatment(config, types?.housing);
    const studentLoans = getMonthlyDebtTreatment(config, types?.student_loans);

    return {
        ...staticExplanations,

        // ── Methodology (dynamic) ──
        calculationModes: {
            title: `${methodologyName}`,
            explanation: `This methodology sets passive investments at ${passivePercent}%, ${jewelryZakatable ? 'treats jewelry as zakatable' : 'exempts personal-use jewelry'
                }, and uses the ${liabMethod === '12_month_rule' ? '12-month debt deduction rule'
                    : liabMethod === 'full_deduction' ? 'full debt deduction approach'
                        : liabMethod === 'no_deduction' ? 'no debt deduction approach'
                            : 'current-due-only debt deduction'
                }.`,
        },

        // ── Investments (dynamic) ──
        thirtyPercentRule: {
            title: `The ${passivePercent}% Rule Derivation`,
            // The research below is about the 30% proxy, so other proxies use their own description
            explanation: isOtherProxy && passive.description ? passive.description : `A [market survey](https://joebradford.net/zakat-on-stocks-and-investments-a-complete-guide-for-brokerage-accounts/) puts a public company's zakatable assets at 25% to 30% of its market value. This methodology uses ${passivePercent}%, which gives an effective rate of ${(passiveRate * 2.5).toFixed(2)}%.`,
        },

        // ── Retirement (dynamic) ──
        openAccount: {
            title: "Why it counts",
            explanation: `${open?.why_open ?? ''} That is complete ownership (milk tām), so cash in it counts in full. Money in it that you invested follows this methodology's rule for investments.`.trim(),
        },
        beforeAccess: {
            title: `Why nothing counts before ${age}`,
            explanation: `Before ${age}, these accounts lack milk tām and qudrah 'ala al-tasarruf. ${penalty_rate === 1 ? 'You can\'t take the money out, which is' : `The ${penalty} plus taxes create a barrier`} similar to māl ḍimār.`,
        },
        retirementAccounts: {
            title: "Retirement Account Approach",
            explanation: retirementMethod === 'conditional_age'
                ? `These accounts are exempt before ${age} (lack complete ownership). After that age, the net accessible or proxy rate applies.`
                : retirementMethod === 'exempt'
                    ? "Under this methodology, retirement accounts are fully exempt from Zakat."
                    : retirementMethod === 'full'
                        ? "Under this methodology, 100% of your vested retirement balance is zakatable."
                        : retirementMethod === 'net_accessible'
                            ? "Zakatable at net accessible value: vested balance minus applicable taxes and early withdrawal penalties."
                            : retirementMethod === 'underlying_assets'
                                ? "Zakatable on the share of the fund held in zakatable assets, at any age. Taxes and penalties are not deducted."
                                : "Retirement accounts are subject to Zakat only when funds are actually withdrawn (deferred approach).",
        },
        rothIRA: {
            title: contributions?.label ?? '',
            explanation: `Contributions: accessible tax-free anytime, so ${rothContributionsShare} zakatable at any age. Earnings: follow this methodology's rules for traditional retirement accounts.`,
        },
        rothContributions: {
            title: "Roth Contributions (Principal)",
            explanation: `Your after-tax contributions can be withdrawn anytime without penalty, so you have complete ownership. Under this methodology, ${rothContributionsShare} zakatable.`,
        },
        rothEarnings: {
            title: growth?.label ?? '',
            explanation: config.assets.retirement.roth_earnings_follow_traditional
                ? `Investment gains are subject to ${penalty} plus taxes if withdrawn before ${age}. From ${taxFreeAge}, neither applies${growth?.tax_free_condition ? ` ${growth.tax_free_condition}` : ''}. Under this methodology, earnings follow the same treatment as traditional retirement accounts.`
                : "Investment gains are always fully zakatable under this methodology, regardless of age.",
        },
        traditional401k: {
            title: "Traditional 401(k)/403(b)",
            explanation: retirementMethod === 'conditional_age'
                ? `Pre-tax contributions with ${penalty} plus income tax on early withdrawal. Under this methodology, fully exempt below age ${age}.`
                : retirementMethod === 'net_accessible'
                    ? "Zakatable at net accessible value (balance minus applicable taxes and penalties)."
                    : retirementMethod === 'full'
                        ? "Under this methodology, 100% of the vested balance is zakatable."
                        : retirementMethod === 'underlying_assets'
                            ? "Under this methodology, you count the share of the fund held in zakatable assets, at any age."
                            : "Under this methodology, retirement accounts are exempt until funds are withdrawn.",
        },

        // ── Precious Metals (dynamic) ──
        jewelryExemption: {
            title: "The jewelry debate",
            explanation: jewelryZakatable
                ? "This methodology treats all gold and silver jewelry as zakatable, following the precautionary (Ahwat) position that gold and silver retain their monetary nature regardless of form."
                : "This methodology exempts personal-use jewelry from Zakat. The majority scholarly view treats worn jewelry like clothing—exempt from Zakat.",
        },

        // ── Liabilities (dynamic) ──
        deductibleDebts: {
            title: liabMethod === '12_month_rule'
                ? "The 12-Month Middle Path"
                : liabMethod === 'full_deduction'
                    ? "Full Debt Deduction"
                    : liabMethod === 'no_deduction'
                        ? "No Debt Deduction"
                        : "Current Due Only",
            explanation: liabMethod === '12_month_rule'
                ? "Only immediate debts reduce zakatable wealth: current bills, credit cards, and 12 months of installments. This avoids the extremes of full deduction or no deduction."
                : liabMethod === 'full_deduction'
                    ? "Debts that are due reduce zakatable wealth. For a mortgage or student loan, that is the payments and not the full balance."
                    : liabMethod === 'no_deduction'
                        ? "Debts do not reduce your zakatable wealth under this methodology. Zakat is calculated on gross assets."
                        : mortgage === 'none'
                            ? "Debts that are due now are deductible, such as bills and credit cards. Mortgage payments are not."
                            : "Only debts currently due (this month's payments) are deductible. Future obligations do not reduce current wealth.",
        },
        monthlyLiving: {
            title: { annual: "Annualized automatically (×12)", current: "Current month only", none: "Not deductible" }[living],
            explanation: {
                annual: "Enter your monthly amount. This methodology annualizes it (×12) since living expenses are treated as a 12-month obligation. Do not multiply yourself.",
                current: "Enter just this month's amount. This methodology only deducts current-month living expenses.",
                none: "Under this methodology, living expenses are not deductible from zakatable wealth.",
            }[living],
        },
        mortgageDeduction: {
            title: { annual: "12 months of mortgage deductible", current: "Current month's mortgage only", none: "Mortgage not deductible" }[mortgage],
            explanation: {
                annual: "Enter one month's payment. The next 12 installments are deductible, not the full balance. This balances debt relief with Zakat obligations to the poor.",
                current: "Only this month's mortgage payment is deductible. Future installments do not reduce current wealth.",
                none: "Mortgage payments do not reduce zakatable wealth under this methodology.",
            }[mortgage],
        },
        studentLoans: {
            title: { annual: "12 months of payments deductible", current: "Why only current payment?", none: "Student loans not deductible" }[studentLoans],
            explanation: {
                annual: "Enter one month's payment, not the total balance. This methodology deducts the next 12 payments (×12). Do not multiply yourself.",
                current: "Like mortgages, only the installment due now is deductible. Future payments are not yet owed and do not reduce current wealth.",
                none: "Student loan payments do not reduce zakatable wealth under this methodology.",
            }[studentLoans],
        },
        // ── Crypto (dynamic) ──
        defiLiquidity: (config.assets.crypto.liquidity_pool_rate ?? config.assets.crypto.trading_rate) === 0
            ? {
                title: "DeFi liquidity pools",
                explanation: "Under this methodology (Simple Zakat Guide, pp. 75–76), LP tokens represent an ongoing project stake rather than currency: principal is not taxed annually while held. Pay Zakat on yield/dividends when received and on gross proceeds when sold.",
            }
            : staticExplanations.defiLiquidity,
    };
}
