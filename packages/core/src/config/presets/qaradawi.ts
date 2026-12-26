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
// Dr. Yusuf Al-Qaradawi — Fiqh al-Zakah Configuration
// =============================================================================
//
// OVERVIEW:
//   Dr. Yusuf Al-Qaradawi (1926–2022) authored *Fiqh al-Zakah* (1973), the most
//   comprehensive and widely-cited modern treatise on Zakat. His methodology
//   combines deep classical scholarship with progressive modern ijtihād,
//   emphasizing the redistributive purpose of Zakat and adapting classical
//   principles to contemporary economic instruments.
//
// KEY DISTINGUISHING FEATURES:
//   - Jewelry: EXEMPT for permissible personal use (majority view), but paying
//     is recommended as safer/closer to Allah (Ahwat). Investment/hoarded gold: zakatable.
//   - Passive investments: Underlying-assets proxy (30%, ZakatFlow's reading). Uniquely advocates 10% on NET PROFITS for purely industrial
//     companies (agricultural analogy) — documented but approximated via proxy.
//   - Retirement: Net accessible value (rejects total exemption).
//   - Debt: 12-month rule for modern amortized debts (mortgages, loans).
//   - Nisab: Gold standard for stronger economies (preserves Zakat for the truly wealthy).
//   - Rental property: Income zakatable at 10% (agricultural analogy, via income_rate override).
//   - Professional income (Zakat al-Mustafad): Advocates immediate Zakat on salary
//     upon receipt — NOT implementable in current year-end balance model; documented.
//   - Crypto: IUMS (his organization) considers crypto problematic; standard rates
//     applied if user holds crypto, with position documented.
//
// SOURCES:
//   - Yusuf Al-Qaradawi, *Fiqh al-Zakah: A Comparative Study* (1973), 2 vols.
//   - fiqh.islamonline.net/en/zakah-on-jewellery/
//   - fiqh.islamonline.net/en/zakah-on-rental-property/
//   - IUMS (International Union of Muslim Scholars) rulings
//   - islamiceconomicsproject.com/fiqh-uz-zakat/
//
// LIMITATIONS (ZMCS v1.0.1):
//   Two of Al-Qaradawi's unique positions cannot be fully represented:
//   1. 10% on net profits for purely industrial companies — ZakatFlow does not
//      distinguish portfolio sectors. The 30% underlying-assets proxy is used
//      instead. We found no source in which he gives or accepts that figure.
//   2. Zakat al-Mustafad (immediate salary Zakat) — ZakatFlow uses a year-end
//      balance model. Salary accumulated as cash at year-end is still zakatable.
//
// RESOLVED in v1.0.1:
//   - 5-10% on rental income (agricultural analogy) — Now implemented via
//     rental_property.income_rate override (set to 0.10 = 10%). Rental income
//     is taxed at 10% instead of the global 2.5% rate.
//
// =============================================================================

