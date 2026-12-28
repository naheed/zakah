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

import { z } from "zod";
import {
    CHAT_COUNTRIES, DEFAULT_COUNTRY, defaultFormData, getAccountKey, getAccounts, getDebtConditions, getPassiveRate,
    type Country, RELEASES, ZAKAT_PRESETS, type ZakatFormData,
} from "@zakatflow/core";
import { countryOf, CURRENCIES, CURRENCY_LIST, currencyName, formatMoney } from "../currency.js";
import { type MetalPrices, perGram } from "../prices.js";

/**
 * The methods this server offers, from config/releases.json in the core package. Every tool must list methods from here, not from ZAKAT_PRESETS.
 */
export const MADHAB_IDS = RELEASES.chat_apps;
/** Such as "bradford (Bradford Method)". Built from the configs, so that a new method is described everywhere. */
export const METHOD_LIST = MADHAB_IDS.map((id) => `${id} (${ZAKAT_PRESETS[id].meta.ui_label ?? ZAKAT_PRESETS[id].meta.name})`).join(', ');
/** Said wherever a method can be chosen, so that no one takes a method based on an organization's guidance for its own. */
export const NOT_ENDORSED = "A method that is based on an organization's guidance was written by ZakatFlow. The organization has not reviewed or endorsed it.";

const methodsWhere = (counted: boolean) =>
    MADHAB_IDS.filter((id) => ZAKAT_PRESETS[id].assets.precious_metals.jewelry.zakatable === counted).join(', ');
/** Built from the presets, so it always names every method and cannot disagree with the result. */
const WORN_JEWELRY_RULE = `Counted in full by ${methodsWhere(true)}. Not counted by ${methodsWhere(false)}.`;

const percent = (rate: number) => `${Math.round(rate * 100)}%`;
const { bradford: { assets: BRADFORD } } = ZAKAT_PRESETS;

const methodsCounting529 = (rule: string) => MADHAB_IDS.filter((id) => ZAKAT_PRESETS[id].assets.education_savings?.zakatability === rule).join(', ');
const GROWTH_PENALTY = percent(DEFAULT_COUNTRY.education_savings?.law.growth_penalty_rate ?? 0);

/** The country whose pensions are counted by type of fund, from the country files. */
const FUND_PENSIONS = CHAT_COUNTRIES.find((country) => getAccounts(country, 'fund_pension').length > 0);
const PENSIONS = `Value of ${FUND_PENSIONS?.retirement.name ?? 'pensions'}`;
const METHODS_WITH_PENSIONS = MADHAB_IDS.filter((id) => ZAKAT_PRESETS[id].assets.retirement.zakatability === 'underlying_assets').join(', ');
/** Each type of fund that has its own pension field. */
export const FUND_FIELDS = [
    ['equity', 'pension_equity'], ['shariah', 'pension_shariah'], ['property', 'pension_property'],
    ['mixed', 'pension_mixed'], ['fixed_income', 'pension_fixed_income'],
] as const;

/**
 * The amounts a user can report. calculate_zakat and compare_madhabs both build their input
 * schema from these fields, so the two tools always accept and count the same things.
 */
