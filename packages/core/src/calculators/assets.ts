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

import { debugLog } from '../debug';
import {
    ZakatFormData,
    AssetBreakdown,
    EnhancedAssetBreakdown,
    AssetItem,
    FundAmounts,
    FundType,
} from '../zakatTypes';
import { ZakatMethodologyConfig } from '../config/types';
import { ASSET_COLORS, RETIREMENT_QUESTION_AGE, defaultFormData } from './utils';
import { calculateLiabilityDeductions, calculateTotalLiabilities } from './liabilities';
import { DEFAULT_CONFIG, RULE_DEFAULTS } from '../config/defaults';
import { FUND_TYPES } from '../config/schema';
import { type AccountKind, type Country, type CountryAccount, COUNTRIES, applyLaw, getAccountAmount, getAccounts, getCountry, getEducationCountry } from '../config/countries';

const DEFAULTS = RULE_DEFAULTS.retirement;

// =============================================================================
// Enhanced Retirement Calculation Logic (ZMCS v1.0)
// =============================================================================
//
// This function calculates the zakatable amount for a single retirement account
// based on the methodology config. It handles 6 zakatability modes:
//
//   1. 'exempt'              — Always 0 (e.g., some opinions on restricted plans)
//   2. 'deferred_upon_access' — 0 until funds are withdrawn (Māl ḍimār strict view)
//   3. 'conditional_age'     — Exempt below threshold, then post_threshold_method applies
//   4. 'full'                — 100% of vested balance (Imam Tahir Anwar / strong ownership)
//   5. 'net_accessible'      — Balance minus taxes and penalties (AMJA / majority)
//   6. 'underlying_assets'   — Zakatable share of what the fund holds, at any age (v1.2.0)
//
// For 'conditional_age' mode (Bradford), once age threshold is met:
//   - 'net_accessible': Standard net-of-tax calculation
//   - 'proxy_rate': Flat percentage of market value (Bradford's 30% rule)
//   - 'full': Full balance
//
export function calculateRetirementAccessible(
    vestedBalance: number,
    age: number,
    taxRate: number,
    config: ZakatMethodologyConfig,
    withdrawalAllowed: boolean = true,
    withdrawalLimit: number = 1.0,
    /** Roth earnings: no income tax is deducted from roth_earnings_tax_free_age */
    taxFree: boolean = false
): number {
    const rules = config.assets.retirement;

    // 1. Exempt — No Zakat on this account
    if (rules.zakatability === 'exempt') {
        debugLog('[ZMCS Retirement] Method: exempt → 0');
        return 0;
    }

    // 2. Deferred Upon Access — Zakat only when funds are withdrawn
    if (rules.zakatability === 'deferred_upon_access') {
        debugLog('[ZMCS Retirement] Method: deferred_upon_access → 0');
        return 0;
    }

    // 3. Conditional Age (Bradford) — Exempt below threshold age
    if (rules.zakatability === 'conditional_age') {
        const threshold = rules.exemption_age ?? DEFAULTS.exemption_age;
        if (age < threshold) {
            debugLog(`[ZMCS Retirement] Method: conditional_age, age ${age} < ${threshold} → exempt (0)`);
            return 0;
        }

        // Age threshold met — apply post-threshold method
        const postMethod = rules.post_threshold_method ?? DEFAULTS.post_threshold_method;

        if (postMethod === 'proxy_rate') {
            const proxyRate = rules.post_threshold_rate ?? DEFAULTS.post_threshold_rate;
            const result = vestedBalance * proxyRate;
            debugLog(`[ZMCS Retirement] Method: conditional_age → proxy_rate (${proxyRate}), balance ${vestedBalance} → ${result}`);
            return result;
        }

        if (postMethod === 'full') {
            debugLog(`[ZMCS Retirement] Method: conditional_age → full, balance ${vestedBalance}`);
            return vestedBalance;
        }

        // Default: net_accessible (fall through to net_accessible logic below)
        debugLog(`[ZMCS Retirement] Method: conditional_age → net_accessible`);
    }

    // 4. Full Amount (Imam Tahir Anwar / Strong Ownership)
    if (rules.zakatability === 'full') {
        debugLog(`[ZMCS Retirement] Method: full → ${vestedBalance}`);
        return vestedBalance;
    }

    // 6. Underlying Assets — these balances have no fund type, so the unspecified rate applies
    if (rules.zakatability === 'underlying_assets') {
        return vestedBalance * (rules.unspecified_fund_rate ?? DEFAULTS.unspecified_fund_rate);
    }

    // 5. Net Accessible (AMJA / Majority / Fallthrough from conditional_age)
    // Zakat on what you could put in your pocket today

    // If withdrawal is strictly forbidden by employer/plan
    if (!withdrawalAllowed) {
        debugLog('[ZMCS Retirement] Method: net_accessible, withdrawal forbidden → 0');
        return 0;
    }

    // Apply withdrawal limit (e.g., employer caps early withdrawal at 50%)
    const accessiblePrincipal = vestedBalance * withdrawalLimit;

    const pensionVestedRate = rules.pension_vested_rate ?? DEFAULTS.pension_vested_rate;
    const ratedPrincipal = accessiblePrincipal * pensionVestedRate;

    const penalty = age < (rules.penalty_free_age ?? DEFAULTS.penalty_free_age) ? (rules.penalty_rate ?? DEFAULTS.penalty_rate) : 0;
    const effectiveTaxRate = getRetirementTaxRate(age, taxRate, config, taxFree);

    // Net factor = 1 - (tax + penalty), floored at 0
    const netFactor = Math.max(0, 1 - (effectiveTaxRate + penalty));
    const result = ratedPrincipal * netFactor;

    debugLog(`[ZMCS Retirement] Method: net_accessible, balance ${vestedBalance}, limit ${withdrawalLimit}, vestedRate ${pensionVestedRate}, tax ${effectiveTaxRate}, penalty ${penalty} → ${result}`);
    return result;
}

