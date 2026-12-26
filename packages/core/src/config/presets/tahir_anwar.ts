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

import { ZakatMethodologyConfig } from '../types';

// =============================================================================
// IMAM TAHIR ANWAR Configuration (Hanafi-Leaning, Strong Ownership)
// =============================================================================
//
// OVERVIEW:
//   Imam Tahir Anwar is a prominent American Muslim scholar based in San Jose, CA,
//   formerly the Imam of South Bay Islamic Association (SBIA) and a lecturer at
//   Zaytuna College. His approach to Zakat follows Hanafi fiqh principles with
//   a practical focus on American Muslim financial contexts.
//
// KEY DISTINGUISHING FEATURES:
//   - Retirement: FULL vested balance is zakatable ("strong ownership" view)
//     No age-based exemptions — if you own it, it's zakatable.
//   - Jewelry: Zakatable (Hanafi position — gold/silver are monetary by nature)
//   - Investments: Full market value (100%) for all stocks/funds
//   - Debt: the balance of a long-term loan (mortgage, student loans) is not
//     deducted, only this month's payment. Cards, bills and taxes are in full.
//   - Emphasis on the Hanafi principle of "milk tām" (complete ownership)
//     being the threshold for zakatability
//
// SOURCES:
//   - "All Things Zakat: From Stocks to Livestock", talk by Imam Tahir Anwar (Zaytuna College)
//     https://www.youtube.com/watch?v=ZNBkJzQ9MPs (loans: about 43:00 to 46:00)
//   - "Hanafi Fiqh of Zakat" lecture by Imam Tahir Anwar (Zaytuna College)
//   - Classical Hanafi texts: Al-Hidaya (Al-Marghinani), Badai' al-Sanai' (Al-Kasani)
//   - IslamQA Hanafi rulings on retirement and jewelry
//   - zakat.org resource center methodology
//
// NOTES:
//   This configuration represents the "strong ownership" Hanafi interpretation.
//   It produces the HIGHEST Zakat obligations among all presets because:
//   1. Full retirement balance (no exemptions or deductions)
//   2. All jewelry zakatable
//   3. 100% market value on investments (no proxy)
//   4. Long-term loans reduce wealth by one month's payment, not 12
//
// =============================================================================