export const financialFields = {
    currency: z.enum(CURRENCIES).optional().describe(`The one currency that every amount in this call is in: ${CURRENCY_LIST}. Take it from the symbol or word the user used. It also decides the gold and silver prices, and which country's accounts retirement_total means. Nothing is converted, so an amount in another currency needs its value in this one from the user. When omitted, ${currencyName()} are assumed and the result says so.`),

    // ─── Liquid Assets ───────────────────────────────────────
    cash: z.number().nonnegative().describe("Total liquid cash: checking accounts, savings, cash on hand, digital wallets (PayPal/Venmo/CashApp) and cash ISAs combined. Foreign cash counts at its value in the currency of this call."),

    // ─── Precious Metals ─────────────────────────────────────
    gold_value: z.number().nonnegative().optional().describe("Value of gold INVESTMENT (coins, bars, bullion, and funds that hold physical gold). Always 100% zakatable. Gold the user wears belongs in gold_jewelry, and a weight in gold_grams."),
    gold_grams: z.number().nonnegative().optional().describe("Weight of gold in grams (valued at the current price). Send this or gold_value, not both. Counted as pure gold unless gold_karat is given."),
    gold_karat: z.number().min(1).max(24).optional().describe("Purity of gold_grams in karats, such as 24, 22 or 18. 22 karat gold counts at 22/24 of its weight. Applies only to gold_grams. Omit it if unknown. Pure gold is then assumed."),
    gold_jewelry: z.number().nonnegative().optional().describe(`Value of WEARABLE gold jewelry. Jewelry of an unknown metal does not belong here until the user says it is gold. ${WORN_JEWELRY_RULE}`),
    silver_value: z.number().nonnegative().optional().describe("Value of silver INVESTMENT, including funds that hold physical silver."),
    silver_grams: z.number().nonnegative().optional().describe("Weight of silver in grams (valued at the current price). Send this or silver_value, not both."),
    silver_jewelry: z.number().nonnegative().optional().describe(`Value of wearable silver jewelry. ${WORN_JEWELRY_RULE}`),

    // ─── Crypto & Digital Assets ─────────────────────────────
    crypto: z.number().nonnegative().optional().describe("Value of all cryptocurrency holdings (Bitcoin, Ethereum, etc). 100% zakatable. If you have detailed DeFi positions, use the fields below instead."),
    crypto_trading: z.number().nonnegative().optional().describe("Value of altcoins, meme coins, NFTs held for active trading. 100% zakatable."),
    staked_assets: z.number().nonnegative().optional().describe("Principal value of staked crypto (e.g., staked ETH). Zakatable at market value."),
    staked_rewards: z.number().nonnegative().optional().describe("Vested staking rewards that can be claimed. Zakatable when vested."),
    liquidity_pool: z.number().nonnegative().optional().describe(`Current redeemable value of liquidity pool positions (e.g., Uniswap LP tokens; 100% in most methodologies, ${percent(BRADFORD.crypto.liquidity_pool_rate ?? 1)} principal while held under Bradford where only yield/sale proceeds are zakatable).`),

    // ─── Investments ─────────────────────────────────────────
    stocks: z.number().nonnegative().optional().describe(`Value of stocks, index funds, ETFs, mutual funds, stocks and shares ISAs, or other equity investments HELD LONG TERM. Bonds and bond funds belong in bonds, and funds that hold gold in gold_value. Unspecified stocks or investments may belong here, in active_trading or partly in each. Only the user knows which. This is the most common investment type. Subject to methodology-specific rates (e.g., Bradford ${percent(getPassiveRate(ZAKAT_PRESETS.bradford))}, Hanafi ${percent(getPassiveRate(ZAKAT_PRESETS.hanafi))}).`),
    bonds: z.number().nonnegative().optional().describe("Principal of bonds, Treasuries and bond funds, without the interest. 100% zakatable, unlike stocks. An amount counted here is not also in stocks."),
    active_trading: z.number().nonnegative().optional().describe("Value of day-trading portfolios or short-term speculative investments. 100% zakatable. An amount counted here is not also in stocks."),
    reits: z.number().nonnegative().optional().describe("Value of equity REIT investments (avoid mortgage REITs). Each methodology has its own share for REITs."),
    dividends: z.number().nonnegative().optional().describe("Dividends received and still held. They are added to cash, so cash must exclude any amount entered here. May require purification if from non-halal sources."),

    // ─── Retirement ──────────────────────────────────────────
    retirement_total: z.number().nonnegative().optional().describe(`Total vested balance of ALL retirement accounts combined, when the user gives one figure. In USD these are US accounts (401k, IRA, etc).${FUND_PENSIONS && ` In ${FUND_PENSIONS.currency.code} these are ${FUND_PENSIONS.retirement.name} whose type of fund is unknown, and they count like share funds.`} Send this or the detailed fields below, not both.`),
    roth_ira_contributions: z.number().nonnegative().optional().describe("Roth IRA principal contributions (always penalty-free to withdraw). Zakatable."),
    roth_ira_earnings: z.number().nonnegative().optional().describe("Roth IRA earnings (may have early withdrawal penalty if under 59.5)."),
    traditional_ira: z.number().nonnegative().optional().describe("Traditional IRA vested balance."),
    four_oh_one_k: z.number().nonnegative().optional().describe("401(k) vested balance (employer-matched portion that has vested)."),
    hsa_balance: z.number().nonnegative().optional().describe("Health Savings Account balance. Zakatable if accessible."),
    plan_529_balance: z.number().nonnegative().optional().describe(`Full balance of 529 college savings plans that the user owns, including the growth. A custodial 529 that legally belongs to a child is not included. It is separate from stocks and retirement balances. Counted in full by ${methodsCounting529('full')}. Counted after estimated tax and penalty on the growth by ${methodsCounting529('net_accessible')}. Not counted while it stays in the plan by ${methodsCounting529('deferred_upon_access')}.`),
    plan_529_growth: z.number().nonnegative().optional().describe(`The part of plan_529_balance that is growth, above what was put in. It is never more than the balance and is not added to it. It only changes the result for ${methodsCounting529('net_accessible')}, which take ${percent(defaultFormData.estimatedTaxRate)} estimated tax and the ${GROWTH_PENALTY} penalty off the growth. Omit it if unknown. The full balance then counts with those methods, and the result says so.`),
    pension_equity: z.number().nonnegative().optional().describe(`${PENSIONS} in share (equity) funds, or in a type of fund not listed here. The provider's app or statement shows the type of fund. Includes workplace pensions, personal pensions and SIPPs, at any age. Final salary pensions and the State Pension are not included: they count as cash once paid. Only ${METHODS_WITH_PENSIONS} has a rule for pensions by type of fund. With any other method the amount is left out, and the result is a subtotal.`),
    pension_shariah: z.number().nonnegative().optional().describe(`${PENSIONS} in Shariah-compliant funds.`),
    pension_property: z.number().nonnegative().optional().describe(`${PENSIONS} in property funds.`),
    pension_mixed: z.number().nonnegative().optional().describe(`${PENSIONS} in mixed or multi-asset funds.`),
    pension_fixed_income: z.number().nonnegative().optional().describe(`${PENSIONS} in bond (fixed income) funds.`),
    over_59_half: z.boolean().optional().describe("Whether the user is 59½ or older. Needed only when there is a 401(k) or IRA balance, because penalty-free access changes the rules. Ask only \"Are you under 59½, or not?\". Never ask for an exact age or date of birth. Omit it if the user prefers not to say. Under 59½ is then assumed."),
    first_retirement_access_year: z.boolean().optional().describe(`True only if this is the user's first Zakat year since their 401(k)/IRA became penalty-free (usually the year they turn 59½). Bradford assesses the full after-tax balance once that year, then ${percent(BRADFORD.retirement.post_threshold_rate ?? 1)} yearly. Ask before setting it. Tax is estimated at ${percent(defaultFormData.estimatedTaxRate)}.`),

    // ─── Trusts ──────────────────────────────────────────────
    revocable_trust: z.number().nonnegative().optional().describe("Value of revocable (living) trusts. Grantor retains control — zakatable."),
    irrevocable_trust: z.number().nonnegative().optional().describe("Value of irrevocable trusts where beneficiary has current access. Zakatable if accessible."),

    // ─── Real Estate ─────────────────────────────────────────
    real_estate_for_sale: z.number().nonnegative().optional().describe("Market value of property held for flipping/sale. 100% zakatable as trade goods."),
    land_banking: z.number().nonnegative().optional().describe("Value of undeveloped land held for future appreciation. Some methodologies count all of it, others none until it is sold."),
    rental_income: z.number().nonnegative().optional().describe("Net rental income received and still held (not the property value itself). Some methodologies give it its own rate, so rent held in a bank account belongs here. It is added to cash, so cash must exclude any amount entered here."),

    // ─── Business ────────────────────────────────────────────
    business_cash: z.number().nonnegative().optional().describe("Business cash, accounts receivable, and liquid business assets. Unpaid invoices for services belong in business_service_receivables."),
    business_service_receivables: z.number().nonnegative().optional().describe("Money owed to the business for services, not goods. Most methods count it like other receivables. An amount counted here is not also in business_cash."),
    business_inventory: z.number().nonnegative().optional().describe("Value of business inventory/merchandise for sale. Zakatable as trade goods."),

    // ─── Illiquid Assets ─────────────────────────────────────
    illiquid_assets: z.number().nonnegative().optional().describe("Value of other illiquid assets (collectibles, equipment for trade, etc)."),
    livestock: z.number().nonnegative().optional().describe("Value of livestock held for trade (not personal use animals)."),

    // ─── Debt Owed TO You ────────────────────────────────────
    good_debt_owed: z.number().nonnegative().optional().describe("Money owed TO the user that is collectible (borrower is willing and able to repay). Most methodologies count it every year. Maliki counts a loan once, when it is repaid."),
    bad_debt_recovered: z.number().nonnegative().optional().describe("Bad debt that was recovered this year. Zakatable in the year of recovery."),
    bad_debt_years: z.number().int().min(1).max(100).optional().describe("How many full years bad_debt_recovered was owed, counting this one. Some methods, such as Shafi'i, count each of them. Others count one year. Omit it if unknown. One year is then counted, and the result says so."),

    // ─── Liabilities (Deductions) ────────────────────────────
    loans: z.number().nonnegative().optional().describe("Optional: not needed when the user mentioned no debts. ONLY include immediate debts due NOW (credit cards, bills past due). DO NOT include long-term mortgage/student loan balances. A loan balance alone does not show how much is due now. Only the user knows."),
    unpaid_bills: z.number().nonnegative().optional().describe("Unpaid bills and invoices currently due."),
    monthly_mortgage: z.number().nonnegative().optional().describe("ONE month's payment for the primary residence mortgage. The calculator multiplies it by 12 where the methodology allows that."),
    student_loans: z.number().nonnegative().optional().describe("ONE month's student loan payment, never the total balance or a yearly sum. Some methodologies deduct 12 of these payments, and the calculator multiplies for you. In the UK, only a loan that is being repaid now."),
    property_tax: z.number().nonnegative().optional().describe("Property tax payments due."),
    living_expenses: z.number().nonnegative().optional().describe("ONE month of basic living expenses. Each methodology decides whether it is deducted."),
};