/** Income tax rate to deduct: none on Roth earnings once the methodology treats them as tax-free. */
function getRetirementTaxRate(age: number, taxRate: number, config: ZakatMethodologyConfig, isRothEarnings: boolean): number {
    if (isRothEarnings && age >= (config.assets.retirement.roth_earnings_tax_free_age ?? DEFAULTS.roth_earnings_tax_free_age)) return 0;
    return getIncomeTaxRate(taxRate, config);
}

/** The person's own income tax rate, or the methodology's flat one. */
export function getIncomeTaxRate(taxRate: number, { assets: { retirement: rules } }: ZakatMethodologyConfig): number {
    return rules.tax_rate_source === 'flat_rate' ? rules.flat_tax_rate ?? DEFAULTS.flat_tax_rate : taxRate;
}

/**
 * Age to use for retirement rules. The website only asks "Are you over 59½?" (isOver59Half),
 * as do the MCP tools. A saved report can carry an age, so either one can say the threshold is met.
 * A methodology with a later age than that needs the person's exact age.
 */
export function getRetirementAge(data: Pick<ZakatFormData, 'age' | 'isOver59Half'>): number {
    return data.isOver59Half ? Math.max(data.age, RETIREMENT_QUESTION_AGE) : data.age;
}

/** Age to use for an employer's plan. One that became penalty-free when the person left counts as past the age thresholds. */
function getEmployerPlanAge(data: ZakatFormData, { assets: { retirement: rules } }: ZakatMethodologyConfig): number {
    const age = getRetirementAge(data);
    if (!isPenaltyFreeBySeparation(data, rules)) return age;
    return Math.max(age, rules.penalty_free_age ?? DEFAULTS.penalty_free_age, rules.exemption_age ?? DEFAULTS.exemption_age);
}

/** The answer to "Are you over {age}?", as updates to the form. A country's law says which age. */
export function answerAge(data: ZakatFormData, age: number, isOver: boolean): Partial<ZakatFormData> {
    if (isOver) return age === RETIREMENT_QUESTION_AGE ? { isOver59Half: true } : { age: Math.max(data.age, age) };
    return {
        ...(age <= RETIREMENT_QUESTION_AGE && { isOver59Half: false }),
        // An age from a report link would otherwise keep the answer on
        ...(data.age >= age && { age: Math.min(defaultFormData.age, age - 1) }),
        isFirstRetirementAccessYear: false,
    };
}

/** Zakatable amount of an employer's plan. Only the part from an employer they left can be penalty-free early. */
export function calculateEmployerPlansZakatable(balance: number, data: ZakatFormData, config: ZakatMethodologyConfig): number {
    const fromThatEmployer = Math.min(data.separatedPlanBalance || balance, balance);
    return calculateRetirementZakatable(fromThatEmployer, data, config, { employerPlan: true })
        + calculateRetirementZakatable(balance - fromThatEmployer, data, config);
}

function isPenaltyFreeBySeparation({ employerSeparationAge }: ZakatFormData, { separation_age }: ZakatMethodologyConfig['assets']['retirement']): boolean {
    return !!employerSeparationAge && separation_age !== undefined && employerSeparationAge >= separation_age;
}

/**
 * Whether the one-time assessment on newly accessible retirement funds applies (Bradford).
 * It replaces the yearly method for that year only.
 */
export function isFirstAccessAssessment(data: ZakatFormData, config: ZakatMethodologyConfig, { employerPlan = false }: { employerPlan?: boolean } = {}): boolean {
    const rules = config.assets.retirement;
    return rules.zakatability === 'conditional_age'
        && rules.first_access_method === 'net_of_tax'
        && !!data.isFirstRetirementAccessYear
        && (employerPlan ? getEmployerPlanAge(data, config) : getRetirementAge(data)) >= (rules.exemption_age ?? DEFAULTS.exemption_age);
}

/**
 * Zakatable amount of a tax-deferred balance, or of Roth earnings (taxFree). Those are tax-free from
 * roth_earnings_tax_free_age, which assumes that the person's first Roth IRA is at least five years
 * old. Nobody asks them. An employerPlan can be penalty-free earlier than the person's other accounts.
 */
export function calculateRetirementZakatable(
    balance: number,
    data: ZakatFormData,
    config: ZakatMethodologyConfig,
    { taxFree = false, employerPlan = false }: { taxFree?: boolean; employerPlan?: boolean } = {}
): number {
    const age = employerPlan ? getEmployerPlanAge(data, config) : getRetirementAge(data);
    if (isFirstAccessAssessment(data, config, { employerPlan })) {
        return balance * Math.max(0, 1 - getRetirementTaxRate(age, data.estimatedTaxRate, config, taxFree));
    }
    return calculateRetirementAccessible(balance, age, data.estimatedTaxRate, config, data.retirementWithdrawalAllowed, data.retirementWithdrawalLimit, taxFree);
}

