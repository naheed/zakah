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


import { type AssetItem, COUNTRIES, type Country, type CountryAccount, FUND_TYPES, type ZakatCalculationResult, type ZakatFormData, getAccountAmount, getAccountKey, getAccounts, getCountry, getEducationCountry, getFundPensionCountry } from '@zakatflow/core';
import { type AmountField, listAmounts } from './formAmounts';

const getCurrency = (code: string) => getCountry({ currency: code }).currency;
export const currencySymbol = (currency: string) => getCurrency(currency).symbol;

interface PriceRow {
    gold_price: number;
    silver_price: number;
    /** The prices in other currencies are under their codes, such as gbp */
    meta?: object | null;
}

/** Gold and silver per troy ounce in the person's currency. isLive is false when these are our fallback prices. */
export function getMetalPrices(row: PriceRow | null | undefined, currency: string) {
    const live = currency === 'USD' ? row : (row?.meta as Record<string, PriceRow | undefined> | null | undefined)?.[currency.toLowerCase()];
    if (live) return { gold: live.gold_price, silver: live.silver_price, isLive: true };
    const { gold, silver } = getCurrency(currency).backup_prices;
    return { gold, silver, isLive: false };
}

/** Our usage totals are in dollars. */
export function toDollars(amount: number, row: PriceRow | null | undefined, currency: string) {
    if (currency === 'USD') return amount;
    return amount * (getMetalPrices(row, 'USD').gold / getMetalPrices(row, currency).gold);
}

/** The box of an account. A pension counted by fund type has one for each type, and the first is for shares. */
export const getAccountField = (country: Country, account: CountryAccount): AmountField =>
    account.kind === 'fund_pension' ? `pensionFunds.${FUND_TYPES[0]}`
        : (account.field as AmountField | undefined) ?? `countryAccounts.${getAccountKey(country, account)}`;

/** Whether its accounts hold anything */
export const hasAccountsIn = (country: Country, data: ZakatFormData) =>
    country.retirement.accounts.some(account => getAccountAmount(data, country, account) > 0)
    || (data.educationSavings > 0 && country === getEducationCountry(data));

/** Pensions counted by fund type follow other rules than the rest, and some methods have none for them. */
export const hasOnlyFundPensions = (country: Country) =>
    country.retirement.accounts.length === getAccounts(country, 'fund_pension').length;

/** Plaid is set up for banks in the US only. */
export const hasLinkedBanks = ({ currency }: Pick<ZakatFormData, 'currency'>) => currency === 'USD';

/** Such as "59½" */
export const formatAge = (age: number) => `${Math.floor(age)}${age % 1 === 0.5 ? '½' : ''}`;

/** Every box for a retirement account that is in a country file */
export const ACCOUNT_FIELDS: AmountField[] = [
    ...FUND_TYPES.map(type => `pensionFunds.${type}` as const),
    ...COUNTRIES.flatMap(country => getAccounts(country, 'locked', 'contributions', 'growth', 'open').map(account => getAccountField(country, account))),
];

/** Whether any amount is filled in, to warn that a new currency does not convert it. */
export function hasAmounts(data: ZakatFormData) {
    const settings = new Set(['age', 'estimatedTaxRate', 'retirementWithdrawalLimit', 'dividendPurificationPercent', 'badDebtYears', 'employerSeparationAge', 'educationSavingsGrowth']);
    return listAmounts(data).some(([field, value]) => value > 0 && !settings.has(field));
}

/** What the methodology had no rule for, in words such as "UK pensions", and the method that has one for all of it. */
export function describeUnassessed(items: AssetItem[], data: Pick<ZakatFormData, 'country' | 'currency'>) {
    const plan = getEducationCountry(data)?.education_savings;
    const pensions = getFundPensionCountry(data);
    const hasPlan = items.some(({ name }) => name === plan?.name);
    const hasPensions = items.some(({ name }) => name !== plan?.name);
    return {
        total: items.reduce((sum, item) => sum + item.value, 0),
        names: [hasPensions && pensions?.retirement.name, hasPlan && plan?.label].filter(Boolean).join(' and '),
        suggested: hasPlan ? undefined : pensions?.suggested_method,
    };
}

/** One sentence for reports when the methodology had no rule for some amounts, or null. */
export function getSubtotalNote({ unassessedAssets }: Pick<ZakatCalculationResult, 'unassessedAssets'>, data: Pick<ZakatFormData, 'country' | 'currency'>, format: (amount: number) => string) {
    if (!unassessedAssets?.length) return null;
    const { total, names } = describeUnassessed(unassessedAssets, data);
    return `This is a subtotal. It leaves out ${format(total)} in your ${names}, because the chosen method has no rule for it.`;
}