const financialSchema = z.object(financialFields);
export type FinancialInput = z.infer<typeof financialSchema>;

/** Names two overlapping amounts, if both were sent. Counting only one would silently understate Zakat. */
export function findConflict(input: FinancialInput, retirementTotalField = 'retirement_total'): string | null {
    if ((input.plan_529_growth || 0) > (input.plan_529_balance || 0)) {
        return 'plan_529_growth is the part of plan_529_balance that is growth, so it cannot be more than plan_529_balance. Send the full balance in plan_529_balance.';
    }
    const detailedRetirement = (input.roth_ira_contributions || 0) + (input.roth_ira_earnings || 0) + (input.traditional_ira || 0) + (input.four_oh_one_k || 0)
        + FUND_FIELDS.reduce((sum, [, field]) => sum + (input[field] || 0), 0);
    const conflict =
        input.gold_value && input.gold_grams ? 'gold_value or gold_grams'
            : input.silver_value && input.silver_grams ? 'silver_value or silver_grams'
                : input.retirement_total && detailedRetirement ? `${retirementTotalField} or the individual account fields (four_oh_one_k, traditional_ira, roth_ira_contributions, roth_ira_earnings, or the pension fields)`
                    : null;
    return conflict && `Conflicting amounts: send ${conflict}, not both. Combine separate holdings into one amount.`;
}