const FUND_LABELS: Record<FundType, string> = {
    equity: 'Equity', shariah: 'Shariah', property: 'Property', mixed: 'Mixed Assets', fixed_income: 'Bond', gold: 'Gold',
};

function fundItems(amounts: FundAmounts | undefined, suffix: string, rateOf: (type: FundType) => number): AssetItem[] {
    return FUND_TYPES.flatMap((type) => {
        const value = amounts?.[type] ?? 0;
        const rate = rateOf(type);
        return value > 0 ? [{ name: `${FUND_LABELS[type]} ${suffix}`, value, zakatablePercent: rate, zakatableAmount: value * rate }] : [];
    });
}

/** Share of a long-term fund that counts. A type the methodology does not address follows its rule for passive investments. */
function getFundRate(type: FundType, config: ZakatMethodologyConfig): number {
    return config.assets.investments.fund_rates?.[type] ?? getPassiveRate(config);
}

/** Long-term funds by type. */
function investmentFundItems(data: ZakatFormData, config: ZakatMethodologyConfig): AssetItem[] {
    return fundItems(data.investmentFunds, 'Funds', (type) => getFundRate(type, config));
}

/** Share of long-term holdings that counts. 'income_only' counts their dividends instead, and 'upon_sale' what they are sold for. */
export function getPassiveRate({ assets: { investments: { passive_investments: passive } } }: ZakatMethodologyConfig): number {
    return passive.treatment === 'income_only' || passive.treatment === 'upon_sale' ? 0 : passive.rate;
}

/** Share of a bad debt that counts in the year it is repaid. */
export function getRecoveredDebtRate({ assets: { debts_owed_to_user: debts } }: ZakatMethodologyConfig): number {
    return debts.bad_debt_on_recovery ? debts.bad_debt_recovery_rate ?? RULE_DEFAULTS.debts_owed_to_user.bad_debt_recovery_rate : debts.bad_debt_rate;
}

/** Pensions by fund type. Only the 'underlying_assets' method has a rule for them. */
function pensionFundItems(data: ZakatFormData, config: ZakatMethodologyConfig): AssetItem[] {
    const { zakatability, fund_rates, unspecified_fund_rate } = config.assets.retirement;
    if (zakatability !== 'underlying_assets') return [];
    return fundItems(data.pensionFunds, 'Pension', (type) => fund_rates?.[type] ?? unspecified_fund_rate ?? DEFAULTS.unspecified_fund_rate);
}

/** Amounts the methodology has no rule for. They are left out of the total, which makes it a subtotal. */
export function calculateUnassessedAssets(data: ZakatFormData, config: ZakatMethodologyConfig = DEFAULT_CONFIG): AssetItem[] {
    const pensions = config.assets.retirement.zakatability === 'underlying_assets' ? [] : fundItems(data.pensionFunds, 'Pension', () => 0);
    const education = config.assets.education_savings ? [] : educationItems(data, () => 0);
    return [...pensions, ...education].map(({ name, value }) => ({ name, value }));
}

/** What the methodology counts of an education savings plan. 0 if it has no rule, see calculateUnassessedAssets. */
export function calculateEducationZakatable(data: ZakatFormData, config: ZakatMethodologyConfig = DEFAULT_CONFIG): number {
    const { educationSavings: balance, educationSavingsGrowth = 0 } = data;
    switch (config.assets.education_savings?.zakatability) {
        case 'full':
            return balance;
        case 'net_accessible': {
            // What was put in comes back untaxed, so tax and the penalty only come off the growth
            const growth = Math.min(balance, educationSavingsGrowth);
            const penalty = getEducationCountry(data)?.education_savings?.law.growth_penalty_rate ?? 0;
            return balance - growth * Math.min(1, getIncomeTaxRate(data.estimatedTaxRate, config) + penalty);
        }
        default:
            return 0;
    }
}

function educationItems(data: ZakatFormData, count: (balance: number) => number): AssetItem[] {
    const { educationSavings: value } = data;
    if (!(value > 0)) return [];
    const zakatableAmount = count(value);
    return [{ name: getEducationCountry(data)?.education_savings?.name ?? 'Education Savings', value, zakatableAmount, zakatablePercent: zakatableAmount / value }];
}

/** The country whose pensions are counted by fund type: the person's own if it has them. */
export function getFundPensionCountry(data: Pick<ZakatFormData, 'country' | 'currency'>): Country | undefined {
    return [getCountry(data), ...COUNTRIES].find(country => getAccounts(country, 'fund_pension').length > 0);
}

/**
 * What the methodology counts of an account, by its kind and the law of its country. Pensions by fund
 * type are not here, because each type has its own rate.
 */
