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

import type { MetalPricesForExport } from './csvExport';
import { formatAge } from './region';
import { getTopic, getTopicText } from './topics';
import {
    DEFAULT_CONFIG,
    ZAKAT_PRESETS,
    calculateTotalLiabilities,
    defaultFormData,
    findAccountByName,
    findEducationPlanByName,
    formatCurrency,
    getCountry,
    applyLaw,
    getRetirementAge,
    parseDay,
    type AssetItem,
    type CalculatedAssetCategory,
    type EnhancedAssetBreakdown,
    type ZakatCalculationResult,
    type ZakatMethodologyConfig,
    type ZakatFormData,
} from '@zakatflow/core';

/**
 * Rows shared by the report page, the PDF and the CSV, so that all three list every asset and
 * debt and add up to the totals above them.
 */

export type ReportAssetKey = Exclude<keyof EnhancedAssetBreakdown, 'liabilities' | 'exempt'>;

const ASSET_ORDER: Record<ReportAssetKey, number> = {
    liquidAssets: 0,
    investments: 1,
    retirement: 2,
    preciousMetals: 3,
    crypto: 4,
    realEstate: 5,
    business: 6,
    debtOwedToYou: 7,
    trusts: 8,
    illiquidAssets: 9,
};

export const REPORT_ASSET_KEYS = (Object.keys(ASSET_ORDER) as ReportAssetKey[])
    .sort((a, b) => ASSET_ORDER[a] - ASSET_ORDER[b]);

export function getReportAssets(breakdown: EnhancedAssetBreakdown): { key: ReportAssetKey; cat: CalculatedAssetCategory }[] {
    return REPORT_ASSET_KEYS
        .map(key => ({ key, cat: breakdown[key] }))
        .filter(({ cat }) => cat && cat.total > 0);
}

/**
 * How the report gets from everything entered to the zakatable wealth.
 * `totalAssets` in the result already leaves out what does not count, so it is not what the person entered.
 */
export function getReportSum(result: Pick<ZakatCalculationResult, 'totalAssets' | 'enhancedBreakdown' | 'unassessedAssets'>) {
    const amounts = [
        ...getReportAssets(result.enhancedBreakdown).map(({ cat }) => cat.total),
        result.enhancedBreakdown.exempt?.total ?? 0,
        ...(result.unassessedAssets ?? []).map(({ value }) => value),
    ];
    const entered = amounts.reduce((sum, amount) => sum + amount, 0);
    return { entered, notCounted: Math.max(0, entered - result.totalAssets) };
}

/** What the Zakat due includes for earlier years of a repaid debt, or null. */
export function getPastYearsNote({ pastYears }: Pick<ZakatCalculationResult, 'pastYears'>, format: (amount: number) => string) {
    if (!pastYears) return null;
    const { years, zakat } = pastYears;
    return `This includes ${format(zakat)} for ${years === 1 ? '1 earlier year' : `${years} earlier years`} that the repaid debt was owed to you.`;
}

const LIABILITY_FIELDS = [
    { key: 'monthlyLivingExpenses', label: 'Living costs', isRecurring: true },
    { key: 'insuranceExpenses', label: 'Insurance', isRecurring: false },
    { key: 'creditCardBalance', label: 'Credit cards', isRecurring: false },
    { key: 'unpaidBills', label: 'Unpaid bills', isRecurring: false },
    { key: 'monthlyMortgage', label: 'Mortgage payment', isRecurring: true },
    { key: 'studentLoansDue', label: 'Student loan payment', isRecurring: true },
    { key: 'propertyTax', label: 'Property tax', isRecurring: false },
    { key: 'lateTaxPayments', label: 'Late tax and fines', isRecurring: false },
] as const satisfies readonly { key: keyof ZakatFormData; label: string; isRecurring: boolean }[];

export interface LiabilityRow {
    label: string;
    amount: number;
    deduction: number;
    isRecurring: boolean;
    isAnnualized: boolean;
    /** The method limits what all debts together take off */
    isCapped: boolean;
    rule: string;
}