/**
 * Said in both calculation tools' descriptions, because clients other than ChatGPT never see SKILL.md.
 * These are facts about the tools. Anthropic's directory rejects descriptions that tell Claude how to behave.
 */
export const INPUT_RULES =
    "Some fields depend on a detail only the user knows: whether investments are held long term, actively traded or split, whether metal is worn, and how much debt is due now. " +
    "Every amount in a call is in one currency, and nothing is converted. " +
    "Fields for anything the user did not mention, including debts, are optional. Leaving out an amount they did mention makes the result a subtotal. " +
    "Each call stands alone: a follow-up needs every confirmed amount again, with the currency, the method, any nisab choice and the retirement answers. A rejected call leaves the previous estimate valid.";

/** Says that a combined pension was counted like a fund of shares. Other types of fund count at other rates. */
export function pensionFundNote({ retirement_total, currency }: FinancialInput): string | null {
    const country = countryOf(currency);
    if (!retirement_total || !combinedPension(country)) return null;
    return `The ${formatMoney(retirement_total, currency, { digits: 3 })} in ${country.retirement.name} was treated as a fund of shares, because the type of fund was not given. The pension fields take other types of fund.`;
}

/** States what an amount was taken to be, in case nobody asked. */
export function treatmentNotes(input: FinancialInput, passiveRates: number[]): string[] {
    const show = (n: number) => formatMoney(n, input.currency, { digits: 3 });
    return [
        ...(input.stocks && passiveRates.some((rate) => rate !== 1)
            ? [`The ${show(input.stocks)} in stocks was treated as held long term. Any part that is actively traded, in bonds or in a fund that holds gold counts in full.`] : []),
        ...(input.gold_grams && input.gold_karat === undefined
            ? [`The ${input.gold_grams.toLocaleString('en-US')} g of gold was valued as pure 24 karat. Lower purity is worth less, and gold_karat adjusts for it.`] : []),
        ...(input.dividends && input.cash
            ? [`The ${show(input.dividends)} in dividends was added to the ${show(input.cash)} in cash. Any part that is also in the cash balance is counted twice until it is taken out of cash.`] : []),
        ...(input.rental_income && input.cash
            ? [`The ${show(input.rental_income)} in rental income was added to the ${show(input.cash)} in cash. Any part that is also in the cash balance is counted twice until it is taken out of cash.`] : []),
        ...[pensionFundNote(input)].filter((note) => note !== null),
        ...(input.loans ? [`The ${show(input.loans)} in loans was treated as due now. A long-term balance does not belong there.`] : []),
    ];
}