export const QARADAWI_CONFIG: ZakatMethodologyConfig = {
    meta: {
        id: 'qaradawi-fiqh-alzakah-v1',
        name: 'Dr. Yusuf Al-Qaradawi (Fiqh al-Zakah)',
        version: '1.2.1',
        zmcs_version: '1.3.0',
        author: 'ZakatFlow Official (based on Fiqh al-Zakah by Dr. Yusuf Al-Qaradawi)',
        description: 'The most comprehensive modern Zakat treatise. Combines classical scholarship with progressive ijtihād: jewelry exempt (paying recommended), 30% proxy for passive investments, 10% on rental income (agricultural analogy), net-accessible retirement, 12-month debt rule, gold Nisab standard.',
        ui_label: 'Al-Qaradawi (Fiqh al-Zakah)',
        ui_summary: 'From Fiqh al-Zakah. 30% of long-term shares, 10% of rent. Jewelry is left out.',
        tier: 'official',
        tooltip: 'Al-Qaradawi: jewelry exempt (paying recommended), 30% proxy for commercial, 10% on rental income, 12-month debt rule.',
        scholar_url: 'https://fiqh.islamonline.net',
        reference: {
            authority: 'Dr. Yusuf Al-Qaradawi',
            url: 'https://islamfuture.wordpress.com/2010/07/05/fiqh-az-zakat-a-comparative-study-volume-i-by-yusuf-al-qaradawi/',
        },
    },

    thresholds: {
        nisab: {
            default_standard: 'gold',
            gold_grams: 85.0,
            silver_grams: 595.0,
            year_rule: 'continuous', // ZAKAT_JURISPRUDENCE.md, section 2.3
            description: 'Al-Qaradawi advocates using whichever standard most benefits the poor. In stronger economies (Western countries), the gold standard is preferred — it ensures only genuinely wealthy individuals pay Zakat while excluding modest savers. In poorer economies, silver may be more appropriate to capture more wealth for redistribution.',
            tooltip: 'Al-Qaradawi advocates using whichever standard most benefits the poor. In stronger economies, the gold standard is preferred.',
            guidance: {
                why: "The gold standard is higher, so people with modest savings don't owe Zakat.",
                basis: 'our_reading',
            },
        },
        zakat_rate: {
            lunar: 0.025,
            solar: 0.02577,
            description: 'Standard 2.5% lunar rate applied globally. Rental income uses a 10% rate override (Al-Qaradawi\'s agricultural analogy, implemented via income_rate). Industrial company profits at 10% are documented but approximated via 30% proxy.',
            tooltip: 'Standard 2.5% lunar rate. Rental income uses a 10% rate (agricultural analogy).',
        },
    },

    assets: {
        // ── Cash ──
        cash: {
            zakatable: true,
            rate: 1.0,
            description: 'All liquid cash holdings are fully zakatable. Al-Qaradawi also advocates Zakat al-Mustafad: Zakat on professional income upon receipt if it meets Nisab, without waiting for the Hawl. ZakatFlow uses a year-end balance model, so salary accumulated as cash is captured at the assessment date.',
            scholarly_basis: 'Fiqh al-Zakah, Vol. 1: Cash is universally zakatable by consensus (ijma\'). Al-Qaradawi extends this to "al-Mal al-Mustafad" (acquired wealth), arguing salary/professional income should be zakated immediately upon receipt at 2.5% of net income after basic living expenses.',
            tooltip: 'All liquid cash holdings are fully zakatable.',
            guidance: {
                why: 'Cash is wealth by agreement of all scholars.',
                sources: [
                    { title: 'Yusuf Al-Qaradawi, Fiqh al-Zakah, Vol. 1, chapter 3, p. 123', url: 'https://www.islamicstudies.info/literature/fiqhalzakah_vol1.pdf' },
                ],
                basis: 'published',
            },
        },

        // ── Precious Metals ──
        precious_metals: {
            investment_gold_rate: 1.0,
            investment_silver_rate: 1.0,
            jewelry: {
                zakatable: false,
                rate: 1.0,
                conditions: ['personal_use', 'non_excessive'],
                description: 'Permissible personal-use jewelry is EXEMPT from obligatory Zakat (majority view). However, Al-Qaradawi strongly recommends paying Zakat on it as the safer position (Ahwat) that "brings her closer to Almighty Allah." Investment gold, hoarded gold, and men\'s gold jewelry are strictly zakatable.',
                scholarly_basis: 'IslamOnline, quoting Dr. Al-Qaradawi (https://fiqh.islamonline.net/en/zakah-on-jewellery): no authentic hadith clearly confirms or denies Zakat on a woman\'s jewelry, so nobody can compel her to pay it. Paying is better for her and "brings her closer to Almighty Allah". Prohibited jewelry, such as gold worn by men, is zakatable.',
            },
            description: 'Investment metals always zakatable. Personal jewelry exempt but recommended to pay (Ahwat). Nisab: 85g gold, 595g silver.',
            tooltip: 'Personal jewelry EXEMPT but recommended to pay (Ahwat). Investment gold/hoarded gold: zakatable.',
            guidance: {
                why: 'No authentic hadith clearly requires Zakat on jewelry that women wear, though paying it is recommended. Jewelry that is hoarded or excessive is savings, so it counts.',
                sources: [
                    { title: 'IslamOnline, Zakah on Jewellery, quoting Dr. Al-Qaradawi', url: 'https://fiqh.islamonline.net/en/zakah-on-jewellery' },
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
            description: 'If cryptocurrency is held, it is treated as a zakatable asset based on its monetary value. Note: The IUMS (International Union of Muslim Scholars, founded by Al-Qaradawi) considers cryptocurrency holdings problematic due to lack of intrinsic value and state backing.',
            scholarly_basis: "We found no ruling of Dr. Al-Qaradawi on the Zakat of cryptocurrency. Ali al-Qaradaghi, Secretary-General of the IUMS, ruled in February 2022 that investing in it is prohibited as a means (tahrim al-wasa'il), and did not speak about Zakat (https://islamiclaw.blog/2022/04/29/the-syrian-islamic-councils-cryptocurrency-fatwa/). Counting what someone holds anyway is ZakatFlow's reading.",
            tooltip: 'If cryptocurrency is held, it is treated as a zakatable asset based on its monetary value.',
            guidance: {
                why: 'By our reading, crypto has value that people accept and trade, so it counts like money. That includes what you hold in a liquidity pool. Staking rewards count once you can use them.',
                basis: 'our_reading',
            },
        },

        // ── Investments ──
        investments: {
            active_trading_rate: 1.0,
            passive_investments: {
                rate: 0.30,
                treatment: 'underlying_assets',
                description: "Long-term shares count at 30% of market value, as an estimate of what the companies hold that is zakatable. This is ZakatFlow's reading, not a figure from Dr. Al-Qaradawi.",
                scholarly_basis: 'We found no source in which Dr. Al-Qaradawi gives 30%. The figure is the one Sheikh Joe Bradford uses. A journal article that summarizes Fiqh al-Zakah (https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, pp. 75-78) says that he rejects treating industrial and trading companies differently. It gives 2.5% of the market price for shares that are traded, and 10% of the net profit for factories.',
            },
            // Bonds: Fiqh al-Zakah, as summarized in https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf
            // Gold funds: our reading of the full rate on investment gold
            fund_rates: { fixed_income: 1.0, gold: 1.0 },
            reits_rate: 0.30,
            dividends: {
                zakatable: true,
                deduct_purification: true,
                description: 'Dividend income is zakatable. For purely industrial companies, Al-Qaradawi considers dividends/profits the primary Zakat base (10% rate via agricultural analogy). In ZakatFlow, dividends are added to liquid cash and taxed at the standard 2.5% rate.',
            },
            description: 'Active trading: 100% market value (trade goods). Passive: 30% underlying-assets proxy for commercial companies. Bonds, bond funds and funds that hold gold: full value. Industrial companies: Al-Qaradawi uniquely advocates 10% on net profits (documented, approximated).',
            scholarly_basis: 'See the journal article https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, pp. 75-78, which summarizes Fiqh al-Zakah. A bond is a debt expected to be repaid, so Zakat is due on its principal and not on its interest.',
            tooltip: 'Active trading: 100% market value. Passive: 30% proxy for commercial. Industrial: 10% on net profits (approx). Bonds and gold funds: 100%.',
            guidance: {
                why: "What a company uses to work, such as buildings and machines, isn't Zakatable. Long-term shares count at an estimate of the rest. Shares you trade are goods for sale.",
                basis: 'our_reading',
            },
        },

        // ── Retirement ──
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
            description: 'Zakat is due on retirement accounts based on the net accessible value. This is ZakatFlow\'s reading, because we found no ruling of his on these accounts. If funds are legally withdrawable (even with penalties), they are zakatable on the net amount. Pension funds not yet possessed (defined benefit not yet paid out) are exempt until distribution.',
            scholarly_basis: 'ZakatFlow\'s reading. We found no ruling of Dr. Al-Qaradawi on retirement accounts. The IslamOnline page that we used to cite gives the answers of Dr. Muzammil Siddiqi and Dr. Abdul-Azeez Al-Qassar, not his (https://fiqh.islamonline.net/en/zakah-on-retirement-accounts). Dr. Siddiqi says that Zakat is due on wealth "that one owns and has the freedom to use", and that money an employee puts in by choice counts.',
            tooltip: 'Zakat on the NET WITHDRAWABLE amount: balance minus prescribed penalties minus taxes.',
            guidance: {
                why: 'Zakat is due on wealth you own and are free to use. For a retirement account, that is what you could take out today.',
                basis: 'our_reading',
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
                income_rate: 0.10,
                income_rate_after_debts: false,
                description: 'Rental property income is zakatable at 10% (agricultural analogy). Scholarly Basis: Qaradawi Unique Ruling: Analogy to Agriculture. Net rental income is zakatable at 10% (if expenses deducted) or 5% (gross), immediately upon receipt.',
            },
            for_sale: {
                zakatable: true,
                rate: 1.0,
                description: 'Property listed for sale: zakatable as trade goods at full market value.',
            },
            land_banking: {
                zakatable: true,
                rate: 1.0,
            description: 'Undeveloped land held for appreciation: zakatable annually as trade goods by intent.',
            },
            description: 'Personal property exempt. Rental income at 10% (agricultural analogy). Trade property at full value.',
            tooltip: 'Personal property exempt. Rental income at 10%. Trade property at full value.',
            guidance: {
                why: 'A rental property is like farmland: Zakat is due on what it yields, not on the property itself, and at the rate for crops. Property bought to sell is trade goods.',
                sources: [
                    { title: 'Yusuf Al-Qaradawi, Fiqh al-Zakah, Vol. 1, chapter 8, p. 235', url: 'https://www.islamicstudies.info/literature/fiqhalzakah_vol1.pdf' },
                    { title: 'Journal article that summarizes Fiqh al-Zakah, p. 75', url: 'https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf' },
                ],
                basis: 'published',
            },
        },

        // ── Business ──
        business: {
            cash_receivables_rate: 1.0,
            inventory_rate: 1.0,
            fixed_assets_rate: 0.0,
            description: 'Business cash, receivables, and inventory are zakatable. Fixed assets (equipment, machinery) are exempt as tools of production. Service businesses: Zakat primarily on net profits and accumulated cash, not capital equipment.',
            scholarly_basis: "Goods for sale are zakatable (Fiqh al-Zakah, Vol. 1, chapter 4, p. 161). For factories, Dr. Al-Qaradawi prefers 10% or 5% of the net income, like farmland (https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, p. 75). ZakatFlow doesn't apply that to a business. It leaves equipment out, as the other methods do.",
            tooltip: 'Business cash based on net profits. Fixed assets generally exempt.',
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
            description: 'Good debts (collectible) are zakatable. Bad debts only upon actual recovery.',
            scholarly_basis: "A debt that is expected back is zakatable every year (https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf, pp. 75-76, which summarizes Fiqh al-Zakah). Waiting for a doubtful debt until it is repaid is ZakatFlow's reading.",
            tooltip: 'Good debts zakatable. Bad debts only upon actual recovery.',
            guidance: {
                why: 'A loan that will be repaid is as good as money you hold. Money you may never see is out of your reach, so it waits until it is repaid.',
                sources: [
                    { title: 'Journal article that summarizes Fiqh al-Zakah, pp. 75-76', url: 'https://ejournal.uin-malang.ac.id/index.php/jurisdictie/article/download/1734/pdf' },
                ],
                basis: 'published',
            },
        },

        // ── Trusts ──
        trusts: {
            revocable_rate: 1.0,
            irrevocable_rate: 1.0,
            description: 'Trusts are look-through entities. Zakat is due on the underlying assets if the beneficiary has ownership and the ability to dispose (qudrah \'ala al-taṣarruf).',
            tooltip: 'Trusts are look-through entities. Zakat on underlying assets if ownership/access exists.',
            guidance: {
                why: 'Zakat follows ownership. Money in a trust is yours to count if you can still take it out, and not if you have given up control of it.',
                basis: 'our_reading',
            },
        },
    },

    liabilities: {
        method: '12_month_rule',
        commercial_debt: 'fully_deductible',
        personal_debt: {
            deductible: true,
            exclude_loan_interest: true,
            types: {
                housing: '12_months',
                student_loans: '12_months',
                credit_cards: 'full',
                living_expenses: 'current_due',
                insurance: 'current_due',
                unpaid_bills: 'full',
                taxes: 'full',
            },
            description: 'Only the IMMEDIATE due amount of long-term debts (mortgages, student loans) is deductible — not the entire principal. For amortized debts, deduct the next 12 months of payments. Credit cards and unpaid bills are due immediately and fully deductible. Living costs deduct one month. This prevents wealthy investors from using debt as a Zakat shield.',
            scholarly_basis: 'Debts reduce the wealth that counts. In a text that IslamOnline reproduces, Dr. Al-Qaradawi prefers the view that there is no difference between a debt due now and a deferred one (https://fiqh.islamonline.net/ضوابط-خصم-الدين-من-الزكاة/). Counting only the next 12 months of a long loan is therefore not his figure. It is a contemporary limit that ZakatFlow applies, so that a large mortgage doesn\'t cancel Zakat. Leaving out interest is also ZakatFlow\'s reading. Living costs: Fiqh al-Zakah, Vol. 2, p. 517, exempts the minimum cost of living from a year\'s salary (quoted at alukah.net/sharia/0/421). It gives no figure for savings, which are already what is left after the year\'s spending. Deducting one month is ZakatFlow\'s reading.',
        },
        description: "Debts are deducted. Of a long loan, only the next 12 months of payments are. That limit is ZakatFlow's reading, not a figure from Dr. Al-Qaradawi.",
        tooltip: 'Debts are deducted. Of a long loan, only the next 12 months of payments are.',
        guidance: {
            why: "Debts lower the wealth you really have. Only the coming year counts for a long loan, so that wealthy people with large loans don't avoid Zakat.",
            basis: 'our_reading',
        },
    },
};