const TOPIC_OF: Record<ReportAssetKey, string> = {
    liquidAssets: 'liquid-assets',
    investments: 'investments',
    retirement: 'retirement',
    preciousMetals: 'precious-metals',
    crypto: 'crypto',
    realEstate: 'real-estate',
    business: 'business',
    debtOwedToYou: 'debt-owed-to-you',
    trusts: 'trusts',
    illiquidAssets: 'illiquid-assets',
};

/** The engine's names for amounts, in the words of the calculator's own boxes. */
const ITEM_LABELS: Record<string, string> = {
    'Savings Accounts': 'Savings accounts',
    'Cash on Hand': 'Cash at home or in your wallet',
    'Digital Wallets': 'Payment apps',
    'Foreign Currency': 'Foreign currency',
    'Gold Investment': 'Gold coins and bars',
    'Gold Jewelry': 'Gold jewelry',
    'Silver Investment': 'Silver coins and bars',
    'Silver Jewelry': 'Silver jewelry',
    'Bitcoin/Ethereum': 'Bitcoin, Ethereum and other major coins',
    'Trading Altcoins': 'Other tokens and NFTs',
    'Staked Assets': 'Staked coins',
    'Staking Rewards': 'Staking rewards',
    'Liquidity Pools': 'Liquidity pools',
    'Passive Investments': 'Shares you keep long term',
    'Bond Funds': 'Bonds and bond funds',
    'Gold Funds': 'Funds that hold gold',
    'REITs (Equity)': 'Property funds (REITs)',
    '401(k) Unvested': '401(k): not vested',
    'Revocable Trust': 'Trusts you can cancel',
    'Irrevocable Trust (Accessible)': 'Trust you can take money from',
    'Irrevocable Trust': "Trust you can't take money from",
    'CLAT': 'Trust that pays a charity first (CLAT)',
    'Property for Sale (Flipping)': 'Property you plan to sell',
    'Land Banking / Appreciation': 'Land you keep for its price to rise',
    'Rental Income': 'Rent',
    'Cash & Receivables': 'Business cash and unpaid invoices',
    'Service Receivables': 'Unpaid invoices for services',
    'Inventory': 'Goods for sale',
    'Collectible Loans': 'Loans you expect to get back',
    'Recovered Bad Debt': 'Old debts repaid to you',
    'Illiquid Assets': 'Art, antiques and collectibles for sale',
    'Livestock': 'Livestock for sale',
};

function getItemLabel(name: string, data: ZakatFormData) {
    const { fields } = getCountry(data).wording;
    if (name === 'Checking Accounts') return fields.checkingAccounts.label;
    if (name === 'Active Investments') return fields.activeInvestments.label;
    return findAccountByName(name)?.account.label ?? findEducationPlanByName(name)?.label ?? ITEM_LABELS[name] ?? name;
}

export interface ReportRow {
    label: string;
    entered: number;
    counted: number;
    /** How much of the amount counted, and why if it was not all of it. */
    reason: string;
}

const SHARE_OF_COMPANIES = "It stands for the companies' cash and goods.";