export const TAHIR_ANWAR_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'tahir-anwar-hanafi',
        name: 'Imam Tahir Anwar (Hanafi)',
        version: '1.1.1',
        zmcs_version: '1.3.0',
        author: 'ZakatFlow Official (based on Imam Tahir Anwar teachings)',
        description: 'Hanafi "strong ownership" approach: full retirement balance zakatable, jewelry zakatable, 100% investment market value, full debt deduction for short-term debts.',
        ui_label: 'Imam Tahir Anwar',
        ui_summary: 'Hanafi. Your full retirement balance counts at any age. Jewelry counts.',
        tier: 'official',
        tooltip: 'Imam Tahir Anwar: Full retirement balance zakatable, jewelry zakatable, 100% investments, full debt deduction.',
        scholar_url: 'https://www.zaytuna.edu',
        reference: {
            authority: 'Imam Tahir Anwar',
            url: 'https://www.youtube.com/watch?v=gORKh7C5_Y0',
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'silver',
            // Our reading: we found no weight published by Imam Tahir Anwar, so this uses the Hanafi preset's sourced ones
            gold_grams: 87.48,
            silver_grams: 612.36,
            year_rule: 'start_and_end', // ZAKAT_JURISPRUDENCE.md, section 2.3
            description: 'Standard Hanafi Nisab: 87.48g gold (20 Mithqal) or 612.36g silver (200 Dirhams). Silver standard preferred (lower threshold, more inclusive).',
            tooltip: 'Standard Hanafi Nisab: 87.48g gold (20 Mithqal) or 612.36g silver (200 Dirhams). Silver standard preferred.',
            guidance: {
                why: 'The silver standard is lower, so more people give and nobody who owes Zakat is missed.',
                basis: 'our_reading',
            },
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'Standard 2.5% lunar rate.',
            tooltip: 'Standard 2.5% lunar rate. Solar rate adjusted for 365-day year (2.577%).',
        },
    },

    assets: {
        // ── Cash ──
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All liquid cash holdings are fully zakatable.',
            scholarly_basis: 'Unanimous consensus (Ijma\').',
            tooltip: 'All liquid cash holdings are fully zakatable.',
            guidance: {
                why: 'Money does today what gold and silver coins did, and scholars agree that Zakat is due on those.',
                sources: [
                    { title: 'Quran 9:34-35' },
                ],
                basis: 'published',
            },
        },

        // ── Precious Metals ──
        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: true,
                rate: 1.0,
                conditions: [],
                description: 'ALL gold and silver jewelry is zakatable in Hanafi fiqh, including jewelry worn for personal adornment. No exemption for worn jewelry.',
                scholarly_basis: "The Hanafi school counts jewelry that is worn: Tabyin al-Haqa'iq 1/277 and Fath al-Qadir 2/215, as cited at dorar.net/feqhia/2134. See also Sunan Abu Dawud 1563, on two gold bangles.",
            },
            description: 'All gold and silver — investment or jewelry — is zakatable. Hanafi foundational principle.',
            tooltip: 'ALL gold and silver jewelry is zakatable, including worn jewelry. Hanafi position.',
            guidance: {
                why: "Gold and silver are money by nature, and making jewelry from them doesn't change that.",
                sources: [
                    { title: "Al-Zayla'i, Tabyin al-Haqa'iq 1/277, and Ibn al-Humam, Fath al-Qadir 2/215, as cited by Dorar", url: 'https://dorar.net/feqhia/2134' },
                ],
                basis: 'published',
            },
        },

        // ── Crypto ──
        crypto: {
            currency_rate: 1.0,
            trading_rate: 1.0,
            staking: {
                principal_rate: 1.0,
                rewards_rate: 1.0,
                vested_only: true,
            },
            description: 'Cryptocurrency treated as trade goods (\'urūḍ al-tijāra) — full market value zakatable.',
            scholarly_basis: 'Contemporary Hanafi scholars apply the principle of analogical reasoning (qiyās) to classify crypto as either currency or trade goods, both of which are zakatable at full value.',
            tooltip: 'Crypto treated as trade goods — full market value zakatable.',
            guidance: {
                why: 'By our reading, crypto has value that people accept and trade, so it counts like money. That includes what you hold in a liquidity pool. Staking rewards count once you can use them.',
                basis: 'our_reading',
            },
        },

        // ── Investments ──
        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 1.0,
                treatment: 'market_value',
                description: '100% of market value is zakatable. No proxy reduction — full ownership = full zakatability.',
                scholarly_basis: 'Classical Hanafi position: stocks represent ownership in company assets. The market value reflects your share of zakatable and non-zakatable assets. Some Hanafi scholars argue for the company\'s zakatable assets proportion, but the practical implementation uses full market value as it represents what you could sell for today.',
            },
            reits_rate: 1.0,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividend income is zakatable. Purification of haram portion deducted.',
            },
            description: 'All investments at full market value. Active and passive treated equally — your ownership stake is your zakatable amount.',
            scholarly_basis: 'Hanafi fiqh treats stocks as trade goods (\'urūḍ al-tijāra) valued at market price on the Zakat assessment date.',
            tooltip: '100% of market value is zakatable. No proxy reduction.',
            guidance: {
                why: 'Shares are goods that you could sell today, so they count at the price you would get.',
                basis: 'our_reading',
            },
        },

        // ── Retirement ──
        retirement: {
            zakatability: 'full',
            pension_vested_rate: 1.0,
            roth_contributions_rate: 1.0,
            roth_earnings_follow_traditional: true,
            distributions_always_zakatable: true,
            description: 'FULL vested balance is zakatable regardless of age, penalties, or access restrictions. Strong ownership (milk tām): if you own the money and it is legally yours, Zakat is due on it. No deduction for potential penalties or taxes — those are hypothetical until withdrawal.',
            scholarly_basis: "A Hanafi answer from Shariah Board counts the full amount that an employee deposits by choice, even though it can't be withdrawn for a time (https://islamqa.org/hanafi/shariahboard/234473/zakat-on-401k/). It leaves out what the employer adds. An answer approved by Mufti Ebrahim Desai counts the full vested balance, including the vested employer match, before penalties and taxes (https://islamqa.org/hanafi/askimam/81435/how-do-i-pay-zakat-on-my-401k-plan/). Imam Tahir Anwar teaches that Zakat is due on the full amount if it meets the nisab, even if withdrawal is restricted.",
            tooltip: 'FULL vested balance is zakatable regardless of age or penalties. Strong ownership (milk tām).',
            guidance: {
                why: "The money is legally yours even while it is hard to reach. A penalty is the cost of taking it out, and doesn't make you own less.",
                sources: [
                    { title: 'Mufti Ebrahim Desai, How do I pay Zakat on my 401(k) plan?', url: 'https://islamqa.org/hanafi/askimam/81435/how-do-i-pay-zakat-on-my-401k-plan/' },
                ],
                basis: 'published',
            },
        },

        // ── Real Estate ──
        real_estate: {
            primary_residence: {
                zakatable: false,
                description: 'Personal home exempt. Unanimous consensus.',
            },
            rental_property: {
                zakatable: false,
                income_zakatable: true,
                description: 'Property value not zakatable (exploited asset). Rental income is zakatable.',
            },
            for_sale: {
                zakatable: true,
                rate: 1.0,
                description: 'Property for sale is trade goods — full value zakatable.',
            },
            land_banking: {
                zakatable: true,
                rate: 1.0,
                description: 'Land held for appreciation: zakatable (trade goods by intent).',
            },
            description: 'Hanafi real estate treatment: personal use exempt, income-producing = income zakatable, trade = full value.',
            tooltip: 'Hanafi: personal use exempt, income-producing = income zakatable, trade = full value.',
            guidance: {
                why: "A rental property is there to earn, not to be sold, so its rent counts and its value doesn't. Property bought to sell is trade goods.",
                basis: 'our_reading',
            },
        },

        // ── Business ──
        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Business Zakat on cash, receivables, and inventory. Fixed assets exempt.',
            scholarly_basis: 'Classical Hanafi: \'urūḍ al-tijāra (trade goods) are zakatable at market value. Fixed assets (āt al-hirfa) used in production are exempt.',
            tooltip: 'Business Zakat on cash, receivables, and inventory. Fixed assets exempt.',
            guidance: {
                why: 'Goods for sale are there to grow in value, so they count with the cash of the business. Equipment is a tool of the work, not something to sell.',
                basis: 'our_reading',
            },
        },

        // ── Debts Owed To User ──
        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            description: 'Good debts are zakatable. Bad debts only upon actual recovery.',
            scholarly_basis: 'Hanafi: Receivable debts (dayn) owed by a solvent debtor are zakatable. Debts owed by an insolvent debtor are not zakatable until recovered.',
            tooltip: 'Good debts are zakatable. Bad debts only upon actual recovery.',
            guidance: {
                why: "A loan that will be repaid is as good as money you hold. Money you may never see isn't in your control, so nothing is due for the past years. Once it is repaid, it counts with your other wealth.",
                basis: 'our_reading',
            },
        },

        // ── Trusts ──
        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Trusts are look-through entities. Zakat is due on the underlying assets if the beneficiary has ownership (milk tām) and access.',
            tooltip: 'Trusts are look-through entities. Zakat on underlying assets if ownership/access exists.',
            guidance: {
                why: 'Zakat follows ownership. Money in a trust is yours to count if you can still take it out, and not if you have given up control of it.',
                basis: 'our_reading',
            },
        },
    },

    liabilities: {
        method: 'full_deduction',
        commercial_debt: 'fully_deductible',
        personal_debt: {
            deductible: true,
            types: {
                housing: 'current_due',
                student_loans: 'current_due',
                credit_cards: 'full',
                living_expenses: 'current_due',
                insurance: 'current_due',
                unpaid_bills: 'full',
                taxes: 'full',
            },
            description: 'Deduct only what you plan to pay this month — your immediate financial obligation. Credit cards and unpaid bills are immediately due in full, so fully deductible. Long-term debts (mortgage, student loans) are deducted at the current monthly installment only, never the balance.',
            scholarly_basis: 'Debts to people are deducted in the Hanafi school (Al-Hidaya 1/95, as cited by Egypt\'s Dar al-Ifta, https://www.dar-alifta.org/ar/fatwa/details/15928). Imam Tahir Anwar, "All Things Zakat: From Stocks to Livestock" (youtube.com/watch?v=ZNBkJzQ9MPs, about 43:00 to 46:00): "any long-term loan that you have would not be deducted from your assets". He does not rule separately on the payment due this month; ZakatFlow deducts that one payment as a debt due now.',
        },
        description: 'Deduct only your current month\'s obligations, not annualized projections or the balance of a long-term loan.',
        tooltip: 'Full deduction: Deduct only what you plan to pay this month.',
        guidance: {
            why: "A long-term loan isn't taken off your wealth. By our reading, the payment that is due now is a debt like any other bill, so it is.",
            sources: [
                { title: 'Imam Tahir Anwar, All Things Zakat: From Stocks to Livestock', url: 'https://www.youtube.com/watch?v=ZNBkJzQ9MPs' },
            ],
            basis: 'published',
        },
    },
};
