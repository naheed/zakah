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
import { ASSET_COLORS } from './utils';
import { calculateLiabilityDeductions } from './liabilities';
import { DEFAULT_CONFIG } from '../config/defaults';
import { FUND_TYPES } from '../config/schema';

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
    /** Roth earnings: they can be withdrawn without income tax from 59½ */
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
        const threshold = rules.exemption_age ?? 59.5;
        if (age < threshold) {
            debugLog(`[ZMCS Retirement] Method: conditional_age, age ${age} < ${threshold} → exempt (0)`);
            return 0;
        }

        // Age threshold met — apply post-threshold method
        const postMethod = rules.post_threshold_method ?? 'net_accessible';

        if (postMethod === 'proxy_rate') {
            // Bradford post-59.5: (Market Value × proxy%) 
            const proxyRate = rules.post_threshold_rate ?? 0.30;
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
        return vestedBalance * (rules.unspecified_fund_rate ?? 1);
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

    // Apply pension_vested_rate from config (e.g., 1.0 for most, could vary for custom configs)
    const pensionVestedRate = rules.pension_vested_rate ?? 1.0;
    const ratedPrincipal = accessiblePrincipal * pensionVestedRate;

    // Apply penalties (10% if under 59.5, 0% if over)
    const isUnderAge = age < 59.5;
    const penalty = isUnderAge ? (rules.penalty_rate ?? 0.10) : 0;

    // Tax rate: user-provided or flat rate override
    const effectiveTaxRate = taxFree && !isUnderAge ? 0 : rules.tax_rate_source === 'flat_rate' ? 0.30 : taxRate;

    // Net factor = 1 - (tax + penalty), floored at 0
    const netFactor = Math.max(0, 1 - (effectiveTaxRate + penalty));
    const result = ratedPrincipal * netFactor;

    debugLog(`[ZMCS Retirement] Method: net_accessible, balance ${vestedBalance}, limit ${withdrawalLimit}, vestedRate ${pensionVestedRate}, tax ${effectiveTaxRate}, penalty ${penalty} → ${result}`);
    return result;
}

/**
 * Age to use for retirement rules. The website only asks "Are you over 59½?" (isOver59Half),
 * as do the MCP tools. Older report links carry an age, so either one can say the threshold is met.
 */
export function getRetirementAge(data: Pick<ZakatFormData, 'age' | 'isOver59Half'>): number {
    return data.isOver59Half ? Math.max(data.age, 59.5) : data.age;
}

/**
 * Whether the one-time assessment on newly accessible retirement funds applies (Bradford).
 * It replaces the yearly method for that year only.
 */
export function isFirstAccessAssessment(data: ZakatFormData, config: ZakatMethodologyConfig): boolean {
    const rules = config.assets.retirement;
    return rules.zakatability === 'conditional_age'
        && rules.first_access_method === 'net_of_tax'
        && !!data.isFirstRetirementAccessYear
        && getRetirementAge(data) >= (rules.exemption_age ?? 59.5);
}

/**
 * Zakatable amount of a tax-deferred balance, or of Roth earnings (taxFree: no income tax is
 * owed on them from 59½, 26 U.S.C. § 408A(d)). This assumes that the person's first Roth IRA is at
 * least five years old, which nobody asks them.
 */
