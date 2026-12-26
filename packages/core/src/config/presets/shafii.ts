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
        version: '1.2.0',
        zmcs_version: '1.3.0',
        author: 'ZakatFlow Official',
        description: "Classical Shafi'i: jewelry exempt, NO debt deduction, full vested retirement balance, 100% investments.",
        ui_label: "Shafi'i",
        ui_summary: 'Debts are not taken off. Jewelry is left out.',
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
            year_rule: 'continuous', // ZAKAT_JURISPRUDENCE.md, section 2.3
            description: "Shafi'i scholars often prefer the gold standard (higher threshold), though silver is also accepted.",
            tooltip: "Shafi'i scholars often prefer the gold standard (higher threshold), though silver is also accepted.",
            guidance: {
                why: 'Scholars of the school often prefer the gold standard for cash and mixed wealth. Silver is accepted too, and you can switch to it in Settings.',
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
            scholarly_basis: 'Quran 9:34-35 establishes the obligation on gold and silver. Cash is the modern equivalent of gold and silver coinage (thaman). Consensus (ijma\') of all four schools that currency holdings are zakatable.',
            tooltip: 'All cash holdings fully zakatable.',
            guidance: {
                why: 'Money does today what gold and silver coins did, and scholars agree that Zakat is due on those.',
                sources: [
                    { title: 'Quran 9:34-35' },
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
                description: "Personal-use jewelry is EXEMPT from Zakat. Only gold/silver kept for trading or hoarding is zakatable.",
                scholarly_basis: "No Zakat is due on permitted jewelry that is worn, in the more accepted view of the school: Al-Majmu' 6/35 and Al-Hawi 3/272, as cited at dorar.net/feqhia/2134. Al-Majmu' 6/32 also reports a view of Al-Shafi'i that it is due. Reports say that Aisha did not pay it on the jewelry of the girls in her care. If the jewelry is more than is customary, Zakat is due on all of it (https://seekersguidance.org/answers/shafii-fiqh/must-women-pay-zakat-on-their-gold-jewelry/).",
            },
            description: 'Investment metals zakatable. Personal jewelry exempt (permissible use).',
            tooltip: 'Personal-use jewelry is EXEMPT from Zakat. Investment metals zakatable.',
            guidance: {
                why: 'Jewelry that you wear is a personal belonging, like clothes. Companions of the Prophet did not pay Zakat on it. More than is customary, or jewelry kept as savings, does count.',
                sources: [
                    { title: "Al-Nawawi, Al-Majmu' 6/35, as cited by Dorar", url: 'https://dorar.net/feqhia/2134' },
                    { title: 'SeekersGuidance, Must Women Pay Zakat on Their Gold Jewelry?', url: 'https://seekersguidance.org/answers/shafii-fiqh/must-women-pay-zakat-on-their-gold-jewelry/' },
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
            description: 'Crypto fully zakatable as a store of value analogous to currency or trade goods.',
            scholarly_basis: "We found no published ruling of the school on the Zakat of cryptocurrency. Counting it at market value, as currency or as trade goods, is ZakatFlow's reading.",
            tooltip: 'Crypto fully zakatable as currency equivalent or trade goods.',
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
            guidance: {
                why: 'Shares are trade goods, so they count at their market price on your Zakat date, not at what you paid.',
                basis: 'our_reading',
            },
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
            guidance: {
                why: "The money is legally yours even while it is hard to reach. Taxes and penalties are due only if you take it out early, so they don't lower what you own today.",
                sources: [
                    { title: 'SeekersGuidance, Should I pay Zakat on a 401(k) retirement plan?', url: 'https://seekersguidance.org/answers/zakat/should-i-pay-zakat-on-a-401k-retirement-plan/' },
                ],
                basis: 'published',
            },
        },

        education_savings: {
            zakatability: 'net_accessible',
            description: 'Count what you could withdraw from a 529 plan today, after penalties, taxes and fees.',
            scholarly_basis: "ZakatFlow's reading. We found no Shafi'i ruling on 529 plans, so this follows AMJA fatwa 82415.",
            reference: {
                authority: 'AMJA fatwa 82415',
                url: 'https://www.amjaonline.org/fatwa/en/82415/college-savings-plan-and-zakat',
            },
        },

        real_estate: {
            primary_residence: { zakatable: false, description: 'Exempt. Personal-use assets (hawā\'ij aṣliyya) are not zakatable by consensus.' },
            rental_property: { zakatable: false, income_zakatable: true, description: 'Property value exempt (exploited asset — al-māl al-mustaghall). Rental income zakatable at standard 2.5% rate.' },
            for_sale: { zakatable: true, rate: 1.0, description: 'Trade goods (\'urūḍ al-tijāra) at full market value.' },
            land_banking: { zakatable: true, rate: 1.0, description: 'Trade goods by intent (niyyat al-tijāra).' },
            description: 'Personal property exempt. Rental income zakatable at 2.5%. Trade property at full value.',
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
            scholarly_basis: "Zakat is due on goods for sale, cash and debts that can be collected (dorar.net/feqhia/2200, citing Al-Majmu' 6/68). Equipment that is used and not sold is not trade goods.",
            tooltip: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
            guidance: {
                why: 'Zakat is due on wealth that grows, such as goods for sale. Equipment is not for sale, so it is left out.',
                sources: [
                    { title: "Al-Nawawi, Al-Majmu' 6/68, as cited by Dorar", url: 'https://dorar.net/feqhia/2200' },
                ],
                basis: 'published',
            },
        },

        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            bad_debt_past_years: true,
            description: 'Good debts (dayn on a solvent, acknowledging debtor) are fully zakatable. Bad debts (doubtful recovery) are not zakatable until actually recovered. Zakat is then due for every year the debt was owed.',
            scholarly_basis: 'A debt owed by someone who is able and willing to pay is zakatable every year (Tuhfat al-Muhtaj 3/335 and Nihayat al-Muhtaj 3/131, as cited at dorar.net/feqhia/2111). For one that is not expected back, Zakat waits until it is repaid and is then due for every past year, in the stronger view of the school (https://seekersguidance.org/answers/shafii-fiqh/is-zakat-obligatory-on-debts-that-are-not-expected-to-be-repaid/). Each year counts what is left after the Zakat of the year before.',
            tooltip: 'Good debts zakatable. Bad debts upon recovery, for every year they were owed.',
            guidance: {
                why: 'A loan that will be repaid is as good as money you hold. A doubtful one waits until it is repaid. The stronger view in the school is that Zakat is then due for every year it was owed, each year on what is left after the Zakat of the year before.',
                sources: [
                    { title: 'SeekersGuidance, Zakat on Debts Not Expected to Be Repaid', url: 'https://seekersguidance.org/answers/shafii-fiqh/is-zakat-obligatory-on-debts-that-are-not-expected-to-be-repaid/' },
                    { title: 'Ibn Hajar al-Haytami, Tuhfat al-Muhtaj 3/335, as cited by Dorar', url: 'https://dorar.net/feqhia/2111' },
                ],
                basis: 'published',
            },
        },

        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Revocable trusts: grantor retains ownership (milk tām), fully zakatable. Irrevocable trusts: zakatable if the beneficiary has actual access and the ability to dispose (qudrah \'ala al-taṣarruf).',
            tooltip: 'Trusts are look-through entities. Zakat on underlying assets if ownership/access exists.',
            guidance: {
                why: 'Zakat follows ownership. Money in a trust is yours to count if you can still take it out, and not if you have given up control of it.',
                basis: 'our_reading',
            },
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
        guidance: {
            why: "Zakat is a right of the poor in the wealth itself. What you owe to someone else doesn't change that right.",
            sources: [
                { title: 'Ibn Hajar al-Haytami, Tuhfat al-Muhtaj 3/337, as cited by Dar al-Ifta', url: 'https://www.dar-alifta.org/ar/fatwa/details/15928' },
            ],
            basis: 'published',
        },
    },
};