/** Why an amount did not count in full. Empty for amounts that need no reason. */
function getReason({ name, value, zakatablePercent: percent = 0 }: AssetItem, data: ZakatFormData): string {
    const config = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
    const { retirement, real_estate } = config.assets;
    if (name === 'Rental Income' && real_estate.rental_property.income_rate) {
        return `You pay ${toPercent(real_estate.rental_property.income_rate)} of it.`;
    }
    if (percent === 1) return '';
    if (name === 'Dividends') return "The rest isn't halal, so you give it away.";
    if (name === '401(k) Unvested') return "You don't own it until it vests.";
    if (name === 'CLAT') return "It doesn't count while the charity is paid.";
    if (name === 'Irrevocable Trust') return "It isn't yours while you can't take the money out.";
    if (name === 'Gold Jewelry' || name === 'Silver Jewelry') return "Jewelry you wear doesn't count with your method.";
    if (name === 'Liquidity Pools') return 'Zakat is due on what you take out of it.';
    if (name === 'Land Banking / Appreciation') return 'Zakat is due once, when you sell it.';
    if (name === 'Collectible Loans') return 'A loan counts once, when it is repaid.';
    if (name === 'Service Receivables') return 'It counts once you are paid.';
    if (name === 'Passive Investments') return percent === 0 ? 'Only the dividends count with your method.' : SHARE_OF_COMPANIES;
    if (findEducationPlanByName(name)) return percent === 0 ? 'Zakat is due on what you take out of it.' : 'It is what you could take out today, after tax and the penalty on the growth.';
    const { account, country } = findAccountByName(name) ?? {};
    if (account?.kind === 'contributions') return SHARE_OF_COMPANIES;
    const isRestricted = account?.kind === 'locked' || account?.kind === 'growth';
    if (isRestricted && retirement.zakatability === 'conditional_age') {
        const age = applyLaw(config, country).assets.retirement.exemption_age!;
        const isUnderAge = getRetirementAge(data) < age;
        if (isUnderAge && percent > 0 && data.separatedPlanBalance && data.separatedPlanBalance < value) return 'Only the plan of the employer you left counts.';
        if (isUnderAge && percent === 0) return `You can't take it out ${country?.retirement.law?.penalty_rate === 1 ? '' : 'without a penalty '}until you are ${formatAge(age)}.`;
        return data.isFirstRetirementAccessYear ? 'It is what is left after tax.' : SHARE_OF_COMPANIES;
    }
    if (isRestricted && retirement.zakatability === 'net_accessible') {
        return percent === 0 ? "You can't take it out today." : 'It is what you could take out today, after tax and penalties.';
    }
    if (percent > 0) return 'It stands for what the fund holds that counts.';
    return "It doesn't count with your method.";
}

const toPercent = (share: number) => `${Number((share * 100).toFixed(1))}%`;

function toRow(label: string, items: AssetItem[], format: (amount: number) => string, reason: string): ReportRow {
    const entered = items.reduce((sum, item) => sum + item.value, 0);
    const counted = items.reduce((sum, item) => sum + (item.zakatableAmount ?? 0), 0);
    const share = counted === 0 ? 'None' : Math.abs(counted - entered) < 0.005 ? 'All' : toPercent(counted / entered);
    return { label, entered, counted, reason: `${share} of ${format(entered)}.${reason && ` ${reason}`}` };
}

/**
 * Every amount the person entered, how much of it counted and why. The amounts of a page share one
 * row when the same reason applies to all of them.
 */
export function getReportRows(
    data: ZakatFormData,
    { enhancedBreakdown, unassessedAssets = [] }: Pick<ZakatCalculationResult, 'enhancedBreakdown' | 'unassessedAssets'>,
    format: (amount: number) => string,
): ReportRow[] {
    const rows = getReportAssets(enhancedBreakdown).flatMap(({ key, cat }) => {
        const items: AssetItem[] = cat.items?.length ? cat.items : [{ name: cat.label, value: cat.total, zakatableAmount: cat.zakatableAmount, zakatablePercent: cat.zakatablePercent }];
        const reasons = items.map(item => getReason(item, data));
        const isSame = items.length > 1 && items.every((item, i) => item.zakatablePercent === items[0].zakatablePercent && reasons[i] === reasons[0]);
        if (isSame) return [toRow(getTopicText(getTopic(TOPIC_OF[key])!, data).label, items, format, reasons[0])];
        return items.map((item, i) => toRow(getItemLabel(item.name, data), [item], format, reasons[i]));
    });
    return [
        ...rows,
        ...(enhancedBreakdown.exempt?.items ?? []).map(item => toRow(getItemLabel(item.name, data), [item], format, getReason(item, data))),
        ...unassessedAssets.map(item => toRow(getItemLabel(item.name, data), [item], format, 'Your method has no rule for it.')),
    ];
}

