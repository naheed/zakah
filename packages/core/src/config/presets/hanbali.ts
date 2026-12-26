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
// HANBALI CLASSICAL Configuration
// =============================================================================
//
// OVERVIEW:
//   The classical Hanbali position as codified by Ibn Qudama in Al-Mughni and
//   Al-Mardawi in Al-Insaf. The Hanbali school shares many positions with the
//   Hanafi school (particularly full debt deduction) but differs on jewelry
//   (exempt, following the majority view).
//
// KEY DISTINGUISHING FEATURES:
//   - Jewelry: EXEMPT (follows majority view, unlike Hanafi)
//   - Debt: Full deduction (like Hanafi — all debts offset wealth)
//   - Retirement: Net accessible
//   - Investments: 100% market value
//
// =============================================================================

export const HANBALI_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'hanbali-standard',
        name: 'Hanbali',
        version: '1.1.0',
        zmcs_version: '1.0.0',
        author: 'ZakatFlow Official',
        description: 'Classical Hanbali: jewelry exempt, full debt deduction, net accessible retirement, 100% investments.',
        ui_label: 'Hanbali',
        tier: 'official',
        tooltip: 'Classical Hanbali: jewelry exempt, full debt deduction, net accessible retirement.',
        reference: {
            authority: "Ibn Qudama (Al-Mughni), Al-Mardawi (Al-Insaf), Ibn Taymiyyah (Majmu' al-Fatawa)",
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'silver',
            gold_grams: 85.0,
            silver_grams: 595.0,
            description: 'Hanbali standard: silver threshold (200 Dirhams = 595g).',
            tooltip: 'Hanbali standard: silver threshold (200 Dirhams = 595g).',
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'Standard 2.5% (1/40th) for a lunar year. Solar rate adjusted to 2.577% for the Gregorian calendar.',
            tooltip: 'Standard 2.5% lunar rate. Solar rate adjusted for 365-day year (2.577%).',
        },
    },

    assets: {
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All cash holdings fully zakatable.',
            scholarly_basis: 'Quran 9:34-35 establishes the obligation on gold and silver. Cash is the modern equivalent of gold and silver coinage (thaman). All four schools agree.',
            tooltip: 'All cash holdings fully zakatable.',
        },

        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: false,
                rate: 1.0,
                conditions: ['personal_use'],
                description: 'Personal-use jewelry EXEMPT. Follows the majority scholarly view.',
                scholarly_basis: "No Zakat is due on jewelry that is kept for permitted use: Al-Mughni 3/41-42 and Al-Iqna' 1/273, as cited at dorar.net/feqhia/2134. Al-Mughni 3/41 also reports a view of Imam Ahmad that it is due. Jewelry kept as savings or to sell is zakatable.",
            },
            description: 'Investment metals zakatable. Personal jewelry exempt (majority Hanbali view).',
            tooltip: 'Personal-use jewelry EXEMPT (majority view). Investment metals zakatable.',
        },

        crypto: {
            currency_rate: 1.0,
            trading_rate: 1.0,
            staking: {
                principal_rate: 1.0,
                rewards_rate: 1.0,
                vested_only: true,
            },
            description: 'Cryptocurrency is fully zakatable at market value, classified as either currency or trade goods.',
            scholarly_basis: "We found no published ruling of the school on the Zakat of cryptocurrency. Counting it at market value, as currency or as trade goods, is ZakatFlow's reading.",
            tooltip: 'Crypto fully zakatable.',
        },

        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 1.0,
                treatment: 'market_value',
                description: '100% of market value is zakatable.',
                scholarly_basis: "Trade goods are zakatable (Al-Mughni 3/58-61, as cited at dorar.net/feqhia/2178 and 2180). Classical books don't mention shares. Some modern scholars, such as Abu Zahra and Khallaf, count them as trade goods (https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, p. 76). Applying that to the Hanbali school is ZakatFlow's reading.",
            },
            reits_rate: 1.0,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividends zakatable.',
            },
            description: 'All investments at full market value.',
            scholarly_basis: "Trade goods are valued at their market price when Zakat is due, not at what they cost (Al-Mawsu'a al-Fiqhiyya 23/275, as cited at dorar.net/feqhia/2194).",
            tooltip: '100% of market value is zakatable.',
        },

        retirement: {
            zakatability: 'net_accessible',
            pension_vested_rate: 1.0,
            penalty_rate: 0.10,
            tax_rate_source: 'user_input',
            roth_contributions_rate: 1.0,
            roth_earnings_follow_traditional: true,
            distributions_always_zakatable: true,
            description: 'Net accessible: balance minus taxes and penalties.',
            scholarly_basis: "ZakatFlow's reading. We found no published ruling of the school on retirement accounts. The reading rests on the idea that Zakat needs real authority over the wealth, which penalties and taxes limit.",
            tooltip: 'Net accessible: balance minus taxes and penalties.',
        },

        real_estate: {
            primary_residence: { zakatable: false, description: 'Exempt. Personal-use assets (hawā\'ij aṣliyya) are not zakatable by consensus.' },
            rental_property: { zakatable: false, income_zakatable: true, description: 'Property value exempt (exploited asset). Rental income zakatable at standard 2.5% rate.' },
            for_sale: { zakatable: true, rate: 1.0, description: 'Trade goods (\'urūḍ al-tijāra) at full market value.' },
            land_banking: { zakatable: true, rate: 1.0, description: 'Trade goods by intent (niyyat al-tijāra).' },
            description: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
            tooltip: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
        },

        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
            scholarly_basis: "Zakat is due on goods for sale, cash and debts that can be collected (dorar.net/feqhia/2200, citing Al-Furu' 4/193 and Al-Mughni 3/58). Equipment that is used and not sold is not trade goods.",
            tooltip: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
        },

        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            bad_debt_past_years: true,
            description: 'Good debts (on a solvent, acknowledging debtor) are fully zakatable. Bad debts are not zakatable until actually recovered. Zakat is then due for every year the debt was owed.',
            scholarly_basis: "A debt owed by someone who is able and willing to pay is zakatable every year (Al-Mughni 3/70-71 and Al-Furu' 3/450, as cited at dorar.net/feqhia/2111). A debt on an insolvent or denying debtor: two narrations from Imam Ahmad. Al-Mardawi in Al-Insaf calls Zakat for the past years the correct view of the school (quoted in Al-Zawa'id 'ala Zad al-Mustaqni', p. 209, https://shamela.ws/book/808/213). The other is that nothing is due, which Ibn Taymiyyah chose. Some modern scholars, such as Ibn 'Uthaymin, hold that one year is due (https://islamqa.info/en/answers/125854).",
            tooltip: 'Good debts zakatable. Bad debts upon recovery, for every year they were owed.',
        },

        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Revocable trusts: grantor retains ownership (milk tām), fully zakatable. Irrevocable trusts: zakatable if the beneficiary has actual access and ability to dispose of the assets.',
            tooltip: 'Trusts are look-through entities. Zakat on underlying assets if ownership/access exists.',
        },
    },

    liabilities: {
        method: 'full_deduction',
        commercial_debt: 'fully_deductible',
        personal_debt: {
            deductible: true,
            types: {
                housing: '12_months',
                student_loans: 'full',
                credit_cards: 'full',
                living_expenses: 'current_due',
                insurance: 'full',
                unpaid_bills: 'full',
                taxes: 'full',
            },
            description: 'Full deduction: all debts offset zakatable wealth (similar to Hanafi). Long-term loans deduct the next 12 monthly payments. Living expenses deduct one month, because money kept for later needs is still zakatable.',
            scholarly_basis: "Debt prevents Zakat in the school (Al-Insaf 3/24, as cited at https://journals.ekb.eg/article_295999_6af7f40aaecdc4009939df77908d183e.pdf). The school itself does not separate deferred debt from debt due now (Al-Samarri, Al-Mustaw'ib 3/197, as cited at alukah.net/sharia/0/70375). Deducting only the coming year of a long-term loan is a contemporary limit: Al-Ghufaili, Nawazil al-Zakat, pp. 72-75, deducts the yearly installment and not the later ones (summary at saaid.org/twitter/205.htm). Future living costs are not a debt: Ibn Baz holds that wealth saved to marry, build a home or for other purposes is subject to Zakat (Majmu' al-Fatawa 14/130, islamqa.info/en/answers/93251).",
        },
        description: 'Hanbali: full debt deduction, similar to Hanafi position. Long-term loans deduct the next 12 monthly payments, and living expenses deduct one month.',
        tooltip: 'Full deduction: all debts offset zakatable wealth (similar to Hanafi).',
    },
};