export function calculateAccountZakatable(amount: number, account: CountryAccount, country: Country, data: ZakatFormData, methodology: ZakatMethodologyConfig): number {
    const config = applyLaw(methodology, country);
    const rules = config.assets.retirement;
    switch (account.kind) {
        case 'locked':
            return account.employer_plan ? calculateEmployerPlansZakatable(amount, data, config) : calculateRetirementZakatable(amount, data, config);
        case 'contributions':
            return amount * (rules.roth_contributions_rate ?? DEFAULTS.roth_contributions_rate);
        case 'growth':
            return rules.roth_earnings_follow_traditional === false
                ? amount * (rules.roth_earnings_rate ?? DEFAULTS.roth_earnings_rate)
                : calculateRetirementZakatable(amount, data, config, { taxFree: true });
        case 'open':
            return amount * (rules.hsa_rate ?? getDistributionsRate(rules));
        case 'fund_pension':
            return 0;
    }
}

/** Share of money already taken out of an account that counts */
const getDistributionsRate = (rules: ZakatMethodologyConfig['assets']['retirement']) =>
    rules.distributions_always_zakatable === false ? 0 : rules.distributions_rate ?? DEFAULTS.distributions_rate;

/** The accounts of these kinds, in every country. An amount still counts after the person moved. */
function accountItems(data: ZakatFormData, config: ZakatMethodologyConfig, ...kinds: AccountKind[]): AssetItem[] {
    return COUNTRIES.flatMap(country => getAccounts(country, ...kinds).flatMap(account => {
        const value = getAccountAmount(data, country, account);
        if (!(value > 0)) return [];
        const zakatableAmount = calculateAccountZakatable(value, account, country, data, config);
        return [{ name: account.name, value, zakatableAmount, zakatablePercent: zakatableAmount / value }];
    }));
}

/** Counted wealth. It is the sum of the itemized report, so each rule is applied in one place and the two can't disagree. */
export function calculateTotalAssets(data: ZakatFormData, config: ZakatMethodologyConfig = DEFAULT_CONFIG): number {
    const { exempt: _exempt, ...categories } = calculateAssetCategories(data, 0, config);
    return Object.values(categories).reduce((sum, category) => sum + category.zakatableAmount, 0);
}

export function calculateEnhancedAssetBreakdown(
    data: ZakatFormData,
    netZakatableWealth: number,
    config: ZakatMethodologyConfig = DEFAULT_CONFIG
): EnhancedAssetBreakdown {
    const { exempt, ...categories } = calculateAssetCategories(data, netZakatableWealth, config);
    // Liabilities, at the amount this methodology deducts
    const items = calculateLiabilityDeductions(data, config);
    return {
        ...categories,
        liabilities: { label: 'Deductions', color: ASSET_COLORS.liabilities, total: items.reduce((s, i) => s + i.value, 0), items },
        exempt,
    };
}

