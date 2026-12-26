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

export const bradford: ZakatMethodologyConfig = {
    meta: {
        id: 'bradford',
        name: 'Sheikh Joe Bradford',
        version: '1.3.1',
        zmcs_version: '1.3.0',
        author: 'ZakatFlow Official',
        description: 'Contemporary rulings optimized for modern assets (401k, Crypto) where classical texts are silent. This is the default setting for ZakatFlow.',
        ui_label: 'Sheikh Joe Bradford',
        ui_summary: '30% of long-term shares. Retirement accounts from age 59½. Jewelry counts.',
        tier: 'official',
        tooltip: "Contemporary rulings optimized for modern assets (401k, Crypto) where classical texts are silent.",
        scholar_url: 'https://simplezakatguide.com',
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
            tooltip: 'Uses silver standard (lower threshold) as the safer option for ensuring Zakat obligations are met.',
            guidance: {
                why: "Silver was the common currency in the Prophet's time and is the standard named most often in hadith. It is also lower, so more people give and more people are helped.",
                sources: [
                    { title: 'Sheikh Joe Bradford, Nisab: The Minimum Wealth Threshold', url: 'https://joebradford.substack.com/p/nisab-the-minimum-wealth-threshold' },
                ],
                basis: 'published',
            },
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'Standard 2.5% lunar rate. Solar rate adjusted for 365-day year (2.5% × 365.25/354.37 ≈ 2.577%).',
            tooltip: 'Standard 2.5% lunar rate. Solar rate adjusted for 365-day year (2.577%).',
        },
    },

    assets: {
        // ── Cash ──
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All liquid cash holdings (checking, savings, digital wallets, foreign currency) are fully zakatable.',
            scholarly_basis: 'Unanimous scholarly consensus (Ijma\'): cash is zakatable wealth by definition.',
            tooltip: 'All liquid cash holdings (checking, savings, digital wallets) are fully zakatable.',
            guidance: {
                why: 'Cash is wealth you can use at once and own completely.',
                sources: [
                    { title: 'Sheikh Joe Bradford, How to Calculate Your Zakat', url: 'https://joebradford.substack.com/p/how-to-calculate-your-zakat' },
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
                description: 'All gold and silver jewelry is zakatable regardless of personal use. No exemption for adornment.',
                scholarly_basis: 'Sheikh Joe Bradford counts worn and stored gold alike, because of "the lack of clear textual evidence to say that gold or silver worn is any different than that which is stored" (https://joebradford.net/zakat-gold-silver-jewelry-2/). He relies on a hadith in Sahih Muslim on gold and silver.',
            },
            description: 'Investment metals are universally zakatable. Bradford rules jewelry zakatable as well (precautionary/Hanafi-aligned position).',
            tooltip: 'Investment metals are universally zakatable. Jewelry is also zakatable in this methodology (precautionary view).',
            guidance: {
                why: 'The hadith on gold and silver is general, and no text exempts jewelry that you wear.',
                sources: [
                    { title: 'Sheikh Joe Bradford, Zakat on Gold and Silver Jewelry', url: 'https://joebradford.net/zakat-gold-silver-jewelry-2/' },
                ],
                basis: 'published',
            },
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
            tooltip: 'Crypto & staking: 100% market value. DeFi LP tokens: principal exempt while held (only yield received or sale proceeds are zakatable).',
            guidance: {
                why: 'A coin that people accept as payment does the work of gold and silver, so it counts like money. A liquidity pool token is a share in a project that is still running, so you pay on what it pays out, and on the price when you sell it.',
                sources: [
                    { title: 'Sheikh Joe Bradford, Zakat on Cryptocurrency', url: 'https://joebradford.substack.com/p/zakat-on-cryptocurrency' },
                ],
                basis: 'published',
            },
        },

        // ── Investments ──
        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 0.30,
                treatment: 'underlying_assets',
                description: '30% proxy rule: Only ~30% of a diversified fund\'s market value represents underlying zakatable assets (cash, receivables, inventory). The remainder is non-zakatable (equipment, IP, goodwill).',
                scholarly_basis: 'Sheikh Joe Bradford reports a market survey in which the zakatable assets of a typical public company are 25% to 30% of its market value. He uses 30%, above the average, as a buffer (https://joebradford.net/zakat-on-stocks-and-investments-a-complete-guide-for-brokerage-accounts/).',
            },
            // Bonds: https://joebradford.net/how-to-calculate-your-zakat-a-complete-step-by-step-guide/
            // Gold funds: our reading of the full rate on investment gold
            fund_rates: { fixed_income: 1.0, gold: 1.0 },
            reits_rate: 0.30,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividend income is zakatable. Haram purification percentage is deducted before Zakat calculation.',
                tooltip: 'Dividend income is zakatable. Haram purification percentage is deducted before Zakat calculation.',
            },
            description: 'Active trading: full market value (trade goods). Passive/long-term: 30% proxy. Bonds, bond funds and funds that hold gold: full value. REITs treated same as passive.',
            scholarly_basis: 'Bradford distinguishes between day-trader (full value) and long-term buy-and-hold (30% proxy for underlying assets). He treats the principal of a bond as a receivable, which is zakatable in full, and says to give the interest away.',
            tooltip: 'Active trading: full market value. Passive/long-term: 30% proxy rule applies to stocks. Bonds and gold funds: full value.',
            guidance: {
                why: 'A shareholder owns part of what the company has. Only its cash, stock and money owed to it are Zakatable, not its buildings and machines, so long-term shares count at an estimate of that part. Shares you trade are goods for sale.',
                sources: [
                    { title: 'Sheikh Joe Bradford, How to Calculate Your Zakat', url: 'https://joebradford.substack.com/p/how-to-calculate-your-zakat' },
                ],
                basis: 'published',
            },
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
            penalty_free_age: 59.5,
            separation_age: 55,
            tax_rate_source: 'user_input',
            roth_contributions_rate: 0.30,
            roth_earnings_follow_traditional: true,
            roth_earnings_tax_free_age: 59.5,
            distributions_always_zakatable: true,
            description: '401k/IRA exempt under 59.5 (Māl ḍimār — inaccessible wealth lacking milk tām and qudrah). A 401(k) or 403(b) stops being exempt earlier for someone who left that employer at 55 or later. In the first year of penalty-free access, assess the full balance after income tax, once. In later years, use 30% proxy on market value. Roth contributions: 30% proxy always. Cash distributions taken before retirement: zakatable on the amount withdrawn.',
            scholarly_basis: 'Based on the concept of "Māl ḍimār" (inaccessible wealth). Funds are not fully owned (Milk Tām) until penalty-free access (age 59.5). On access, zakat is paid once on the post-tax value, which stands in place of the restricted years. After that, the 30% proxy applies each year to estimate liquid zakatable assets. (Source: JoeBradford.net, "Zakat on Retirement, Health, and Education Accounts", March 2026. For leaving an employer after 55: "Zakat on your 401(k)", February 17, 2026, https://joebradford.substack.com/p/zakat-on-your-401k)',
            tooltip: '401k/IRA exempt under 59.5 (Māl ḍimār). First year of access: once on the after-tax balance. Later years: 30% proxy on market value.',
            guidance: {
                why: "You can't take money out of a 401(k) or a traditional IRA early without a penalty, so you don't fully own it yet. What you put into a Roth IRA you can take out at any age.",
                sources: [
                    { title: 'Sheikh Joe Bradford, Zakat on Retirement Accounts: A Complete Guide', url: 'https://joebradford.substack.com/p/zakat-on-retirement-accounts-a-complete' },
                ],
                basis: 'published',
            },
        },

        // ── Education Savings ──
        education_savings: {
            zakatability: 'deferred_upon_access',
            description: 'Nothing is due while money stays in a 529 plan. Zakat is due on what you withdraw, when you withdraw it. In an article a week earlier, Sheikh Joe Bradford counted about 30% of an invested 529 plan every year, and nothing for prepaid tuition.',
            scholarly_basis: 'The money is restricted to education costs. This follows his newer article. The earlier one, from February 28, 2026: https://joebradford.substack.com/p/zakat-on-retirement-health-and-education',
            reference: {
                authority: 'Sheikh Joe Bradford, "Zakat on Retirement Accounts: A Complete Guide", March 7, 2026',
                url: 'https://joebradford.substack.com/p/zakat-on-retirement-accounts-a-complete',
            },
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
            tooltip: 'Personal property = no Zakat. Rental = 2.5% of net income. Active property for sale = 2.5% of value. Inactive land banking = exempt until sold.',
            guidance: {
                why: 'A rental property is there to earn, so only its rent counts. Property that is up for sale is trade goods. Land you just hold is not up for sale, so Zakat is due once, when you sell it.',
                sources: [
                    { title: 'Simple Zakat Guide, 3rd ed., p. 64', url: 'https://simplezakatguide.com/' },
                ],
                basis: 'published',
            },
        },

        // ── Business ──
        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Business Zakat on liquid assets and inventory. Fixed assets (equipment, machinery) are exempt.',
            scholarly_basis: 'Classical consensus: trade goods (cash + receivables + inventory) are zakatable. Fixed assets used in production are exempt (not \'urūḍ al-tijāra).',
            tooltip: 'Business Zakat on liquid assets and inventory. Fixed assets (equipment, machinery) are exempt.',
            guidance: {
                why: 'Equipment and buildings are the means of the work, not surplus wealth. Cash, goods for sale and money that customers will pay are.',
                sources: [
                    { title: 'Sheikh Joe Bradford, How to Calculate Your Zakat', url: 'https://joebradford.substack.com/p/how-to-calculate-your-zakat' },
                ],
                basis: 'published',
            },
        },

        // ── Debts Owed To User ──
        debts_owed_to_user: {
            good_debt_rate: 1.0,
            bad_debt_rate: 0.0,
            bad_debt_on_recovery: true,
            description: 'Good debts (collectible) are fully zakatable annually. Bad debts are exempt while uncollectible; upon recovery, pay Zakat for one year on receipt (precautionary view) or hold for one lunar year before paying.',
            scholarly_basis: 'Simple Zakat Guide (3rd ed., pp. 63, 79–82): Collectible loans are treated like cash in hand. For bad debts once actually recovered, no retroactive multi-year Zakat is due—pay for one year upon receipt (precautionary/Maliki option) or wait one lunar year (Hanafi option).',
            tooltip: 'Good debts (collectible) are fully zakatable. Bad debts are exempt until actually recovered.',
            guidance: {
                why: "A loan that will be repaid is like cash in your hand. Money you may never see isn't in your control, so it counts for one year once it is repaid, not for the years before.",
                sources: [
                    { title: 'Simple Zakat Guide, 3rd ed., pp. 63, 79–82', url: 'https://simplezakatguide.com/' },
                ],
                basis: 'published',
            },
        },

        // ── Trusts ──
        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Trusts are look-through entities. Zakat is due on the underlying assets if the beneficiary has ownership/access. Bradford applies the principle of milk tām: if the grantor or beneficiary retains actual control, Zakat is due.',
            tooltip: 'Trusts are look-through entities. Zakat is due on the underlying assets if the beneficiary has ownership.',
            guidance: {
                why: 'Zakat follows ownership. Money in a trust is yours to count if you can still take it out, and not if you have given up control of it.',
                basis: 'our_reading',
            },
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
        tooltip: 'Immediately due only: Deduct current month\'s mortgage, living expenses, and loan installment, plus credit cards and unpaid bills due now.',
        guidance: {
            why: "Zakat is due on wealth that you truly have. What a creditor can demand today is already theirs. Later installments can't be demanded yet, so they don't lower your Zakat.",
            sources: [
                { title: 'Sheikh Joe Bradford, Deducting Debt from Your Zakat Calculation', url: 'https://joebradford.substack.com/p/deducting-debt-from-your-zakat-calculation' },
            ],
            basis: 'published',
        },
    },
};
