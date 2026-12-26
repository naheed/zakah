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
// UK — Based on the National Zakat Foundation's Published Guidance
// =============================================================================
//
// NOT AN NZF PRODUCT:
//   ZakatFlow wrote this from guidance that NZF publishes. NZF has not reviewed or
//   endorsed it. Keep that wording wherever the methodology is described.
//
// KEY DISTINGUISHING FEATURES:
//   - Nisab: silver by default, at 612.36g (gold is 87.48g).
//   - Jewelry: counted, worn or not.
//   - Long-term shares: 25% of market value. Shares bought to resell: 100%.
//   - Pensions: the zakatable share of the fund, by fund type, at any age. Tax is not
//     deducted. Final salary and State Pensions count only once they are paid.
//   - Debts: up to 12 months of repayments, without interest. Upcoming living costs are
//     not deducted, but bills already due are.
//
// SOURCES:
//   - NZF guides "Calculating your Zakat", "Calculating missed Zakat" and "Business Zakat",
//     from https://nzf.org.uk/zakat-calculator/
//   - https://nzf.org.uk/nisab/
//   - https://nzf.org.uk/knowledge/pensions/
//   - https://nzf.org.uk/knowledge/zakat-on-stocks-and-shares/
//   - https://nzf.org.uk/knowledge/payment-of-zakat-deductible-liabilities/
//   - https://nzf.org.uk/zakat-on-student-loans/
//   - NZF's online calculator, checked with made-up amounts on 25 December 2026
//
// OUR READING, WHERE NZF GIVES NO RULE:
//   - A pension with no fund type counts at 27%, the equity fund share. US accounts
//     (401(k), IRA, Roth) have no fund type, so they count at 27% too.
//   - Equity REITs count at 25%, like other long-term shares.
//   - Bonds and bond funds held outside a pension count in full, like bond pensions. Funds
//     that hold gold count in full, like gold.
//   - Trusts, staking and liquidity pools follow ZakatFlow's usual treatment.
//   - The solar rate is ZakatFlow's usual one.
//
// OPEN QUESTION:
//   The Business Zakat guide leaves out money owed for services. NZF's calculator has one
//   receivables box and counts all of it. This config follows the guide, so it only leaves
//   out receivables that are entered as service receivables.
//
// =============================================================================