type RetirementAccessInput = Pick<FinancialInput, 'over_59_half' | 'first_retirement_access_year'>;

/** Age is sensitive, so the tools only ever learn which side of 59½ the user is on. */
export function retirementAccess(input: RetirementAccessInput) {
    return {
        isOver59Half: !!(input.over_59_half || input.first_retirement_access_year),
        isFirstRetirementAccessYear: !!input.first_retirement_access_year,
    };
}

export const UNDER_59_HALF_ASSUMED =
    "The retirement accounts were assessed as if the user is under 59½, because over_59_half was not given. If you have not asked, ask only \"Are you under 59½, or not?\", never their exact age. If they are 59½ or older, run this again with over_59_half, and with first_retirement_access_year if this is their first Zakat year since then.";

/** Whether a method treats retirement accounts differently from 59½. A method that counts the full balance doesn't. */
const dependsOnAge = (madhab: string) =>
    ['net_accessible', 'conditional_age'].includes(ZAKAT_PRESETS[madhab].assets.retirement.zakatability);

/**
 * Tells the model that a retirement balance was assessed without knowing which side of 59½ the user is on.
 * With `madhabs`, only when that changes the amount in one of those methods.
 */
export function retirementAccessNote(input: FinancialInput, madhabs?: readonly string[]): string | null {
    if (madhabs && !madhabs.some(dependsOnAge)) return null;
    const isLocked = getAccounts(countryOf(input.currency), 'locked').length > 0;
    const retirement = (isLocked && input.retirement_total || 0) + (input.roth_ira_earnings || 0) + (input.traditional_ira || 0) + (input.four_oh_one_k || 0);
    const answered = input.over_59_half !== undefined || input.first_retirement_access_year;
    return retirement && !answered ? UNDER_59_HALF_ASSUMED : null;
}

/** The pension of a country that counts pensions by type of fund, and by nothing else. */
const combinedPension = (country: Country) => {
    const [account] = getAccounts(country, 'locked', 'fund_pension');
    return account?.kind === 'fund_pension' ? account : undefined;
};

/** Puts one combined balance where the website's quick estimate puts it: in the country's main account. */
function combinedRetirement(country: Country, amount: number): Partial<ZakatFormData> {
    const [account] = getAccounts(country, 'locked', 'fund_pension');
    if (!account) return {};
    if (account.kind === 'fund_pension') return { pensionFunds: { equity: amount } };
    return account.field ? { [account.field]: amount } : { countryAccounts: { [getAccountKey(country, account)]: amount } };
}

function pensionFunds(input: FinancialInput): Partial<ZakatFormData> {
    const funds = FUND_FIELDS.flatMap(([type, field]) => (input[field] ? [[type, input[field]]] : []));
    return funds.length ? { pensionFunds: Object.fromEntries(funds) } : {};
}

/** What must be true for the debts that a method took off, which the server can't check. */
export const debtNotes = (data: ZakatFormData): string[] =>
    getDebtConditions(data).map((text) => `${ZAKAT_PRESETS[data.madhab].meta.name}: ${text}`);