export function calculateRetirementZakatable(
    balance: number,
    data: ZakatFormData,
    config: ZakatMethodologyConfig,
    { taxFree = false }: { taxFree?: boolean } = {}
): number {
    if (isFirstAccessAssessment(data, config)) {
        if (taxFree) return balance;
        const taxRate = config.assets.retirement.tax_rate_source === 'flat_rate' ? 0.30 : data.estimatedTaxRate;
        return balance * Math.max(0, 1 - taxRate);
    }
    return calculateRetirementAccessible(balance, getRetirementAge(data), data.estimatedTaxRate, config, data.retirementWithdrawalAllowed, data.retirementWithdrawalLimit, taxFree);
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

/** Long-term funds by type. A type the methodology does not address follows its rule for passive investments. */
function investmentFundItems(data: ZakatFormData, config: ZakatMethodologyConfig): AssetItem[] {
    const { fund_rates, passive_investments: passive } = config.assets.investments;
    const passiveRate = passive.treatment === 'income_only' ? 0 : passive.rate;
    return fundItems(data.investmentFunds, 'Funds', (type) => fund_rates?.[type] ?? passiveRate);
}

/** Pensions by fund type. Only the 'underlying_assets' method has a rule for them. */
function pensionFundItems(data: ZakatFormData, config: ZakatMethodologyConfig): AssetItem[] {
    const { zakatability, fund_rates, unspecified_fund_rate } = config.assets.retirement;
    if (zakatability !== 'underlying_assets') return [];
    return fundItems(data.pensionFunds, 'Pension', (type) => fund_rates?.[type] ?? unspecified_fund_rate ?? 1);
}

/** Amounts the methodology has no rule for. They are left out of the total, which makes it a subtotal. */
export function calculateUnassessedAssets(data: ZakatFormData, config: ZakatMethodologyConfig = DEFAULT_CONFIG): AssetItem[] {
    if (config.assets.retirement.zakatability === 'underlying_assets') return [];
    return fundItems(data.pensionFunds, 'Pension', () => 0).map(({ name, value }) => ({ name, value }));
}

const sumZakatable = (items: AssetItem[]) => items.reduce((sum, item) => sum + (item.zakatableAmount ?? 0), 0);

export function calculateTotalAssets(data: ZakatFormData, config: ZakatMethodologyConfig = DEFAULT_CONFIG): number {
    let total = 0;

    // Module A: Liquid Assets
    if (config.assets.cash.zakatable) {
        total += data.checkingAccounts * config.assets.cash.rate;
        total += data.savingsAccounts * config.assets.cash.rate;
        total += data.cashOnHand * config.assets.cash.rate;
        total += data.digitalWallets * config.assets.cash.rate;
        total += data.foreignCurrency * config.assets.cash.rate;
    }

    // Precious Metals
    if (data.hasPreciousMetals) {
        // Investment Metals
        total += data.goldInvestmentValue * config.assets.precious_metals.investment_gold_rate;
        total += data.silverInvestmentValue * config.assets.precious_metals.investment_silver_rate;

        // Jewelry
        if (config.assets.precious_metals.jewelry.zakatable) {
            total += data.goldJewelryValue * config.assets.precious_metals.jewelry.rate;
            total += data.silverJewelryValue * config.assets.precious_metals.jewelry.rate;
        }
    }

    // Crypto & Digital Assets
    if (data.hasCrypto) {
        const cryptoRules = config.assets.crypto;
        total += data.cryptoCurrency * cryptoRules.currency_rate;
        total += data.cryptoTrading * cryptoRules.trading_rate;

        // Staking
        total += data.stakedAssets * cryptoRules.staking.principal_rate;
        if (cryptoRules.staking.vested_only) {
            total += data.stakedRewardsVested * cryptoRules.staking.rewards_rate;
        } else {
            // If we had unvested, we'd add it here. For now assume form only has Vested.
            total += data.stakedRewardsVested * cryptoRules.staking.rewards_rate;
        }

        const lpRate = cryptoRules.liquidity_pool_rate ?? cryptoRules.trading_rate;
        total += data.liquidityPoolValue * lpRate;
    }

    // Module B: Investments
    const invRules = config.assets.investments;
    total += data.activeInvestments * invRules.active_trading_rate;

    // Passive investments — respect treatment philosophy
    const passiveTreatment = invRules.passive_investments.treatment;
    if (passiveTreatment === 'income_only') {
        // Income-only view: principal market value is exempt; only dividends (handled separately) are zakatable
        debugLog(`[ZMCS Assets] Passive investments: treatment=income_only → principal $${data.passiveInvestmentsValue} excluded`);
    } else {
        // market_value or underlying_assets: apply the rate to principal
        total += data.passiveInvestmentsValue * invRules.passive_investments.rate;
    }

    total += sumZakatable(investmentFundItems(data, config));

    // REITs
    total += data.reitsValue * invRules.reits_rate;

    // Dividends
    if (invRules.dividends.zakatable) {
        let dividends = data.dividends;
        if (invRules.dividends.deduct_purification) {
            dividends -= (data.dividends * (data.dividendPurificationPercent / 100));
        }
        total += dividends;
    }

    // Module C: Retirement Accounts
    // ── Roth IRA Contributions ──
    // Config-driven rate: Bradford uses 0.30 (30% proxy), most others use 1.0 (fully zakatable)
    const rothContributionsRate = config.assets.retirement.roth_contributions_rate ?? 1.0;
    total += data.rothIRAContributions * rothContributionsRate;
    debugLog(`[ZMCS Assets] Roth contributions: ${data.rothIRAContributions} × ${rothContributionsRate} = ${data.rothIRAContributions * rothContributionsRate}`);

    // ── Roth IRA Earnings ──
    const rothFollowTraditional = config.assets.retirement.roth_earnings_follow_traditional ?? true;
    if (rothFollowTraditional) {
        // Roth earnings follow same rules as Traditional/401k retirement
        total += calculateRetirementZakatable(data.rothIRAEarnings, data, config, { taxFree: true });
    } else {
        // Roth earnings are always fully zakatable (accessible wealth)
        total += data.rothIRAEarnings;
    }

    // Traditional 401k & IRA
    total += calculateRetirementZakatable(data.fourOhOneKVestedBalance, data, config);
    total += calculateRetirementZakatable(data.traditionalIRABalance, data, config);

    // Pensions by fund type
    total += sumZakatable(pensionFundItems(data, config));

    // Withdrawals (already net) — guarded by distributions_always_zakatable config
    const distAlwaysZakatable = config.assets.retirement.distributions_always_zakatable ?? true;
    if (distAlwaysZakatable) {
        total += data.iraWithdrawals;
        total += data.esaWithdrawals;
        total += data.fiveTwentyNineWithdrawals;
        total += data.hsaBalance;
    } else {
        debugLog('[ZMCS Assets] distributions_always_zakatable=false → withdrawals excluded');
    }

    // Trusts
    const trustRules = config.assets.trusts || { revocable_rate: 1.0, irrevocable_rate: 1.0 };
    if (data.hasTrusts) {
        total += data.revocableTrustValue * trustRules.revocable_rate;
        if (data.irrevocableTrustAccessible) {
            total += data.irrevocableTrustValue * trustRules.irrevocable_rate;
        }
    }

    // Real Estate
    if (data.hasRealEstate) {
        const reRules = config.assets.real_estate;
        if (reRules.for_sale.zakatable) {
            total += data.realEstateForSale * reRules.for_sale.rate;
        }
        if (reRules.land_banking.zakatable) {
            total += data.landBankingValue * reRules.land_banking.rate;
        }
        if (reRules.rental_property.income_zakatable) {
            // If a rental income_rate override is configured, the rental income
            // is STILL added to totalAssets (for reporting), but will be taxed
            // at the override rate in calculateZakat() instead of the global rate.
            total += data.rentalPropertyIncome;
        }
    }

    // Business Assets
    if (data.hasBusiness) {
        const bizRules = config.assets.business;
        total += data.businessCashAndReceivables * bizRules.cash_receivables_rate;
        total += (data.businessServiceReceivables ?? 0) * (bizRules.service_receivables_rate ?? bizRules.cash_receivables_rate);
        total += data.businessInventory * bizRules.inventory_rate;
    }

    // Illiquid Assets
    if (data.hasIlliquidAssets) {
        const rate = config.assets.illiquid_assets?.rate ?? 1.0;
        total += data.illiquidAssetsValue * rate;
        total += data.livestockValue * rate;
    }

    // Debt Owed To You
    if (data.hasDebtOwedToYou) {
        const debtRules = config.assets.debts_owed_to_user;
        total += data.goodDebtOwedToYou * debtRules.good_debt_rate;

        if (debtRules.bad_debt_on_recovery) {
            // bad_debt_rate covers debt still outstanding; once recovered it is ordinary wealth
            total += data.badDebtRecovered;
        } else {
            // Bad debt is zakatable annually at the configured rate
            const badDebtRate = debtRules.bad_debt_rate ?? 0.0;
            if (badDebtRate > 0) {
                total += data.badDebtRecovered * badDebtRate;
            }
        }
    }

    return total;
}

export function calculateEnhancedAssetBreakdown(
    data: ZakatFormData,
    netZakatableWealth: number,
    config: ZakatMethodologyConfig = DEFAULT_CONFIG
): EnhancedAssetBreakdown {
    // Helper to compute percent of net zakatable
    const pctOfNet = (amount: number) =>
        netZakatableWealth > 0 ? amount / netZakatableWealth : 0;

    // Liquid Assets
    const liquidItems: AssetItem[] = [];
    const cashRate = config.assets.cash.rate;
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
        zakatablePercent: inv.passive_investments.rate,
        zakatableAmount: data.passiveInvestmentsValue * inv.passive_investments.rate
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
    // Contributions
    const rothContributionsRate = config.assets.retirement.roth_contributions_rate ?? 1.0;
    if (data.rothIRAContributions > 0) retirementItems.push({ name: 'Roth IRA Contributions', value: data.rothIRAContributions, zakatablePercent: rothContributionsRate, zakatableAmount: data.rothIRAContributions * rothContributionsRate });

    // Earnings
    const rothEarningsZakatable = config.assets.retirement.roth_earnings_follow_traditional === false ? data.rothIRAEarnings : calculateRetirementZakatable(data.rothIRAEarnings, data, config, { taxFree: true });
    if (data.rothIRAEarnings > 0) retirementItems.push({
        name: 'Roth IRA Earnings',
        value: data.rothIRAEarnings,
        zakatableAmount: rothEarningsZakatable,
        zakatablePercent: rothEarningsZakatable / data.rothIRAEarnings
    });

    const fourOhOneKZakatable = calculateRetirementZakatable(data.fourOhOneKVestedBalance, data, config);
    if (data.fourOhOneKVestedBalance > 0) retirementItems.push({
        name: '401(k) Vested',
        value: data.fourOhOneKVestedBalance,
        zakatableAmount: fourOhOneKZakatable,
        zakatablePercent: fourOhOneKZakatable / data.fourOhOneKVestedBalance
    });

    const iraZakatable = calculateRetirementZakatable(data.traditionalIRABalance, data, config);
    if (data.traditionalIRABalance > 0) retirementItems.push({
        name: 'Traditional IRA',
        value: data.traditionalIRABalance,
        zakatableAmount: iraZakatable,
        zakatablePercent: iraZakatable / data.traditionalIRABalance
    });

    retirementItems.push(...pensionFundItems(data, config));

    // Withdrawals (already net)
    if (data.iraWithdrawals > 0) retirementItems.push({ name: 'IRA Withdrawals', value: data.iraWithdrawals, zakatablePercent: 1.0, zakatableAmount: data.iraWithdrawals });
    if (data.esaWithdrawals > 0) retirementItems.push({ name: 'ESA Withdrawals', value: data.esaWithdrawals, zakatablePercent: 1.0, zakatableAmount: data.esaWithdrawals });
    if (data.fiveTwentyNineWithdrawals > 0) retirementItems.push({ name: '529 Withdrawals', value: data.fiveTwentyNineWithdrawals, zakatablePercent: 1.0, zakatableAmount: data.fiveTwentyNineWithdrawals });
    if (data.hsaBalance > 0) retirementItems.push({ name: 'HSA Balance', value: data.hsaBalance, zakatablePercent: 1.0, zakatableAmount: data.hsaBalance });

    const retirementGross = retirementItems.reduce((s, i) => s + i.value, 0);
    const retirementZakatable = retirementItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Trusts
    const trustItems: AssetItem[] = [];
    const trusts = config.assets.trusts || { revocable_rate: 1.0, irrevocable_rate: 1.0 }; // safety default

    if (data.hasTrusts) {
        if (data.revocableTrustValue > 0) trustItems.push({ name: 'Revocable Trust', value: data.revocableTrustValue, zakatablePercent: trusts.revocable_rate, zakatableAmount: data.revocableTrustValue * trusts.revocable_rate });
        if (data.irrevocableTrustAccessible && data.irrevocableTrustValue > 0) {
            trustItems.push({ name: 'Irrevocable Trust (Accessible)', value: data.irrevocableTrustValue, zakatablePercent: trusts.irrevocable_rate, zakatableAmount: data.irrevocableTrustValue * trusts.irrevocable_rate });
        }
    }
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
        const recoveredRate = debt.bad_debt_on_recovery ? 1.0 : debt.bad_debt_rate ?? 0.0;
        if (data.badDebtRecovered > 0) debtOwedItems.push({ name: 'Recovered Bad Debt', value: data.badDebtRecovered, zakatablePercent: recoveredRate, zakatableAmount: data.badDebtRecovered * recoveredRate });
    }
    const debtOwedTotal = debtOwedItems.reduce((s, i) => s + i.value, 0);
    const debtOwedZakatable = debtOwedItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Illiquid Assets
    const illiquidItems: AssetItem[] = [];
    const illiquidRate = config.assets.illiquid_assets?.rate ?? 1.0;
    if (data.hasIlliquidAssets) {
        if (data.illiquidAssetsValue > 0) illiquidItems.push({ name: 'Illiquid Assets', value: data.illiquidAssetsValue, zakatablePercent: illiquidRate, zakatableAmount: data.illiquidAssetsValue * illiquidRate });
        if (data.livestockValue > 0) illiquidItems.push({ name: 'Livestock', value: data.livestockValue, zakatablePercent: illiquidRate, zakatableAmount: data.livestockValue * illiquidRate });
    }
    const illiquidTotal = illiquidItems.reduce((s, i) => s + i.value, 0);
    const illiquidZakatable = illiquidItems.reduce((s, i) => s + (i.zakatableAmount || 0), 0);

    // Liabilities, at the amount this methodology deducts
    const liabilityItems = calculateLiabilityDeductions(data, config);
    const liabilitiesTotal = liabilityItems.reduce((s, i) => s + i.value, 0);

    // Exempt Assets (Informational)
    const exemptItems: AssetItem[] = [];
    if (data.fourOhOneKUnvestedMatch > 0) exemptItems.push({ name: '401(k) Unvested', value: data.fourOhOneKUnvestedMatch });
    if (data.clatValue > 0) exemptItems.push({ name: 'CLAT', value: data.clatValue });
    if (data.hasTrusts && !data.irrevocableTrustAccessible && data.irrevocableTrustValue > 0) {
        exemptItems.push({ name: 'Irrevocable Trust', value: data.irrevocableTrustValue });
    }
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
        liabilities: {
            label: 'Deductions',
            color: ASSET_COLORS.liabilities,
            total: liabilitiesTotal,
            items: liabilityItems,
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
        overrides.push({
            label: 'Rental Income (rate override)',
            amount: data.rentalPropertyIncome,
            rate: rentalRateOverride,
        });
        debugLog(
            `[ZMCS Rate Override] Rental income: $${data.rentalPropertyIncome} ` +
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