/** Every debt the person entered, what it took off and how that was worked out. */
export function getDebtRows(data: ZakatFormData, format: (amount: number) => string, config?: ZakatMethodologyConfig) {
    return getLiabilityRows(data, config).map(({ label, amount, deduction, isRecurring, isAnnualized, isCapped }) => ({
        label,
        deduction,
        reason: isCapped ? 'Only a part, because your method limits what debts take off.'
            : deduction === 0 ? `${format(amount)}${isRecurring ? ' a month' : ''}. Your method doesn't take it off.`
            : isAnnualized ? `12 months of ${format(amount)}.`
                : isRecurring ? "This month's payment. Later ones aren't due yet." : 'All of it.',
    }));
}

/** How the zakatable wealth follows from the two totals above it, or null if nothing was taken off. */
export function getWealthReason(
    { totalAssets, totalLiabilities }: Pick<ZakatCalculationResult, 'totalAssets' | 'totalLiabilities'>,
    format: (amount: number) => string,
): string | null {
    if (!(totalLiabilities > 0)) return null;
    if (totalLiabilities > totalAssets) return 'More is taken off than counts, so nothing is left.';
    return `${format(totalAssets)} less ${format(totalLiabilities)}.`;
}

/** How the amount follows from the wealth that counts, such as "2.5% of $72,500". */
export function getZakatFormula(
    data: ZakatFormData,
    { netZakatableWealth, zakatRate, pastYears }: Pick<ZakatCalculationResult, 'netZakatableWealth' | 'zakatRate' | 'pastYears'>,
    format: (amount: number) => string,
): string {
    const rentalRate = (ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG).assets.real_estate.rental_property.income_rate;
    const rent = rentalRate && data.hasRealEstate ? data.rentalPropertyIncome : 0;
    const rate = `${Number((zakatRate * 100).toFixed(3))}%`;
    const earlier = pastYears
        ? `, plus ${format(pastYears.zakat)} for ${pastYears.years === 1 ? '1 earlier year' : `${pastYears.years} earlier years`} that a repaid debt was owed to you` : '';
    if (!rentalRate || !rent) return `${rate} of ${format(netZakatableWealth)}${earlier}`;
    return `${rate} of ${format(Math.max(0, netZakatableWealth - rent))} and ${toPercent(rentalRate)} of ${format(rent)} in rent${earlier}`;
}

/** Why no Zakat is due. Says so when debts are the reason, because $0 alone looks like a mistake. */
export function getNothingDueText(
    { totalAssets, totalLiabilities, netZakatableWealth, nisab }: Pick<ZakatCalculationResult, 'totalAssets' | 'totalLiabilities' | 'netZakatableWealth' | 'nisab'>,
    format: (amount: number) => string,
): string {
    if (totalAssets > 0 && totalLiabilities >= totalAssets) {
        return `Your method takes off ${format(totalLiabilities)} for debts and costs. That uses up all of the ${format(totalAssets)} that counts, so no Zakat is due.`;
    }
    const after = totalLiabilities > 0 ? `, after ${format(totalLiabilities)} for debts and costs` : '';
    return `The zakatable wealth is ${format(netZakatableWealth)}${after}. That is below the nisab, ${format(nisab)}, so no Zakat is due.`;
}

/**
 * What must be true for the debts that a method took off. The calculator can't check it, and someone
 * who switches methods on the result has not seen the debts page of the new method.
 */