export function toFormData(
    input: FinancialInput,
    prices: MetalPrices,
    madhab: (typeof MADHAB_IDS)[number],
    nisabStandard?: 'silver' | 'gold',
): ZakatFormData {
    const goldValue = input.gold_value || (input.gold_grams ? input.gold_grams * (input.gold_karat ?? 24) / 24 * perGram(prices.gold) : 0);
    const silverValue = input.silver_value || (input.silver_grams ? input.silver_grams * perGram(prices.silver) : 0);

    const country = countryOf(input.currency);

    return {
        ...defaultFormData,
        country: country.meta.code,
        currency: country.currency.code,
        // Liquid Assets
        checkingAccounts: input.cash,

        // Precious Metals
        goldInvestmentValue: goldValue,
        goldJewelryValue: input.gold_jewelry || 0,
        silverInvestmentValue: silverValue,
        silverJewelryValue: input.silver_jewelry || 0,

        // Crypto
        cryptoCurrency: input.crypto || 0,
        cryptoTrading: input.crypto_trading || 0,
        stakedAssets: input.staked_assets || 0,
        stakedRewardsVested: input.staked_rewards || 0,
        liquidityPoolValue: input.liquidity_pool || 0,
        hasCrypto: !!(input.crypto || input.crypto_trading || input.staked_assets || input.staked_rewards || input.liquidity_pool),

        // Investments
        activeInvestments: input.active_trading || 0,
        passiveInvestmentsValue: input.stocks || 0,
        ...(input.bonds ? { investmentFunds: { fixed_income: input.bonds } } : {}),
        reitsValue: input.reits || 0,
        dividends: input.dividends || 0,

        // Retirement
        fourOhOneKVestedBalance: input.four_oh_one_k || 0,
        rothIRAContributions: input.roth_ira_contributions || 0,
        rothIRAEarnings: input.roth_ira_earnings || 0,
        traditionalIRABalance: input.traditional_ira || 0,
        hsaBalance: input.hsa_balance || 0,
        ...pensionFunds(input),
        ...(input.retirement_total ? combinedRetirement(country, input.retirement_total) : {}),
        educationSavings: input.plan_529_balance || 0,
        ...(input.plan_529_growth !== undefined && { educationSavingsGrowth: input.plan_529_growth }),
        ...retirementAccess(input),

        // Trusts
        revocableTrustValue: input.revocable_trust || 0,
        irrevocableTrustValue: input.irrevocable_trust || 0,
        irrevocableTrustAccessible: !!(input.irrevocable_trust && input.irrevocable_trust > 0),
        hasTrusts: !!(input.revocable_trust || input.irrevocable_trust),

        // Real Estate
        realEstateForSale: input.real_estate_for_sale || 0,
        landBankingValue: input.land_banking || 0,
        rentalPropertyIncome: input.rental_income || 0,
        hasRealEstate: !!(input.real_estate_for_sale || input.land_banking || input.rental_income),

        // Business
        businessCashAndReceivables: input.business_cash || 0,
        businessInventory: input.business_inventory || 0,
        ...(input.business_service_receivables ? { businessServiceReceivables: input.business_service_receivables } : {}),
        hasBusiness: !!(input.business_cash || input.business_inventory || input.business_service_receivables),

        // Illiquid Assets
        illiquidAssetsValue: input.illiquid_assets || 0,
        livestockValue: input.livestock || 0,
        hasIlliquidAssets: !!(input.illiquid_assets || input.livestock),

        // Debt Owed To You
        goodDebtOwedToYou: input.good_debt_owed || 0,
        badDebtRecovered: input.bad_debt_recovered || 0,
        ...(input.bad_debt_years && { badDebtYears: input.bad_debt_years }),
        hasDebtOwedToYou: !!(input.good_debt_owed || input.bad_debt_recovered),

        // Liabilities
        creditCardBalance: input.loans || 0,
        unpaidBills: input.unpaid_bills || 0,
        monthlyMortgage: input.monthly_mortgage || 0,
        studentLoansDue: input.student_loans || 0,
        propertyTax: input.property_tax || 0,
        hasTaxPayments: !!input.property_tax,
        monthlyLivingExpenses: input.living_expenses || 0,

        // Preferences
        madhab,
        nisabStandard: nisabStandard || ZAKAT_PRESETS[madhab].thresholds.nisab.default_standard,
        hasPreciousMetals: !!(goldValue || input.gold_jewelry || silverValue || input.silver_jewelry),
    };
}