/** Every asset at the share this methodology counts. Each asset rule is applied here and nowhere else. */
function calculateAssetCategories(
    data: ZakatFormData,
    netZakatableWealth: number,
    config: ZakatMethodologyConfig
): Omit<EnhancedAssetBreakdown, 'liabilities'> {
    // Helper to compute percent of net zakatable
    const pctOfNet = (amount: number) =>
        netZakatableWealth > 0 ? amount / netZakatableWealth : 0;

    // Liquid Assets
    const liquidItems: AssetItem[] = [];
    const cashRate = config.assets.cash.zakatable ? config.assets.cash.rate : 0;
    if (data.checkingAccounts > 0) liquidItems.push({ name: 'Checking Accounts', value: data.checkingAccounts, zakatablePercent: cashRate, zakatableAmount: data.checkingAccounts * cashRate });
    if (data.savingsAccounts > 0) liquidItems.push({ name: 'Savings Accounts', value: data.savingsAccounts, zakatablePercent: cashRate, zakatableAmount: data.savingsAccounts * cashRate });
    if (data.cashOnHand > 0) liquidItems.push({ name: 'Cash on Hand', value: data.cashOnHand, zakatablePercent: cashRate, zakatableAmount: data.cashOnHand * cashRate });
    if (data.digitalWallets > 0) liquidItems.push({ name: 'Digital Wallets', value: data.digitalWallets, zakatablePercent: cashRate, zakatableAmount: data.digitalWallets * cashRate });
    if (data.foreignCurrency > 0) liquidItems.push({ name: 'Foreign Currency', value: data.foreignCurrency, zakatablePercent: cashRate, zakatableAmount: data.foreignCurrency * cashRate });
    const liquidTotal = liquidItems.reduce((s, i) => s + i.value, 0);
    const liquidZakatable = liquidItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Precious Metals
    const metalsItems: AssetItem[] = [];
    const metals = config.assets.precious_metals;

    if (data.hasPreciousMetals) {
        if (data.goldInvestmentValue > 0) {
            metalsItems.push({
                name: 'Gold Investment',
                value: data.goldInvestmentValue,
                zakatablePercent: metals.investment_gold_rate,
                zakatableAmount: data.goldInvestmentValue * metals.investment_gold_rate
            });
        }
        if (data.goldJewelryValue > 0) {
            metalsItems.push({
                name: 'Gold Jewelry',
                value: data.goldJewelryValue,
                zakatablePercent: metals.jewelry.zakatable ? metals.jewelry.rate : 0,
                zakatableAmount: metals.jewelry.zakatable ? data.goldJewelryValue * metals.jewelry.rate : 0
            });
        }
        if (data.silverInvestmentValue > 0) {
            metalsItems.push({
                name: 'Silver Investment',
                value: data.silverInvestmentValue,
                zakatablePercent: metals.investment_silver_rate,
                zakatableAmount: data.silverInvestmentValue * metals.investment_silver_rate
            });
        }
        if (data.silverJewelryValue > 0) {
            metalsItems.push({
                name: 'Silver Jewelry',
                value: data.silverJewelryValue,
                zakatablePercent: metals.jewelry.zakatable ? metals.jewelry.rate : 0,
                zakatableAmount: metals.jewelry.zakatable ? data.silverJewelryValue * metals.jewelry.rate : 0
            });
        }
    }
    const metalsTotal = metalsItems.reduce((s, i) => s + i.value, 0);
    const metalsZakatable = metalsItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Crypto
    const cryptoItems: AssetItem[] = [];
    const crypto = config.assets.crypto;
    if (data.hasCrypto) {
        if (data.cryptoCurrency > 0) cryptoItems.push({ name: 'Bitcoin/Ethereum', value: data.cryptoCurrency, zakatablePercent: crypto.currency_rate, zakatableAmount: data.cryptoCurrency * crypto.currency_rate });
        if (data.cryptoTrading > 0) cryptoItems.push({ name: 'Trading Altcoins', value: data.cryptoTrading, zakatablePercent: crypto.trading_rate, zakatableAmount: data.cryptoTrading * crypto.trading_rate });
        if (data.stakedAssets > 0) cryptoItems.push({ name: 'Staked Assets', value: data.stakedAssets, zakatablePercent: crypto.staking.principal_rate, zakatableAmount: data.stakedAssets * crypto.staking.principal_rate });
        if (data.stakedRewardsVested > 0) cryptoItems.push({ name: 'Staking Rewards', value: data.stakedRewardsVested, zakatablePercent: crypto.staking.rewards_rate, zakatableAmount: data.stakedRewardsVested * crypto.staking.rewards_rate });
        const lpRate = crypto.liquidity_pool_rate ?? crypto.trading_rate;
        if (data.liquidityPoolValue > 0) cryptoItems.push({ name: 'Liquidity Pools', value: data.liquidityPoolValue, zakatablePercent: lpRate, zakatableAmount: data.liquidityPoolValue * lpRate });
    }
    const cryptoTotal = cryptoItems.reduce((s, i) => s + i.value, 0);
    const cryptoZakatable = cryptoItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Investments
    const investmentItems: AssetItem[] = [];
    const inv = config.assets.investments;

    if (data.activeInvestments > 0) investmentItems.push({ name: 'Active Investments', value: data.activeInvestments, zakatablePercent: inv.active_trading_rate, zakatableAmount: data.activeInvestments * inv.active_trading_rate });
    if (data.passiveInvestmentsValue > 0) investmentItems.push({
        name: 'Passive Investments',
        value: data.passiveInvestmentsValue,
        zakatablePercent: getPassiveRate(config),
        zakatableAmount: data.passiveInvestmentsValue * getPassiveRate(config)
    });

    investmentItems.push(...investmentFundItems(data, config));

    // Dividends
    let divZakatable = 0;
    let divPercent = 0;
    if (data.dividends > 0) {
        if (inv.dividends.zakatable) {
            divZakatable = data.dividends;
            if (inv.dividends.deduct_purification) {
                divZakatable -= (data.dividends * data.dividendPurificationPercent / 100);
            }
            divZakatable *= inv.dividends.rate ?? RULE_DEFAULTS.investments.dividends_rate;
            divPercent = divZakatable / data.dividends;
        }
        investmentItems.push({
            name: 'Dividends',
            value: data.dividends,
            zakatableAmount: divZakatable,
            zakatablePercent: divPercent
        });
    }

    // REITs
    if (data.reitsValue > 0) investmentItems.push({
        name: 'REITs (Equity)',
        value: data.reitsValue,
        zakatablePercent: inv.reits_rate,
        zakatableAmount: data.reitsValue * inv.reits_rate
    });

    const investmentGross = investmentItems.reduce((s, i) => s + i.value, 0);
    const investmentZakatable = investmentItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Retirement
    const retirementItems: AssetItem[] = [];
    const retirement = config.assets.retirement;
    retirementItems.push(...accountItems(data, config, 'contributions', 'growth', 'locked'));
    retirementItems.push(...pensionFundItems(data, config));

    // An employer match that has not vested is listed as exempt, unless the methodology counts it
    const unvestedRate = retirement.unvested_match_rate ?? DEFAULTS.unvested_match_rate;
    if (data.fourOhOneKUnvestedMatch > 0 && unvestedRate > 0) retirementItems.push({ name: '401(k) Unvested', value: data.fourOhOneKUnvestedMatch, zakatablePercent: unvestedRate, zakatableAmount: data.fourOhOneKUnvestedMatch * unvestedRate });

    // Withdrawals (already net)
    const distributionsRate = getDistributionsRate(retirement);
    if (data.iraWithdrawals > 0) retirementItems.push({ name: 'IRA Withdrawals', value: data.iraWithdrawals, zakatablePercent: distributionsRate, zakatableAmount: data.iraWithdrawals * distributionsRate });
    if (data.esaWithdrawals > 0) retirementItems.push({ name: 'ESA Withdrawals', value: data.esaWithdrawals, zakatablePercent: distributionsRate, zakatableAmount: data.esaWithdrawals * distributionsRate });
    if (data.fiveTwentyNineWithdrawals > 0) retirementItems.push({ name: '529 Withdrawals', value: data.fiveTwentyNineWithdrawals, zakatablePercent: distributionsRate, zakatableAmount: data.fiveTwentyNineWithdrawals * distributionsRate });
    retirementItems.push(...accountItems(data, config, 'open'));
    if (config.assets.education_savings) retirementItems.push(...educationItems(data, () => calculateEducationZakatable(data, config)));

    const retirementGross = retirementItems.reduce((s, i) => s + i.value, 0);
    const retirementZakatable = retirementItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Trusts
    const trustItems: AssetItem[] = [];
    const trusts = { ...RULE_DEFAULTS.trusts, ...config.assets.trusts };
    const inaccessibleTrust = data.hasTrusts && !data.irrevocableTrustAccessible ? data.irrevocableTrustValue : 0;

    if (data.hasTrusts) {
        if (data.revocableTrustValue > 0) trustItems.push({ name: 'Revocable Trust', value: data.revocableTrustValue, zakatablePercent: trusts.revocable_rate, zakatableAmount: data.revocableTrustValue * trusts.revocable_rate });
        if (data.irrevocableTrustAccessible && data.irrevocableTrustValue > 0) {
            trustItems.push({ name: 'Irrevocable Trust (Accessible)', value: data.irrevocableTrustValue, zakatablePercent: trusts.irrevocable_rate, zakatableAmount: data.irrevocableTrustValue * trusts.irrevocable_rate });
        }
    }
    // These are listed as exempt, unless the methodology counts them
    if (inaccessibleTrust > 0 && trusts.inaccessible_irrevocable_rate > 0) {
        trustItems.push({ name: 'Irrevocable Trust', value: inaccessibleTrust, zakatablePercent: trusts.inaccessible_irrevocable_rate, zakatableAmount: inaccessibleTrust * trusts.inaccessible_irrevocable_rate });
    }
    if (data.clatValue > 0 && trusts.clat_rate > 0) trustItems.push({ name: 'CLAT', value: data.clatValue, zakatablePercent: trusts.clat_rate, zakatableAmount: data.clatValue * trusts.clat_rate });
    const trustsTotal = trustItems.reduce((s, i) => s + i.value, 0);
    const trustsZakatable = trustItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Real Estate
    const realEstateItems: AssetItem[] = [];
    const re = config.assets.real_estate;
    if (data.hasRealEstate) {
        if (data.realEstateForSale > 0) {
            const rate = re.for_sale.zakatable ? re.for_sale.rate : 0;
            realEstateItems.push({ name: 'Property for Sale (Flipping)', value: data.realEstateForSale, zakatablePercent: rate, zakatableAmount: data.realEstateForSale * rate });
        }
        if (data.landBankingValue > 0) {
            const rate = re.land_banking.zakatable ? re.land_banking.rate : 0;
            realEstateItems.push({ name: 'Land Banking / Appreciation', value: data.landBankingValue, zakatablePercent: rate, zakatableAmount: data.landBankingValue * rate });
        }
        if (data.rentalPropertyIncome > 0) realEstateItems.push({ name: 'Rental Income', value: data.rentalPropertyIncome, zakatablePercent: re.rental_property.income_zakatable ? 1.0 : 0, zakatableAmount: re.rental_property.income_zakatable ? data.rentalPropertyIncome : 0 });
    }
    const realEstateTotal = realEstateItems.reduce((s, i) => s + i.value, 0);
    const realEstateZakatable = realEstateItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Business
    const businessItems: AssetItem[] = [];
    const biz = config.assets.business;
    if (data.hasBusiness) {
        if (data.businessCashAndReceivables > 0) businessItems.push({ name: 'Cash & Receivables', value: data.businessCashAndReceivables, zakatablePercent: biz.cash_receivables_rate, zakatableAmount: data.businessCashAndReceivables * biz.cash_receivables_rate });
        const serviceReceivables = data.businessServiceReceivables ?? 0;
        const serviceRate = biz.service_receivables_rate ?? biz.cash_receivables_rate;
        if (serviceReceivables > 0) businessItems.push({ name: 'Service Receivables', value: serviceReceivables, zakatablePercent: serviceRate, zakatableAmount: serviceReceivables * serviceRate });
        if (data.businessInventory > 0) businessItems.push({ name: 'Inventory', value: data.businessInventory, zakatablePercent: biz.inventory_rate, zakatableAmount: data.businessInventory * biz.inventory_rate });
    }
    const businessTotal = businessItems.reduce((s, i) => s + i.value, 0);
    const businessZakatable = businessItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Debt Owed To You
    const debtOwedItems: AssetItem[] = [];
    const debt = config.assets.debts_owed_to_user;
    if (data.hasDebtOwedToYou) {
        if (data.goodDebtOwedToYou > 0) debtOwedItems.push({ name: 'Collectible Loans', value: data.goodDebtOwedToYou, zakatablePercent: debt.good_debt_rate, zakatableAmount: data.goodDebtOwedToYou * debt.good_debt_rate });
        const recoveredRate = getRecoveredDebtRate(config);
        if (data.badDebtRecovered > 0) debtOwedItems.push({ name: 'Recovered Bad Debt', value: data.badDebtRecovered, zakatablePercent: recoveredRate, zakatableAmount: data.badDebtRecovered * recoveredRate });
    }
    const debtOwedTotal = debtOwedItems.reduce((s, i) => s + i.value, 0);
    const debtOwedZakatable = debtOwedItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Illiquid Assets
    const illiquidItems: AssetItem[] = [];
    const illiquidRate = config.assets.illiquid_assets?.rate ?? RULE_DEFAULTS.illiquid_assets.rate;
    if (data.hasIlliquidAssets) {
        if (data.illiquidAssetsValue > 0) illiquidItems.push({ name: 'Illiquid Assets', value: data.illiquidAssetsValue, zakatablePercent: illiquidRate, zakatableAmount: data.illiquidAssetsValue * illiquidRate });
        if (data.livestockValue > 0) illiquidItems.push({ name: 'Livestock', value: data.livestockValue, zakatablePercent: illiquidRate, zakatableAmount: data.livestockValue * illiquidRate });
    }
    const illiquidTotal = illiquidItems.reduce((s, i) => s + i.value, 0);
    const illiquidZakatable = illiquidItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Exempt Assets (Informational)
    const exemptItems: AssetItem[] = [];
    if (data.fourOhOneKUnvestedMatch > 0 && !unvestedRate) exemptItems.push({ name: '401(k) Unvested', value: data.fourOhOneKUnvestedMatch });
    if (data.clatValue > 0 && !trusts.clat_rate) exemptItems.push({ name: 'CLAT', value: data.clatValue });
    if (inaccessibleTrust > 0 && !trusts.inaccessible_irrevocable_rate) exemptItems.push({ name: 'Irrevocable Trust', value: inaccessibleTrust });
    const exemptTotal = exemptItems.reduce((s, i) => s + i.value, 0);

    return {
        liquidAssets: {
            label: 'Cash & Savings',
            color: ASSET_COLORS.liquid,
            total: liquidTotal,
            zakatableAmount: liquidZakatable,
            zakatablePercent: liquidTotal > 0 ? liquidZakatable / liquidTotal : 1.0,
            percentOfNetZakatable: pctOfNet(liquidZakatable),
            items: liquidItems,
        },
        preciousMetals: {
            label: 'Precious Metals',
            color: ASSET_COLORS.metals,
            total: metalsTotal,
            zakatableAmount: metalsZakatable,
            zakatablePercent: metalsTotal > 0 ? metalsZakatable / metalsTotal : 1.0,
            percentOfNetZakatable: pctOfNet(metalsZakatable),
            items: metalsItems,
        },
        crypto: {
            label: 'Crypto & Digital',
            color: ASSET_COLORS.crypto,
            total: cryptoTotal,
            zakatableAmount: cryptoZakatable,
            zakatablePercent: cryptoTotal > 0 ? cryptoZakatable / cryptoTotal : 1.0,
            percentOfNetZakatable: pctOfNet(cryptoZakatable),
            items: cryptoItems,
        },
        investments: {
            label: 'Investments',
            color: ASSET_COLORS.investments,
            total: investmentGross,
            zakatableAmount: investmentZakatable,
            zakatablePercent: investmentGross > 0 ? investmentZakatable / investmentGross : 1.0,
            percentOfNetZakatable: pctOfNet(investmentZakatable),
            items: investmentItems,
        },
        retirement: {
            label: 'Retirement',
            color: ASSET_COLORS.retirement,
            total: retirementGross,
            zakatableAmount: retirementZakatable,
            zakatablePercent: retirementGross > 0 ? retirementZakatable / retirementGross : 0,
            percentOfNetZakatable: pctOfNet(retirementZakatable),
            items: retirementItems,
        },
        trusts: {
            label: 'Trusts',
            color: ASSET_COLORS.trusts,
            total: trustsTotal,
            zakatableAmount: trustsZakatable,
            zakatablePercent: trustsTotal > 0 ? trustsZakatable / trustsTotal : 1.0,
            percentOfNetZakatable: pctOfNet(trustsZakatable),
            items: trustItems,
        },
        realEstate: {
            label: 'Real Estate',
            color: ASSET_COLORS.realEstate,
            total: realEstateTotal,
            zakatableAmount: realEstateZakatable,
            zakatablePercent: realEstateTotal > 0 ? realEstateZakatable / realEstateTotal : 1.0,
            percentOfNetZakatable: pctOfNet(realEstateZakatable),
            items: realEstateItems,
        },
        business: {
            label: 'Business',
            color: ASSET_COLORS.business,
            total: businessTotal,
            zakatableAmount: businessZakatable,
            zakatablePercent: businessTotal > 0 ? businessZakatable / businessTotal : 1.0,
            percentOfNetZakatable: pctOfNet(businessZakatable),
            items: businessItems,
        },
        debtOwedToYou: {
            label: 'Debt Owed to You',
            color: ASSET_COLORS.debtOwed,
            total: debtOwedTotal,
            zakatableAmount: debtOwedZakatable,
            zakatablePercent: debtOwedTotal > 0 ? debtOwedZakatable / debtOwedTotal : 1.0,
            percentOfNetZakatable: pctOfNet(debtOwedZakatable),
            items: debtOwedItems,
        },
        illiquidAssets: {
            label: 'Illiquid Assets',
            color: ASSET_COLORS.illiquid,
            total: illiquidTotal,
            zakatableAmount: illiquidZakatable,
            zakatablePercent: illiquidTotal > 0 ? illiquidZakatable / illiquidTotal : 1.0,
            percentOfNetZakatable: pctOfNet(illiquidZakatable),
            items: illiquidItems,
        },
        exempt: {
            label: 'Exempt Assets',
            color: ASSET_COLORS.exempt,
            total: exemptTotal,
            items: exemptItems,
        },
    };
}

