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

import { NisabStandard, ZakatFormData, ZakatCalculationResult, ZakatReport } from '../zakatTypes';
import { Parser } from 'expr-eval';

export function createZakatReport(data: ZakatFormData, calculations: ZakatCalculationResult, referralCode?: string): ZakatReport {
    return {
        meta: {
            timestamp: new Date().toISOString(),
            reportId: `REF-${Math.floor(Math.random() * 10000)}`,
            version: "2.0",
            referralCode
        },
        input: data,
        output: calculations
    };
}

// --- Constants ---
export const SILVER_NISAB_GRAMS = 595;
export const GOLD_NISAB_GRAMS = 85;
export const SILVER_PRICE_PER_OUNCE = 73.00; // Fallback, overridden by live data from useNisab
export const GOLD_PRICE_PER_OUNCE = 4900; // Fallback, overridden by live data from useNisab
export const GRAMS_PER_OUNCE = 31.1035;

export const ZAKAT_RATE = 0.025; // 2.5% for lunar year
export const SOLAR_ZAKAT_RATE = 0.02577; // Adjusted for solar year (2.5% * 365.25/354.37)

export const defaultFormData: ZakatFormData = {
    currency: 'USD',
    calendarType: 'lunar',
    nisabStandard: 'silver',
    madhab: 'bradford',
    entryMethod: 'manual',
    isHousehold: false,
    isSimpleMode: false,
    householdMembers: [{ id: 'self', name: 'You', relationship: 'self' }],
    email: '',
    age: 30,
    estimatedTaxRate: 0.25,
    hasPreciousMetals: false,
    hasRealEstate: false,
    hasBusiness: false,
    hasIlliquidAssets: false,
    hasDebtOwedToYou: false,
    hasTaxPayments: false,
    hasCrypto: false,
    hasTrusts: false,
    checkingAccounts: 0,
    savingsAccounts: 0,
    cashOnHand: 0,
    digitalWallets: 0,
    foreignCurrency: 0,
    interestEarned: 0,
    goldInvestmentValue: 0,
    goldJewelryValue: 0,
    silverInvestmentValue: 0,
    silverJewelryValue: 0,
    cryptoCurrency: 0,
    cryptoTrading: 0,
    stakedAssets: 0,
    stakedRewardsVested: 0,
    liquidityPoolValue: 0,
    activeInvestments: 0,
    passiveInvestmentsValue: 0,
    passiveInvestmentIntent: 'mudir', // Default: treat as active trading (Mudir)
    reitsValue: 0,
    dividends: 0,
    dividendPurificationPercent: 0,
    rothIRAContributions: 0,
    rothIRAEarnings: 0,
    traditionalIRABalance: 0,
    fourOhOneKVestedBalance: 0,
    fourOhOneKUnvestedMatch: 0,
    iraWithdrawals: 0,
    esaWithdrawals: 0,
    fiveTwentyNineWithdrawals: 0,
    hsaBalance: 0,
    retirementWithdrawalAllowed: true, // Asset usually accessible by default (with penalty) unless restricted
    retirementWithdrawalLimit: 1.0, // Default to 100% accessible
    isOver59Half: false,
    isFirstRetirementAccessYear: false,
    revocableTrustValue: 0,
    irrevocableTrustAccessible: false,
    irrevocableTrustValue: 0,
    clatValue: 0,
    realEstateForSale: 0,
    landBankingValue: 0,
    rentalPropertyIncome: 0,
    isServiceBusiness: false,
    businessCashAndReceivables: 0,
    businessInventory: 0,
    illiquidAssetsValue: 0,
    livestockValue: 0,
    goodDebtOwedToYou: 0,
    badDebtRecovered: 0,
    monthlyLivingExpenses: 0,
    insuranceExpenses: 0,
    creditCardBalance: 0,
    unpaidBills: 0,
    monthlyMortgage: 0,
    studentLoansDue: 0,
    propertyTax: 0,
    lateTaxPayments: 0,
};

export const ASSET_COLORS = {
    liquid: '#22C55E',
    metals: '#EAB308',
    crypto: '#8B5CF6',
    investments: '#3B82F6',
    retirement: '#EC4899',
    trusts: '#14B8A6',
    realEstate: '#F97316',
    business: '#06B6D4',
    debtOwed: '#64748B',
    illiquid: '#A855F7',
    liabilities: '#DC2626',
    exempt: '#9CA3AF',
};

// --- Formatters ---

export function formatCurrency(amount: number, currency: string = 'USD', fractionDigits: number = 0): string {
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: fractionDigits,
            maximumFractionDigits: fractionDigits,
        }).format(amount);
    } catch (e) {
        return `${currency} ${amount.toFixed(fractionDigits)}`;
    }
}

export function formatCompactCurrency(amount: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        notation: 'compact',
        maximumFractionDigits: 1
    }).format(amount);
}

export function formatPercent(value: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'percent',
        maximumFractionDigits: 1
    }).format(value);
}

// --- Math Helpers ---

const mathParser = new Parser();

export function parseMathExpression(expression: string): number {
    if (!expression || expression.trim() === '') return 0;
    try {
        // Use expr-eval for safe math expression parsing (no code execution risk)
        const result = mathParser.evaluate(expression);
        return typeof result === 'number' && !isNaN(result) ? result : 0;
    } catch {
        return 0;
    }
}

export function calculateNisab(
    silverPricePerOunce: number = SILVER_PRICE_PER_OUNCE,
    goldPricePerOunce: number = GOLD_PRICE_PER_OUNCE,
    standard: NisabStandard = 'silver',
    goldGrams: number = GOLD_NISAB_GRAMS,
    silverGrams: number = SILVER_NISAB_GRAMS
): number {
    if (standard === 'gold') {
        const nisabInOunces = goldGrams / GRAMS_PER_OUNCE;
        return nisabInOunces * goldPricePerOunce;
    }
    // Silver standard (default)
    const nisabInOunces = silverGrams / GRAMS_PER_OUNCE;
    return nisabInOunces * silverPricePerOunce;
}