export const UK_NZF_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'uk-nzf-guidance-v1',
        name: 'UK (based on NZF\'s published guidance)',
        version: '1.0.1',
        zmcs_version: '1.3.0',
        country: 'GB',
        author: 'ZakatFlow (based on the National Zakat Foundation\'s published guidance, not reviewed or endorsed by NZF)',
        description: 'For Zakat in the UK, based on guidance published by the National Zakat Foundation (NZF). Jewelry is counted, long-term shares count at 25%, pensions count by fund type, and up to 12 months of debt repayments are deducted. NZF has not reviewed or endorsed this version.',
        ui_label: 'UK (NZF guidance)',
        ui_summary: 'Based on NZF\'s published guidance. 25% of long-term shares, pensions by type of fund. Jewelry counts.',
        tier: 'official',
        tooltip: 'Based on NZF\'s published guidance: jewelry counted, 25% of long-term shares, pensions by fund type, 12 months of debt repayments.',
        scholar_url: 'https://nzf.org.uk/zakat-calculator/',
        reference: {
            authority: 'National Zakat Foundation (published guidance)',
            url: 'https://nzf.org.uk/zakat-calculator/',
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'silver',
            gold_grams: 87.48,
            silver_grams: 612.36,
            description: 'NZF gives the Nisab as 87.48g of gold or 612.36g of silver, and its calculator starts with silver.',
            tooltip: 'Silver by default (612.36g). Gold is 87.48g.',
            guidance: {
                why: 'If you own a mix of things, NZF uses the silver standard. It is safer, and better for the people who receive Zakat.',
                sources: [
                    { title: 'NZF, Nisab', url: 'https://nzf.org.uk/nisab/' },
                ],
                basis: 'published',
            },
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'NZF uses 2.5% for a lunar year. The solar rate is ZakatFlow\'s usual adjustment for a longer year.',
            tooltip: 'Standard 2.5% lunar rate.',
        },
    },

    assets: {
        // ── Cash ──
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All cash counts in full, including bank accounts, PayPal, cash at home and cash ISAs.',
            scholarly_basis: 'NZF, Calculating your Zakat, p. 4.',
            tooltip: 'All cash counts in full, including cash ISAs.',
            guidance: {
                why: 'Cash counts in full, like the gold and silver coins it replaced.',
                sources: [
                    { title: 'NZF, Calculating your Zakat' },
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
                description: 'Gold and silver jewelry counts in full, whether or not it is worn.',
                scholarly_basis: 'NZF, Calculating your Zakat, p. 4: gold and silver are subject to Zakat in any form.',
            },
            description: 'Gold and silver count in any form, including jewelry, coins and bars.',
            tooltip: 'Gold and silver count in any form, including jewelry.',
            guidance: {
                why: 'Gold and silver count in any form, so jewelry you wear counts too.',
                sources: [
                    { title: 'NZF, Calculating your Zakat' },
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
            description: 'Crypto counts at its full market value. NZF does not address staking or liquidity pools, so they follow ZakatFlow\'s usual treatment.',
            scholarly_basis: 'NZF, Calculating your Zakat, p. 5.',
            tooltip: 'Crypto counts at its full market value.',
            guidance: {
                why: 'Crypto is wealth that you own and can sell, so it counts at its value on your Zakat date.',
                sources: [
                    { title: 'NZF, Calculating your Zakat' },
                ],
                basis: 'published',
            },
        },

        // ── Investments ──
        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 0.25,
                treatment: 'underlying_assets',
                description: 'Shares held for the long term count at 25% of their market value. This is NZF\'s shortcut for the zakatable assets of the companies. It also covers stocks and shares ISAs.',
                scholarly_basis: 'NZF, Calculating your Zakat, p. 4, and its page on stocks and shares.',
            },
            // NZF counts gold in any form, and its calculator counts all of a bond pension
            fund_rates: { fixed_income: 1.0, gold: 1.0 },
            reits_rate: 0.25,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividends you still hold count as cash, after any impermissible part is given away.',
            },
            description: 'Shares bought to resell count in full. Long-term shares count at 25%. NZF gives no rule for bonds outside a pension or for gold funds, so they count in full, like bond pensions and gold. It gives no separate rule for REITs, so they are treated like long-term shares.',
            scholarly_basis: 'NZF, Zakat on Stocks and Shares.',
            tooltip: 'Shares bought to resell: 100%. Long-term shares: 25%.',
            guidance: {
                why: 'Zakat is due on your part of what the company has that is Zakatable, such as cash and stock. For long-term shares, NZF gives an estimate of that part. Shares you bought to resell are trade goods.',
                sources: [
                    { title: 'NZF, Zakat on Stocks and Shares', url: 'https://nzf.org.uk/knowledge/zakat-on-stocks-and-shares/' },
                ],
                basis: 'published',
            },
        },

        // ── Retirement ──
        retirement: {
            zakatability: 'underlying_assets',
            fund_rates: {
                equity: 0.27,
                shariah: 0.26,
                property: 0.15,
                mixed: 0.5,
                fixed_income: 1.0,
            },
            unspecified_fund_rate: 0.27,
            roth_contributions_rate: 0.27,
            roth_earnings_follow_traditional: true,
            distributions_always_zakatable: true,
            description: 'Defined contribution pensions count by the type of fund, at any age: 27% for equity, 26% for Shariah, 15% for property, 50% for mixed and 100% for bond funds. Tax is not deducted. Final salary and State Pensions count only once they are paid. NZF gives no rule for US accounts or an unknown fund type, so ZakatFlow counts them at the equity share of 27%.',
            scholarly_basis: 'NZF, Zakat on Pensions, and the fund types in its calculator. The amount in the fund is treated as owned, so Zakat is due each year on its zakatable assets.',
            tooltip: 'Counts the zakatable share of your pension fund, by fund type, at any age.',
            guidance: {
                why: "A pension is a pot of investments held in your name, and it grows for you even while you can't take it out. What counts is the Zakatable part of what the fund holds. US accounts don't fit NZF's types of fund, so by our reading they count like a fund of shares.",
                sources: [
                    { title: 'NZF, Pensions', url: 'https://nzf.org.uk/knowledge/pensions/' },
                ],
                basis: 'published',
            },
        },

        // ── Real Estate ──
        real_estate: {
            primary_residence: {
                zakatable: false,
                description: 'Your own home does not count.',
            },
            rental_property: {
                zakatable: false,
                income_zakatable: true,
                description: 'A rental property itself does not count. Rent you still hold does.',
            },
            for_sale: {
                zakatable: true,
                rate: 1.0,
                description: 'Property bought to resell counts at its full market value.',
            },
            land_banking: {
                zakatable: true,
                rate: 1.0,
                description: 'Land bought for its price to rise counts at its full market value. Land bought with no clear intention to sell does not count.',
            },
            description: 'Your home and rental buildings do not count. Property and land bought to resell count in full.',
            tooltip: 'Property bought to resell counts in full. Your home and rental buildings do not.',
            guidance: {
                why: 'Property and land bought to sell, or for their price to rise, are trade goods. A rental property is there to earn, so only the rent you still have counts.',
                sources: [
                    { title: 'NZF, Calculating your Zakat' },
                ],
                basis: 'published',
            },
        },

        // ── Business ──
        business: {
            cash_receivables_rate: 1.0,
            service_receivables_rate: 0.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Business cash, stock, raw materials, cash loans and unpaid invoices for goods count in full. Money owed for services does not count until it is paid. Fixed assets do not count.',
            scholarly_basis: 'NZF, Business Zakat guide.',
            tooltip: 'Cash, stock and unpaid invoices for goods count. Fixed assets do not.',
            guidance: {
                why: "Cash, goods for sale, raw materials and unpaid invoices for goods are the trading wealth of the business. Money owed for services doesn't count until it is paid, so leave it out.",
                sources: [
                    { title: 'NZF, Business Zakat guide' },
                ],
                basis: 'published',
            },
        },

        // ── Debts Owed To User ──
        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            description: 'Personal loans you expect to get back count in full. Money you may not get back, unpaid wages, dowry and inheritance count only once you receive them.',
            scholarly_basis: 'NZF, Calculating your Zakat, p. 4: strong and weak debts.',
            tooltip: 'Loans you expect to get back count. Other money owed to you counts once received.',
            guidance: {
                why: "A loan that you expect back is as good as money you hold. Unpaid wages, dowry and inheritance aren't in your hands yet, so they count once you receive them.",
                sources: [
                    { title: 'NZF, Calculating your Zakat' },
                ],
                basis: 'published',
            },
        },

        // ── Trusts ──
        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'NZF\'s guides do not address trusts for adults. ZakatFlow\'s usual treatment applies: a trust you own and can use counts in full.',
            tooltip: 'A trust you own and can use counts in full.',
            guidance: {
                why: "NZF's guides don't cover trusts for adults. We follow the general rule that Zakat follows ownership: a trust counts if you can take the money out.",
                basis: 'our_reading',
            },
        },
    },

    liabilities: {
        method: '12_month_rule',
        commercial_debt: 'fully_deductible',
        personal_debt: {
            deductible: true,
            loans_only_in_hardship: true, // nzf.org.uk/knowledge/payment-of-zakat-deductible-liabilities
            exclude_loan_interest: true, // The same page
            types: {
                housing: '12_months',
                student_loans: '12_months',
                credit_cards: 'full',
                living_expenses: 'none',
                insurance: 'current_due',
                unpaid_bills: 'full',
                taxes: 'full',
            },
            description: 'You can deduct debts due in full within 12 months and up to 12 months of repayments on longer debts, without the interest. Student loans count only if you are repaying them. Bills and tax already due are deducted. Upcoming living costs are not.',
            scholarly_basis: 'NZF, Calculating your Zakat, pp. 6-7, and its pages on deductible liabilities and student loans.',
        },
        description: 'Up to 12 months of repayments, without interest. NZF advises deducting them only if paying Zakat would make the repayments hard to afford. Upcoming living costs are not deducted.',
        tooltip: 'Up to 12 months of repayments, without interest. Upcoming living costs are not deducted.',
        guidance: {
            why: "A lender of a long loan can't demand all of it now, so only the coming year of payments can lower your Zakat. Living costs that aren't due yet are not debts.",
            sources: [
                { title: 'NZF, Deductible Liabilities', url: 'https://nzf.org.uk/knowledge/payment-of-zakat-deductible-liabilities/' },
            ],
            basis: 'published',
        },
    },
};
