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
// HANAFI CLASSICAL Configuration
// =============================================================================
//
// OVERVIEW:
//   The classical Hanafi position on Zakat as derived from Imam Abu Hanifa,
//   Abu Yusuf, Muhammad al-Shaybani, and codified in Al-Hidaya, Badai' al-Sanai',
//   and Al-Mabsut. This represents the mainstream Hanafi opinion applied to
//   modern financial instruments.
//
// KEY DISTINGUISHING FEATURES:
//   - Jewelry: Zakatable (gold/silver are inherently monetary — thaman)
//   - Debt: Full deduction (debts reduce strength of ownership)
//   - Living expenses: One month only. Later months are not yet a debt.
//   - Nisab: 87.48g gold or 612.36g silver, heavier than the other schools' 85g and 595g
//   - Retirement: Full vested balance, with no tax or penalty deducted
//   - Investments: 100% market value (trade goods)
//
// DIFFERENCE FROM IMAM TAHIR ANWAR:
//   Both count the full vested retirement balance. They differ in debts: this
//   config takes off 12 months of loan payments, his only this month's.
//
// =============================================================================

export const HANAFI_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'hanafi-standard',
        name: 'Hanafi',
        version: '1.1.0',
        zmcs_version: '1.0.0',
        author: 'ZakatFlow Official',
        description: 'Classical Hanafi: jewelry zakatable, full debt deduction, full vested retirement balance, 100% investments.',
        ui_label: 'Hanafi',
        tier: 'official',
        tooltip: 'Classical Hanafi: jewelry zakatable, full debt deduction, full vested retirement balance, 100% investments.',
        reference: {
            authority: "Al-Kasani (Badai' al-Sanai'), Al-Marghinani (Al-Hidaya), Al-Sarakhsi (Al-Mabsut)",
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'silver',
            // nzf.org.uk/?p=7530 and islamqa.org/?p=2324 (Askimam)
            gold_grams: 87.48,
            silver_grams: 612.36,
            description: 'Hanafi Nisab: 87.48g gold (20 Mithqal) or 612.36g silver (200 Dirhams). Hanafi scholars convert the classical units to slightly heavier modern weights than the 85g and 595g used by other schools.',
            tooltip: 'Hanafi Nisab: 87.48g gold (20 Mithqal) or 612.36g silver (200 Dirhams).',
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'Standard 2.5% (1/40th) for a lunar year. Solar rate adjusted to 2.577% for the Gregorian calendar (365.25/354.37 correction).',
            tooltip: 'Standard 2.5% lunar rate. Solar rate adjusted for 365-day year (2.577%).',
        },
    },

    assets: {
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All cash holdings are fully zakatable.',
            scholarly_basis: 'Quran 9:34-35: "Those who hoard gold and silver and do not spend them in the way of Allah — give them tidings of a painful punishment." Hadith in Sahih Muslim (Book of Zakat): The Prophet ﷺ prescribed Zakat on gold and silver. Cash is the modern equivalent of gold and silver coinage (thaman). Consensus (ijma\') of all four schools.',
            tooltip: 'All cash holdings are fully zakatable.',
        },

        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: true,
                rate: 1.0,
                conditions: [],
                description: 'Gold and silver jewelry is zakatable regardless of whether it is worn for adornment.',
                scholarly_basis: "The Hanafi school counts jewelry that is worn: Tabyin al-Haqa'iq 1/277 and Fath al-Qadir 2/215, as cited at dorar.net/feqhia/2134. In Sunan Abu Dawud 1563, the Prophet ﷺ asked a woman whose daughter wore two gold bangles whether she paid Zakat on them. When she said no, he warned her of two bangles of fire. Al-Albani graded it hasan (sunnah.com/abudawud:1563).",
            },
            description: 'All gold and silver is zakatable — investment and personal jewelry alike.',
            tooltip: 'All gold and silver is zakatable — investment and personal jewelry alike.',
        },

        crypto: {
            currency_rate: 1.0,
            trading_rate: 1.0,
            staking: {
                principal_rate: 1.0,
                rewards_rate: 1.0,
                vested_only: true,
            },
            description: 'Crypto classified as trade goods or currency — fully zakatable at market value on the assessment date.',
            scholarly_basis: "We found no published ruling of the school on the Zakat of cryptocurrency. Counting it at market value, as currency or as trade goods, is ZakatFlow's reading. Egypt's Dar al-Ifta forbade trading Bitcoin in January 2018. That ruling is not about Zakat.",
            tooltip: 'Crypto classified as trade goods or currency — fully zakatable.',
        },

        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 1.0,
                treatment: 'market_value',
                description: '100% of market value is zakatable. Stocks are treated as trade goods regardless of intent (active vs passive).',
                scholarly_basis: "Trade goods have the nisab of gold or silver and are counted by their value (Badai' al-Sanai' 2/20, as cited at dorar.net/feqhia/2178). Classical books don't mention shares. Some modern scholars, such as Abu Zahra and Khallaf, count them as trade goods (https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, p. 76). Applying that to the Hanafi school is ZakatFlow's reading.",
            },
            reits_rate: 1.0,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividend income is zakatable.',
            },
            description: 'All investments at full market value. Stocks treated as trade goods.',
            scholarly_basis: "Trade goods are valued at their market price when Zakat is due, not at what they cost (Al-Mawsu'a al-Fiqhiyya 23/275, as cited at dorar.net/feqhia/2194).",
            tooltip: '100% of market value is zakatable. Stocks are treated as trade goods.',
        },

        retirement: {
            zakatability: 'full',
            pension_vested_rate: 1.0,
            roth_contributions_rate: 1.0,
            roth_earnings_follow_traditional: true,
            distributions_always_zakatable: true,
            description: 'The full vested balance is zakatable at any age. Taxes and early withdrawal penalties are not deducted.',
            scholarly_basis: "SeekersGuidance (2013) says that Zakat is due on the total in the fund, and that penalties or taxes are deducted only for an early withdrawal or cancellation (https://seekersguidance.org/uncategorized/zakat-on-401kretirement-plans/). An answer approved by Mufti Ebrahim Desai counts the full vested balance, before penalties and taxes (https://islamqa.org/hanafi/askimam/81435/how-do-i-pay-zakat-on-my-401k-plan/).",
            tooltip: 'The full vested balance is zakatable at any age. Taxes and penalties are not deducted.',
        },

        real_estate: {
            primary_residence: { zakatable: false, description: 'Exempt. Unanimous consensus — personal-use assets (hawā\'ij asliyya) are not zakatable.' },
            rental_property: { zakatable: false, income_zakatable: true, description: 'Property value exempt (exploited asset). Rental income zakatable at standard 2.5% rate once received.' },
            for_sale: { zakatable: true, rate: 1.0, description: 'Trade goods (\'urūḍ al-tijāra) — full market value zakatable.' },
            land_banking: { zakatable: true, rate: 1.0, description: 'Held for appreciation — trade goods by intent (niyyat al-tijāra).' },
            description: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
            tooltip: 'Personal property exempt. Rental income zakatable. Trade property at full value.',
        },

        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Cash, receivables, and inventory are fully zakatable. Fixed assets (machinery, buildings) are exempt.',
            scholarly_basis: "Zakat is due on goods for sale, cash and debts that can be collected (dorar.net/feqhia/2200, citing Al-'Ayni, Al-Binaya 3/386). Equipment that is used and not sold is not trade goods.",
            tooltip: 'Cash, receivables, and inventory are fully zakatable. Fixed assets (machinery, buildings) are exempt.',
        },

        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            description: 'Good debts (dayn qawī — owed by a willing, solvent debtor) are fully zakatable. Bad debts (dayn ḍa\'īf) are not zakatable until actually recovered.',
            scholarly_basis: "A debt owed by someone who is able and willing to pay is zakatable every year (Al-Bahr al-Ra'iq 2/223). For a debt that is not expected back, nothing is due for the past years, and a new year starts when it is received (Al-Bahr al-Ra'iq 2/223 and Fath al-Qadir 2/167). Both as cited at dorar.net/feqhia/2111. The school divides debts into strong, medium and weak. ZakatFlow only asks whether the debt is expected back.",
            tooltip: 'Good debts zakatable. Bad debts upon recovery only.',
        },

        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Revocable trusts: grantor retains ownership (milk tām), so assets are fully zakatable. Irrevocable trusts: zakatable if the beneficiary has actual access and control.',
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
            description: 'Full deduction: all debts reduce zakatable wealth. "Debt weakens ownership" (al-dayn yunqiṣ al-milk). Long-term loans deduct the next 12 monthly payments. Living expenses deduct one month, because later months are not yet owed.',
            scholarly_basis: 'Someone whose debts cover their wealth owes no Zakat (Al-Hidaya 1/95, as cited by Egypt\'s Dar al-Ifta, https://www.dar-alifta.org/ar/fatwa/details/15928; see also Badai\' al-Sanai\' 2/6). This is about debts to people, not vows or expiations. Living expenses: known upcoming expenses may be deducted for the next month, "yet not beyond that", while a long-term debt may deduct a lunar year of payments (Ustadh Tabraze Azam, SeekersGuidance, 2017).',
        },
        description: 'Hanafi: debts are a full offset against zakatable wealth. Long-term loans deduct the next 12 monthly payments, and living expenses deduct one month.',
        tooltip: 'Full deduction: all debts reduce zakatable wealth. "Debt weakens ownership".',
    },
};
