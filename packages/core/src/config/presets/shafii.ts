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
// SHAFI'I CLASSICAL Configuration
// =============================================================================
//
// OVERVIEW:
//   The classical Shafi'i position as codified by Imam Al-Nawawi in Al-Majmu'
//   and Al-Shirazi in Al-Muhadhdhab. The Shafi'i school has the most distinctive
//   liability position: debts do NOT reduce Zakat liability at all.
//
// KEY DISTINGUISHING FEATURES:
//   - Jewelry: EXEMPT (personal adornment not zakatable — majority view)
//   - Debt: NO deduction whatsoever (debts do not prevent Zakat obligation)
//   - Retirement: Full vested balance
//   - Investments: 100% market value
//   - Nisab: Some Shafi'i scholars prefer gold standard (higher threshold)
//
// =============================================================================

export const SHAFII_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'shafii-standard',
        name: "Shafi'i",
        version: '1.0.0',
        zmcs_version: '1.0.0',
        author: 'ZakatFlow Official',
        description: "Classical Shafi'i: jewelry exempt, NO debt deduction, full vested retirement balance, 100% investments.",
        ui_label: "Shafi'i",
        tier: 'official',
        tooltip: "Classical Shafi'i: jewelry exempt, NO debt deduction, full vested retirement balance, 100% investments.",
        reference: {
            authority: "Al-Nawawi (Al-Majmu' Sharh al-Muhadhdhab), Al-Shirazi (Al-Muhadhdhab fi Fiqh al-Imam al-Shafi'i)",
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'gold',
            gold_grams: 85.0,
            silver_grams: 595.0,
            description: "Shafi'i scholars often prefer the gold standard (higher threshold), though silver is also accepted.",
            tooltip: "Shafi'i scholars often prefer the gold standard (higher threshold), though silver is also accepted.",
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
            scholarly_basis: 'Quran 9:34-35 establishes the obligation on gold and silver. Cash is the modern equivalent of gold and silver coinage (thaman). Consensus (ijma\') of all four schools that currency holdings are zakatable.',
            tooltip: 'All cash holdings fully zakatable.',
        },

        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: false,
                rate: 1.0,
                conditions: ['personal_use'],
                description: "Personal-use jewelry is EXEMPT from Zakat. Only gold/silver kept for trading or hoarding is zakatable.",
                scholarly_basis: "No Zakat is due on permitted jewelry that is worn, in the more accepted view of the school: Al-Majmu' 6/35 and Al-Hawi 3/272, as cited at dorar.net/feqhia/2134. Al-Majmu' 6/32 also reports a view of Al-Shafi'i that it is due. Reports say that Aisha did not pay it on the jewelry of the girls in her care. If the jewelry is more than is customary, Zakat is due on all of it (https://seekersguidance.org/answers/shafii-fiqh/must-women-pay-zakat-on-their-gold-jewelry/).",
            },
            description: 'Investment metals zakatable. Personal jewelry exempt (permissible use).',
            tooltip: 'Personal-use jewelry is EXEMPT from Zakat. Investment metals zakatable.',
        },

        crypto: {
            currency_rate: 1.0,
            trading_rate: 1.0,
            staking: {
                principal_rate: 1.0,
                rewards_rate: 1.0,
                vested_only: true,
            },
            description: 'Crypto fully zakatable as a store of value analogous to currency or trade goods.',
            scholarly_basis: "We found no published ruling of the school on the Zakat of cryptocurrency. Counting it at market value, as currency or as trade goods, is ZakatFlow's reading.",
            tooltip: 'Crypto fully zakatable as currency equivalent or trade goods.',
        },

        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 1.0,
                treatment: 'market_value',
                description: '100% of market value is zakatable. Stocks are viewed as trade goods.',
                scholarly_basis: "Trade goods are zakatable at 2.5% of their value (Al-Majmu' 6/68, as cited at dorar.net/feqhia/2200). Classical books don't mention shares. Some modern scholars, such as Abu Zahra and Khallaf, count them as trade goods (https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, p. 76). Applying that to the Shafi'i school is ZakatFlow's reading.",
            },
            reits_rate: 1.0,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividends zakatable.',
            },
            description: 'All investments at full market value.',
            scholarly_basis: "Trade goods are valued at their market price when Zakat is due, not at what they cost (Al-Mawsu'a al-Fiqhiyya 23/275, as cited at dorar.net/feqhia/2194).",
            tooltip: '100% of market value is zakatable. Stocks are viewed as trade goods.',
        },

        retirement: {
            zakatability: 'full',
            pension_vested_rate: 1.0,
            roth_contributions_rate: 1.0,
            roth_earnings_follow_traditional: true,
            distributions_always_zakatable: true,
            description: 'The full vested balance is zakatable at any age. Taxes and early withdrawal penalties are not deducted.',
            scholarly_basis: "A SeekersGuidance answer that cites Al-Nawawi's Minhaj says that Zakat is due on the total in the fund, and that penalties or taxes are deducted only for an early withdrawal or cancellation (https://seekersguidance.org/answers/zakat/should-i-pay-zakat-on-a-401k-retirement-plan/).",
            tooltip: 'The full vested balance is zakatable at any age. Taxes and penalties are not deducted.',
        },

        real_estate: {
            primary_residence: { zakatable: false, description: 'Exempt. Personal-use assets (hawā\'ij aṣliyya) are not zakatable by consensus.' },
            rental_property: { zakatable: false, income_zakatable: true, description: 'Property value exempt (exploited asset — al-māl al-mustaghall). Rental income zakatable at standard 2.5% rate.' },
            for_sale: { zakatable: true, rate: 1.0, description: 'Trade goods (\'urūḍ al-tijāra) at full market value.' },
            land_banking: { zakatable: true, rate: 1.0, description: 'Trade goods by intent (niyyat al-tijāra).' },
            description: 'Personal property exempt. Rental income zakatable at 2.5%. Trade property at full value.',
            tooltip: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
        },

        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
            scholarly_basis: "Zakat is due on goods for sale, cash and debts that can be collected (dorar.net/feqhia/2200, citing Al-Majmu' 6/68). Equipment that is used and not sold is not trade goods.",
            tooltip: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
        },

        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            bad_debt_past_years: true,
            description: 'Good debts (dayn on a solvent, acknowledging debtor) are fully zakatable. Bad debts (doubtful recovery) are not zakatable until actually recovered. Zakat is then due for every year the debt was owed.',
            scholarly_basis: 'A debt owed by someone who is able and willing to pay is zakatable every year (Tuhfat al-Muhtaj 3/335 and Nihayat al-Muhtaj 3/131, as cited at dorar.net/feqhia/2111). For one that is not expected back, Zakat waits until it is repaid and is then due for every past year, in the stronger view of the school (https://seekersguidance.org/answers/shafii-fiqh/is-zakat-obligatory-on-debts-that-are-not-expected-to-be-repaid/). Each year counts what is left after the Zakat of the year before.',
            tooltip: 'Good debts zakatable. Bad debts upon recovery, for every year they were owed.',
        },

        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Revocable trusts: grantor retains ownership (milk tām), fully zakatable. Irrevocable trusts: zakatable if the beneficiary has actual access and the ability to dispose (qudrah \'ala al-taṣarruf).',
            tooltip: 'Trusts are look-through entities. Zakat on underlying assets if ownership/access exists.',
        },
    },

    liabilities: {
        method: 'no_deduction',
        commercial_debt: 'none',
        personal_debt: {
            deductible: false,
            types: {
                housing: 'none',
                student_loans: 'none',
                credit_cards: 'none',
                living_expenses: 'none',
                insurance: 'none',
                unpaid_bills: 'none',
                taxes: 'none',
            },
            description: "NO debt deduction. Debts do not reduce Zakat liability in Shafi'i fiqh.",
            scholarly_basis: "Debt does not prevent Zakat, in the more apparent view of the school (Tuhfat al-Muhtaj 3/337, as cited by Egypt's Dar al-Ifta, https://www.dar-alifta.org/ar/fatwa/details/15928). The reason is that Zakat is attached to the wealth itself, not to what its owner owes.",
        },
        description: "Shafi'i: No debt deduction. Zakat obligation exists independently of the owner's debt situation.",
        tooltip: "NO debt deduction. Zakat obligation exists independently of the owner's debt situation.",
    },
};
