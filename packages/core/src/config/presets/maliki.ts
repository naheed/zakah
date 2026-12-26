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
// MALIKI CLASSICAL Configuration
// =============================================================================
//
// OVERVIEW:
//   The classical Maliki position as codified in Mukhtasar Khalil, Sharh Al-Dardir,
//   and Al-Mudawwana of Imam Malik. The Maliki school has a distinctive "limited
//   debt deduction" approach and distinguishes between active traders (Mudir) and
//   long-term holders (Muhtakir).
//
// KEY DISTINGUISHING FEATURES:
//   - Jewelry: EXEMPT (personal adornment — majority view)
//   - Debt: 12-month rule (only debts due within the coming year deductible)
//   - Commercial debt: Deductible only from business assets (ring-fenced)
//   - Retirement: Net accessible
//   - Investments: 100% market value (though Maliki Mudir/Muhtakir distinction
//     exists for business traders, we apply 100% for modern stock markets)
//
// =============================================================================

export const MALIKI_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'maliki-standard',
        name: 'Maliki',
        version: '1.1.0',
        zmcs_version: '1.0.0',
        author: 'ZakatFlow Official',
        description: 'Classical Maliki: jewelry exempt, 12-month debt deduction, commercial debt ring-fenced to business assets, 100% investments.',
        ui_label: 'Maliki',
        tier: 'official',
        tooltip: 'Classical Maliki: jewelry exempt, 12-month debt deduction, commercial debt ring-fenced.',
        reference: {
            authority: "Imam Malik (Al-Mudawwana), Khalil ibn Ishaq (Mukhtasar Khalil), Al-Dardir (Al-Sharh al-Kabir)",
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'gold',
            gold_grams: 85.0,
            silver_grams: 595.0,
            description: 'Maliki scholars commonly reference the gold standard.',
            tooltip: 'Maliki scholars commonly reference the gold standard.',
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
                description: 'Personal-use jewelry EXEMPT. Jewelry for trading or hoarding is zakatable.',
                scholarly_basis: "No Zakat is due on jewelry that is kept to be worn: Al-Muwatta', book 17, no. 11 (sunnah.com/malik/17), and Al-Mudawwana 1/305, as cited at dorar.net/feqhia/2134. Bullion, and jewelry kept for any other purpose, is zakatable.",
            },
            description: 'Investment metals zakatable. Personal jewelry exempt.',
            tooltip: 'Personal-use jewelry EXEMPT. Jewelry for trading or hoarding is zakatable.',
        },

        crypto: {
            currency_rate: 1.0,
            trading_rate: 1.0,
            staking: {
                principal_rate: 1.0,
                rewards_rate: 1.0,
                vested_only: true,
            },
            description: 'Cryptocurrency is fully zakatable as a store of value with monetary characteristics (thamaniyya).',
            scholarly_basis: "We found no published ruling of the school on the Zakat of cryptocurrency. Counting it at market value, as currency or as trade goods, is ZakatFlow's reading.",
            tooltip: 'Crypto fully zakatable as a store of value.',
        },

        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 1.0,
                treatment: 'market_value',
                description: '100% of market value is zakatable. For modern listed shares, the market value indicates the tradeable price.',
                scholarly_basis: 'The school separates a trader who sells all the time (mudir) from one who holds goods until the price rises (muhtakir). The second pays for one year, when he sells (dorar.net/feqhia/2180). Shares can be sold on any day, so ZakatFlow treats them like the goods of the first. That is our reading.',
            },
            reits_rate: 1.0,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividends zakatable.',
            },
            description: 'All investments at full market value.',
            scholarly_basis: "ZakatFlow's reading of the school's rule for a trader who sells all the time. By the rule for goods that are held until the price rises, long-term shares would count once, when sold.",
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
            description: 'Net accessible amount: balance minus taxes and penalties.',
            scholarly_basis: "ZakatFlow's reading. We found no published ruling of the school on retirement accounts. The reading compares them to wealth out of reach, which is not counted until it is back in hand.",
            tooltip: 'Net accessible amount: balance minus taxes and penalties.',
        },

        real_estate: {
            primary_residence: { zakatable: false, description: 'Exempt. Personal-use assets are not zakatable by consensus.' },
            rental_property: { zakatable: false, income_zakatable: true, description: 'Property value exempt (exploited asset — al-māl al-mustaghall). Rental income zakatable at standard 2.5% rate.' },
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
            scholarly_basis: "Zakat is due on the goods of a trader at 2.5% of their value (Al-Kafi 1/298, as cited at dorar.net/feqhia/2200). We found no source for keeping business debts apart from personal wealth, so that part is ZakatFlow's reading.",
            tooltip: 'Cash, receivables, inventory zakatable. Fixed assets exempt.',
        },

        debts_owed_to_user: {
            // al-Mawsu'a al-Fiqhiyya 23/238-239, quoted at https://islamqa.info/ar/125854
            good_debt_rate: 0.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            description: 'Personal loans are not zakatable while they are owed to you, even when you expect to be repaid. Zakat is due once, for one year, when the money comes back. Money that customers owe a trading business is counted every year, under business assets.',
            scholarly_basis: "Al-Mawsu'a al-Fiqhiyya 23/238-239: in the Maliki school a trader's receivables are assessed every year, but money that was lent is assessed for one year, when it is received. Al-Muwatta', book 17, no. 19 (sunnah.com/malik/17): the lender pays when he collects the debt, and pays once, even if it was owed for years. See also Minah al-Jalil 2/61, as cited at dorar.net/feqhia/2111.",
            tooltip: 'Personal loans count once, when they are repaid.',
        },

        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Revocable trusts: grantor retains ownership, fully zakatable. Irrevocable trusts: zakatable if the beneficiary has actual access and ability to dispose of the assets.',
            tooltip: 'Trusts are look-through entities. Zakat on underlying assets if ownership/access exists.',
        },
    },

    liabilities: {
        method: '12_month_rule',
        commercial_debt: 'deductible_from_business_assets',
        personal_debt: {
            deductible: true,
            types: {
                housing: '12_months',
                student_loans: '12_months',
                credit_cards: 'full',
                living_expenses: 'current_due',
                insurance: 'current_due',
                unpaid_bills: 'full',
                taxes: 'current_due',
            },
            description: '12-month rule: Only debts due within the coming year reduce zakatable wealth. Commercial debts are ring-fenced — deductible only against business assets, not personal wealth.',
            scholarly_basis: "Al-Muwatta', book 17, no. 19 (sunnah.com/malik/17): goods that a debtor owns are set against the debt first. If they cover it, Zakat is due on all the cash. If not, Zakat is due on the cash that is left after the rest of the debt, if it reaches the nisab. See also Minah al-Jalil 2/45, as cited by Egypt's Dar al-Ifta, https://www.dar-alifta.org/ar/fatwa/details/15928. Keeping business debts apart from personal wealth is ZakatFlow's reading.",
        },
        description: 'Maliki: limited debt deduction with 12-month horizon and business-asset ring-fencing.',
        tooltip: '12-month rule: Only debts due within the coming year reduce zakatable wealth.',
    },
};