export function getDebtConditions(data: ZakatFormData, config: ZakatMethodologyConfig = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG): string[] {
    const { surplus_assets_first, loans_only_in_hardship, exclude_loan_interest } = config.liabilities.personal_debt;
    const { monthlyMortgage, studentLoansDue } = data;
    const takesOffDebts = calculateTotalLiabilities(data, config) > 0;
    const takesOffLoans = calculateTotalLiabilities({ ...defaultFormData, monthlyMortgage, studentLoansDue }, { ...config, liabilities: { ...config.liabilities, personal_debt: { ...config.liabilities.personal_debt, cap: 'none' } } }) > 0;
    return [
        ...(surplus_assets_first && takesOffDebts ? ["If you own things beyond your needs, such as a second car, only the debts that their value can't cover are taken off."] : []),
        ...(loans_only_in_hardship && takesOffLoans ? ['Loan payments are taken off only if paying Zakat would make them hard to afford.'] : []),
        ...(exclude_loan_interest && takesOffLoans ? ["The interest in a loan payment can't be taken off."] : []),
    ];
}

/** What the person gives away on top of the Zakat, or null if there is nothing. */
export function getGiveAway(
    { interestToPurify, dividendsToPurify }: Pick<ZakatCalculationResult, 'interestToPurify' | 'dividendsToPurify'>,
    format: (amount: number) => string,
) {
    const amount = interestToPurify + dividendsToPurify;
    if (!(amount > 0)) return null;
    const source = interestToPurify > 0 && dividendsToPurify > 0
        ? `It is ${format(interestToPurify)} of interest and ${format(dividendsToPurify)} of dividends that aren't halal.`
        : interestToPurify > 0 ? 'It is the interest you earned.' : "It is the part of your dividends that isn't halal.";
    return { title: `Give ${format(amount)} to charity as well`, text: `${source} It is separate and doesn't count as Zakat.` };
}

/** The nisab and the metal prices behind it. */
export function getPricesText({ currency, nisabStandard: chosen }: ZakatFormData, { nisab, nisabStandard }: Pick<ZakatCalculationResult, 'nisab' | 'nisabStandard'>, { goldPrice, silverPrice, lastUpdated }: MetalPricesForExport) {
    const day = lastUpdated ? `, on ${parseDay(lastUpdated).toLocaleDateString('en-US', { dateStyle: 'medium' })}` : '';
    return `The nisab is ${formatCurrency(nisab, currency, 0)}, by ${nisabStandard}${nisabStandard === chosen ? '' : ', because gold is the only wealth that counts'}. `
        + `Gold is ${formatCurrency(goldPrice, currency, 2)} and silver ${formatCurrency(silverPrice, currency, 2)} an ounce${day}.`;
}

/** Every debt the person entered and what it deducts, including debts that deduct nothing. */
export function getLiabilityRows(
    data: ZakatFormData,
    config: ZakatMethodologyConfig = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG,
): LiabilityRow[] {
    const { liabilities } = config;
    const uncapped = { ...config, liabilities: { ...liabilities, personal_debt: { ...liabilities.personal_debt, cap: 'none' as const } } };
    const debts = LIABILITY_FIELDS.flatMap(({ key, label, isRecurring }) => {
        const amount = data[key];
        const isTax = key === 'propertyTax' || key === 'lateTaxPayments';
        if (!(amount > 0) || (isTax && !data.hasTaxPayments)) return [];
        return [{ label, amount, isRecurring, full: calculateTotalLiabilities({ ...defaultFormData, hasTaxPayments: isTax, [key]: amount }, uncapped) }];
    });

    const total = debts.reduce((sum, { full }) => sum + full, 0);
    // A cap shrinks every debt by the same share
    const share = total > 0 ? calculateTotalLiabilities(data, config) / total : 1;
    const isCapped = share < 1 - 1e-9;
    return debts.map(({ full, ...debt }) => {
        const isAnnualized = full > debt.amount;
        const rule = full === 0 ? 'Not Deductible'
            : isAnnualized ? 'Annualized (12 Mo.)'
                : debt.isRecurring ? 'Current Month' : 'Full Value';
        return { ...debt, deduction: isCapped ? full * share : full, isAnnualized, isCapped: isCapped && full > 0, rule: isCapped && full > 0 ? `${rule}, Capped` : rule };
    });
}
