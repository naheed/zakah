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
        version: '1.2.1',
        zmcs_version: '1.3.0',
        author: 'ZakatFlow Official',
        description: 'Classical Hanbali: jewelry exempt, full debt deduction, net accessible retirement, 100% investments.',
        ui_label: 'Hanbali',
        ui_summary: '12 months of mortgage and student loan payments are taken off. Jewelry is left out.',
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
            year_rule: 'continuous', // ZAKAT_JURISPRUDENCE.md, section 2.3
            description: 'Hanbali standard: silver threshold (200 Dirhams = 595g).',
            tooltip: 'Hanbali standard: silver threshold (200 Dirhams = 595g).',
            guidance: {
                why: 'The silver standard is lower, so it is the safer choice for making sure that Zakat is paid.',
                basis: 'our_reading',
            },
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
            scholarly_basis: 'Quran 9:34-35 establishes the obligation on gold and silver. Cash is the modern equivalent of gold and silver coinage (thaman). Ibn Qudama in Al-Mughni: Zakat is due on all gold and silver currency that reaches Nisab and completes the Hawl. Consensus (ijma\') of all four schools.',
            tooltip: 'All cash holdings fully zakatable.',
            guidance: {
                why: 'Money does today what gold and silver coins did, and scholars agree that Zakat is due on those.',
                sources: [
                    { title: 'Quran 9:34-35' },
                    { title: 'Ibn Qudama, Al-Mughni' },
                ],
                basis: 'published',
            },
        },

        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: false,
                rate: 1.0,
                conditions: ['personal_use'],
                description: 'Personal-use jewelry EXEMPT. Follows the majority scholarly view.',
                scholarly_basis: "Ibn Qudama in Al-Mughni: \"There is no Zakat on jewelry that is used for permissible adornment (ḥulī mubāḥ).\" This is the position of the majority of the Companions and scholars, including 'A'ishah, Ibn 'Umar, Jābir, Anas, and Asma' bint Abi Bakr. Al-Mardawi in Al-Insaf confirms this as the mu'tamad (relied-upon) position of the Hanbali school. Jewelry kept for hoarding, savings, or trade is zakatable.",
            },
            description: 'Investment metals zakatable. Personal jewelry exempt (majority Hanbali view).',
            tooltip: 'Personal-use jewelry EXEMPT (majority view). Investment metals zakatable.',
            guidance: {
                why: 'Jewelry for permitted use is a personal belonging, and most of the Companions did not pay Zakat on it. Jewelry kept as savings or to sell does count.',
                sources: [
                    { title: 'Ibn Qudama, Al-Mughni' },
                ],
                basis: 'published',
            },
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
            scholarly_basis: 'Contemporary Hanbali scholars apply qiyās to classify cryptocurrency. Ibn Taymiyyah\'s expansive view on thamaniyya (monetary nature) — that any widely accepted medium of exchange can carry the ruling of currency — supports treating crypto as zakatable. The Saudi-based Permanent Committee (al-Lajna al-Dā\'ima) approach of applying Zakat to all forms of productive wealth further supports this classification.',
            tooltip: 'Crypto fully zakatable.',
            guidance: {
                why: "People accept it in payment and trade it, so it counts like money or like goods for sale. Either way it counts at today's value.",
                basis: 'our_reading',
            },
        },

        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 1.0,
                treatment: 'market_value',
                description: '100% of market value is zakatable.',
                scholarly_basis: "Ibn Qudama in Al-Mughni: trade goods (\'urūḍ al-tijāra) are valued at market price on the assessment date. Stocks represent ownership in company assets and are classified as trade goods. The market price is the authoritative valuation.",
            },
            reits_rate: 1.0,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividends zakatable.',
            },
            description: 'All investments at full market value.',
            scholarly_basis: "Hanbali fiqh: stocks are trade goods (\'urūḍ al-tijāra). Ibn Qudama: \"Trade goods are valued at their market price on the day the Hawl is complete.\" Al-Mardawi confirms this in Al-Insaf.",
            tooltip: '100% of market value is zakatable.',
            guidance: {
                why: 'Shares are trade goods, so they count at their market price on the day your Zakat year ends.',
                sources: [
                    { title: 'Ibn Qudama, Al-Mughni' },
                ],
                basis: 'published',
            },
        },

        retirement: {
            zakatability: 'net_accessible',
            pension_vested_rate: 1.0,
            penalty_rate: 0.10,
            penalty_free_age: 59.5,
            separation_age: 55,
            tax_rate_source: 'user_input',
            roth_contributions_rate: 1.0,
            roth_earnings_follow_traditional: true,
            roth_earnings_tax_free_age: 59.5,
            distributions_always_zakatable: true,
            description: 'Net accessible: balance minus taxes and penalties.',
            scholarly_basis: "Contemporary Hanbali application of milk tām (complete ownership). Ibn Qudama in Al-Mughni establishes that Zakat requires the owner to have actual authority (taṣarruf) over the wealth. Retirement funds subject to withdrawal penalties lack full authority — the net accessible amount after deducting penalties and taxes represents the owner's true claim. This aligns with the Hanbali principle that Zakat is due on wealth over which the owner has tamakkun (established ability to use).",
            tooltip: 'Net accessible: balance minus taxes and penalties.',
            guidance: {
                why: 'Zakat needs real authority over the wealth. Tax and penalties limit that authority, so they are taken off first.',
                sources: [
                    { title: 'Ibn Qudama, Al-Mughni' },
                ],
                basis: 'published',
            },
        },

        real_estate: {
            primary_residence: { zakatable: false, description: 'Exempt. Personal-use assets (hawā\'ij aṣliyya) are not zakatable by consensus.' },
            rental_property: { zakatable: false, income_zakatable: true, description: 'Property value exempt (exploited asset). Rental income zakatable at standard 2.5% rate.' },
            for_sale: { zakatable: true, rate: 1.0, description: 'Trade goods (\'urūḍ al-tijāra) at full market value.' },
            land_banking: { zakatable: true, rate: 1.0, description: 'Trade goods by intent (niyyat al-tijāra).' },
            description: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
            tooltip: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
            guidance: {
                why: "A rental property is there to earn, not to be sold, so its rent counts and its value doesn't. Property bought to sell is trade goods.",
                basis: 'our_reading',
            },
        },

        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
            scholarly_basis: "Ibn Qudama in Al-Mughni: trade goods (\'urūḍ al-tijāra) including inventory and receivables are zakatable at market value. Fixed assets used in production are exempt as they are tools of the trade (ālāt al-ḥirfa), not items intended for sale.",
            tooltip: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
            guidance: {
                why: 'Goods for sale count at their market price. Equipment is a tool of the trade, not something to sell.',
                sources: [
                    { title: 'Ibn Qudama, Al-Mughni' },
                ],
                basis: 'published',
            },
        },

        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            bad_debt_past_years: true,
            description: 'Good debts (on a solvent, acknowledging debtor) are fully zakatable. Bad debts are not zakatable until actually recovered. Zakat is then due for every year the debt was owed.',
            scholarly_basis: "Ibn Qudama in Al-Mughni: debts owed to you are classified by the debtor's condition. A debt on a solvent, acknowledging debtor (mūsir mu'tarif) is zakatable — the owner pays Zakat annually. A debt on an insolvent or denying debtor: two narrations from Imam Ahmad. Al-Mardawi in Al-Insaf calls Zakat for the past years the correct view of the school (quoted in Al-Zawa'id 'ala Zad al-Mustaqni', p. 209, https://shamela.ws/book/808/213). The other is that nothing is due, which Ibn Taymiyyah chose. Some modern scholars, such as Ibn 'Uthaymin, hold that one year is due (https://islamqa.info/en/answers/125854).",
            tooltip: 'Good debts zakatable. Bad debts upon recovery, for every year they were owed.',
            guidance: {
                why: 'A loan that will be repaid is as good as money you hold. For a doubtful one that is repaid, two views are reported from Imam Ahmad: nothing for the past years, or Zakat for all of them. This calculator follows the second, the correct view of the school in Al-Insaf. Each year counts what is left after the Zakat of the year before.',
                sources: [
                    { title: "Al-Mardawi, Al-Insaf, as quoted in Al-Zawa'id, p. 209", url: 'https://shamela.ws/book/808/213' },
                    { title: 'Ibn Qudama, Al-Mughni' },
                ],
                basis: 'published',
            },
        },

        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Revocable trusts: grantor retains ownership (milk tām), fully zakatable. Irrevocable trusts: zakatable if the beneficiary has actual access and ability to dispose of the assets.',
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
                housing: '12_months',
                student_loans: 'full',
                credit_cards: 'full',
                living_expenses: 'current_due',
                insurance: 'full',
                unpaid_bills: 'full',
                taxes: 'full',
            },
            description: 'Full deduction: all debts offset zakatable wealth (similar to Hanafi). Long-term loans deduct the next 12 monthly payments. Living expenses deduct one month, because money kept for later needs is still zakatable.',
            scholarly_basis: "Hanbali Position (Ibn Qudama, Al-Mughni): Debts prevent Zakat obligation because they negate ownership (milk). \"There is no Zakat on wealth that is practically owned by another (via debt).\" Ibn Taymiyyah in Majmu' al-Fatawa concurs: \"Debt reduces the zakatable estate because the debtor is not truly wealthy (ghanī) in respect of what he owes.\" This applies to all categories of personal debt — the debt is deducted before assessing whether the remaining wealth reaches Nisab. The school itself does not separate deferred debt from debt due now (Al-Samarri, Al-Mustaw'ib 3/197, as cited at alukah.net/sharia/0/70375). Deducting only the coming year of a long-term loan is a contemporary limit: Al-Ghufaili, Nawazil al-Zakat, pp. 72-75, deducts the yearly installment and not the later ones (summary at saaid.org/twitter/205.htm). Future living costs are not a debt: Ibn Baz holds that wealth saved to marry, build a home or for other purposes is subject to Zakat (Majmu' al-Fatawa 14/130, islamqa.info/en/answers/93251).",
        },
        description: 'Hanbali: full debt deduction, similar to Hanafi position. Long-term loans deduct the next 12 monthly payments, and living expenses deduct one month.',
        tooltip: 'Full deduction: all debts offset zakatable wealth (similar to Hanafi).',
        guidance: {
            why: "What you owe belongs to someone else, so it isn't fully your wealth.",
            sources: [
                { title: 'Ibn Qudama, Al-Mughni' },
            ],
            basis: 'published',
        },
    },
};