// =============================================================================
// Rate Override Asset Extraction (ZMCS v1.0.1)
// =============================================================================
//
// Some methodologies (e.g., Al-Qaradawi) apply a different Zakat rate to
// specific asset classes. This function identifies assets with rate overrides
// so the main calculation can apply multi-rate logic:
//
//   standardZakat = (netWealth - overrideAssets) × globalRate
//   overrideZakat = Σ(overrideAsset × overrideRate)
//   totalZakat    = standardZakat + overrideZakat
//
// Currently supported overrides:
//   - rental_property.income_rate: Override rate for net rental income
//     (Al-Qaradawi: 10% agricultural analogy)
//

/** Represents an asset pool with a rate override distinct from the global Zakat rate. */
export interface RateOverridePool {
    /** Human-readable label for logging and reporting. */
    label: string;
    /** The asset amount in this override pool. */
    amount: number;
    /** The Zakat rate to apply to this pool (e.g., 0.10 for 10%). */
    rate: number;
}

/**
 * Extracts asset amounts that have methodology-specific rate overrides.
 * These amounts are included in totalAssets but should be taxed at their
 * specific rate rather than the global Zakat rate.
 *
 * @returns Array of override pools. Empty array if no overrides are active.
 */
export function calculateRateOverrides(
    data: ZakatFormData,
    config: ZakatMethodologyConfig = DEFAULT_CONFIG
): RateOverridePool[] {
    const overrides: RateOverridePool[] = [];

    // ── Rental Income Rate Override ──
    // If the methodology specifies a different rate for rental income
    // (e.g., Al-Qaradawi's 10% agricultural analogy), extract it.
    const rentalRateOverride = config.assets.real_estate.rental_property.income_rate;
    if (
        rentalRateOverride !== undefined &&
        data.hasRealEstate &&
        config.assets.real_estate.rental_property.income_zakatable &&
        data.rentalPropertyIncome > 0
    ) {
        // Debts come off the wealth at the global rate. What is left of them can come off the rent too.
        const otherAssets = calculateTotalAssets(data, config) - data.rentalPropertyIncome;
        const debtsLeft = config.assets.real_estate.rental_property.income_rate_after_debts
            ? Math.max(0, calculateTotalLiabilities(data, config) - otherAssets) : 0;
        const amount = Math.max(0, data.rentalPropertyIncome - debtsLeft);
        overrides.push({
            label: 'Rental Income (rate override)',
            amount,
            rate: rentalRateOverride,
        });
        debugLog(
            `[ZMCS Rate Override] Rental income: $${amount} ` +
            `at ${(rentalRateOverride * 100).toFixed(1)}% (instead of global rate)`
        );
    }

    return overrides;
}

