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

import { ZakatMethodologyConfig } from './types';

// =============================================================================
// DEFAULT CONFIGURATION: Sheikh Joe Bradford ("Balanced" Synthesis)
// =============================================================================
//
// OVERVIEW:
//   Sheikh Joe Bradford's approach is a modern scholarly synthesis that adapts
//   classical fiqh to contemporary Western financial instruments. It is the default
//   methodology in ZakatFlow, designed for American Muslim professionals.
//
// KEY DISTINGUISHING FEATURES:
//   - 30% proxy rule for passive investments (AAOIFI Standard 35 rationale)
//   - Retirement accounts exempt under age 59.5 (Māl ḍimār / inaccessible wealth)
//   - After 59.5, retirement uses 30% proxy on market value
//   - Jewelry IS zakatable (all gold/silver regardless of form)
//   - Immediately-due debt deduction rule (current month mortgage/living expenses & callable debts)
//   - Roth IRA contributions at 30% proxy
//
// SOURCES:
//   - "Simple Zakat Guide" (3rd Ed.) by Joe Bradford & simplezakatguide.com
//   - joebradford.net newsletter series on Zakat
//   - Bradford Institute Shariah advisory publications
//
// =============================================================================

export const DEFAULT_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'balanced-bradford',
        name: 'Balanced (Sheikh Joe Bradford)',
        version: '1.1.0',
        zmcs_version: '1.2.0',
        author: 'ZakatFlow Official',
        description: 'Modern synthesis by Sheikh Joe Bradford: 30% proxy for passive investments, retirement exempt under 59.5, jewelry zakatable, immediately-due debt deduction.',
        ui_label: 'Balanced (Bradford)',
        scholar_url: 'https://simplezakatguide.com',
        tier: 'official',
        reference: {
            authority: 'Sheikh Joe Bradford (Simple Zakat Guide, 3rd Ed.)',
            url: 'https://simplezakatguide.com/',
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'silver',
            gold_grams: 85.0,
            silver_grams: 595.0,
            description: 'Uses silver standard (lower threshold) as the safer option for ensuring Zakat obligations are met.',
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'Standard 2.5% lunar rate. Solar rate adjusted for 365-day year (2.5% × 365.25/354.37 ≈ 2.577%).',
        },
    },

    assets: {
        // ── Cash ──
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All liquid cash holdings (checking, savings, digital wallets, foreign currency) are fully zakatable.',
            scholarly_basis: 'Unanimous scholarly consensus (Ijma\'): cash is zakatable wealth by definition.',
        },

        // ── Precious Metals ──
        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: true,
                rate: 1.0,
                conditions: [],
                description: 'All gold and silver jewelry is zakatable regardless of personal use. No exemption for adornment.',
                scholarly_basis: 'Bradford holds the precautionary (Ahwat) position: gold and silver retain monetary nature regardless of form. Based on hadith in Sahih Muslim about the obligation on gold and silver possessions. "There is insufficient textual evidence for distinguishing worn from stored jewelry."',
            },
            description: 'Investment metals are universally zakatable. Bradford rules jewelry zakatable as well (precautionary/Hanafi-aligned position).',
        },

        // ── Crypto ──
        crypto: {
            currency_rate: 1.0,
            trading_rate: 1.0,
            liquidity_pool_rate: 0.0,
            staking: {
                principal_rate: 1.0,
                rewards_rate: 1.0,
                vested_only: true,
            },
            description: 'Cryptocurrency (BTC, ETH, stablecoins, staked principal & distributed rewards) is zakatable at 2.5% on full market value. DeFi LP tokens represent ongoing project equity: principal is not taxed annually while held—only yield/dividends received and gross proceeds upon sale are zakatable.',
            scholarly_basis: 'Simple Zakat Guide (3rd ed., pp. 69–76) & "Zakat on Cryptocurrency" (Feb 2026): Fungible crypto acts as currency/store of value (100% market value). Non-currency LP tokens representing project stakes are assessed on dividends/yield when received and on sales price when sold.',
        },

        // ── Investments ──
        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 0.30,
                treatment: 'underlying_assets',
                description: '30% proxy rule: Only ~30% of a diversified fund\'s market value represents underlying zakatable assets (cash, receivables, inventory). The remainder is non-zakatable (equipment, IP, goodwill).',
                scholarly_basis: 'Based on AAOIFI Shariah Standard No. 35 and Bradford\'s adaptation: "(Market Value × 30%) × 2.5%" targets current assets in a diversified portfolio.',
            },
            fund_rates: { fixed_income: 1.0, gold: 1.0 },
            reits_rate: 0.30,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividend income is zakatable. Haram purification percentage is deducted before Zakat calculation.',
            },
            description: 'Active trading: full market value (trade goods). Passive/long-term: 30% proxy. Bonds, bond funds and funds that hold gold: full value. REITs treated same as passive.',
            scholarly_basis: 'Bradford distinguishes between day-trader (full value) and long-term buy-and-hold (30% proxy for underlying assets).',
        },

        // ── Retirement ──
        retirement: {
            zakatability: 'conditional_age',
            exemption_age: 59.5,
            post_threshold_method: 'proxy_rate',
            post_threshold_rate: 0.30,
            first_access_method: 'net_of_tax',
            pension_vested_rate: 1.0,
            penalty_rate: 0.10,
            tax_rate_source: 'user_input',
            roth_contributions_rate: 0.30,
            roth_earnings_follow_traditional: true,
            distributions_always_zakatable: true,
            description: '401k/IRA exempt under 59.5 (Māl ḍimār — inaccessible wealth lacking milk tām and qudrah). In the first year of penalty-free access, assess the full balance after income tax, once. In later years, use 30% proxy on market value. Roth contributions: 30% proxy always. Cash distributions taken before retirement: zakatable on the amount withdrawn.',
            scholarly_basis: 'Bradford\'s position: "No Zakat if no distributions are taken" before retirement age. On access: 2.5% once on the post-tax value. After that, if invested: "(Market Value × 30%) × 2.5%" annually. Roth: "(Total Contributions × 30%) × 2.5%".',
        },

        // ── Real Estate ──
        real_estate: {
            primary_residence: {
                zakatable: false,
                description: 'Personal home is exempt. Unanimous scholarly consensus.',
            },
            rental_property: {
                zakatable: false,
                income_zakatable: true,
                description: 'Property value exempt (exploited asset). 2.5% on net rental income received.',
            },
            for_sale: {
                zakatable: true,
                rate: 1.0,
                description: 'Property listed for sale is trade goods: 2.5% on full market value.',
            },
            land_banking: {
                zakatable: false,
                rate: 0.0,
                description: 'Inactive/undeveloped land held without active sale plans is exempt annually; pay Zakat once upon sale (Simple Zakat Guide, 3rd ed., p. 64). Property actively listed for sale uses Real Estate for Sale.',
            },
            description: 'Personal property = no Zakat. Rental = 2.5% of net income. Active property for sale = 2.5% of value. Inactive land banking = exempt until sold.',
        },

        // ── Business ──
        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Business Zakat on liquid assets and inventory. Fixed assets (equipment, machinery) are exempt.',
            scholarly_basis: 'Classical consensus: trade goods (cash + receivables + inventory) are zakatable. Fixed assets used in production are exempt (not \'urūḍ al-tijāra).',
        },

        // ── Debts Owed To User ──
        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            description: 'Good debts (collectible) are fully zakatable annually. Bad debts are exempt while uncollectible; upon recovery, pay Zakat for one year on receipt (precautionary view) or hold for one lunar year before paying.',
            scholarly_basis: 'Simple Zakat Guide (3rd ed., pp. 63, 79–82): Collectible loans are treated like cash in hand. For bad debts once actually recovered, no retroactive multi-year Zakat is due—pay for one year upon receipt (precautionary/Maliki option) or wait one lunar year (Hanafi option).',
        },
    },

    liabilities: {
        method: 'current_due_only',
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
            description: 'Immediately due rule: Deduct only debts and expenses due right now (1 month of mortgage/rent and living expenses, current installment of student/car loans, due insurance/taxes, and full credit card / unpaid bill balances). Future installments are not deductible.',
            scholarly_basis: 'Simple Zakat Guide (3rd ed., pp. 96–99) & "Deducting Debt from Your Zakat Calculation" (Feb 2026): Only debts a creditor can presently demand reduce zakatable wealth. For monthly mortgages, student loans, and living expenses, deduct only the single payment immediately due—do not project 12 months forward.',
        },
        description: 'Only immediately due debts and expenses reduce zakatable wealth. Future installments and long-term loan balances are not deductible.',
    },
};