// Deprecated in favor of enhanced breakdown but kept for backward compatibility if needed
export function calculateAssetBreakdown(data: ZakatFormData, config: ZakatMethodologyConfig = DEFAULT_CONFIG): AssetBreakdown {
    // Re-implemented to use the logic, though mostly redundant with enhanced
    const enhanced = calculateEnhancedAssetBreakdown(data, 100, config); // dummy net wealth
    return {
        liquidAssets: enhanced.liquidAssets.zakatableAmount + enhanced.preciousMetals.zakatableAmount + enhanced.crypto.zakatableAmount,
        investments: enhanced.investments.zakatableAmount,
        retirement: enhanced.retirement.zakatableAmount,
        realEstate: enhanced.realEstate.zakatableAmount,
        business: enhanced.business.zakatableAmount,
        otherAssets: enhanced.trusts.zakatableAmount + enhanced.illiquidAssets.zakatableAmount + enhanced.debtOwedToYou.zakatableAmount,
        exemptAssets: enhanced.exempt.total
    };
}

/** True when gold, including funds that hold it, is the only wealth that counts. A little cash, silver or anything else makes it a mix. */
export function ownsOnlyGold(data: ZakatFormData, totalAssets: number, config: ZakatMethodologyConfig): boolean {
    const { investment_gold_rate, jewelry } = config.assets.precious_metals;
    const metal = data.hasPreciousMetals
        ? data.goldInvestmentValue * investment_gold_rate + (jewelry.zakatable ? data.goldJewelryValue * jewelry.rate : 0) : 0;
    const gold = metal + (data.investmentFunds?.gold ?? 0) * getFundRate('gold', config);
    // Compared in whole cents, because sums of decimals can differ by a rounding error
    return gold > 0 && Math.round((totalAssets - gold) * 100) === 0 && calculateUnassessedAssets(data, config).length === 0;
}
