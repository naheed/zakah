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


import { COUNTRIES, type Country, type CountryAccount, FUND_TYPES, type ZakatCalculationResult, type ZakatFormData, getAccountAmount, getAccountKey, getAccounts, getCountry, getFundPensionCountry } from '@zakatflow/core';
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
    country.retirement.accounts.some(account => getAccountAmount(data, country, account) > 0);

/** Pensions counted by fund type follow other rules than the rest, and some methods have none for them. */
export const hasOnlyFundPensions = (country: Country) =>
    country.retirement.accounts.length === getAccounts(country, 'fund_pension').length;

/** Saved accounts and linked banks are in dollars, so they are offered in no other currency. */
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
    const settings = new Set(['age', 'estimatedTaxRate', 'retirementWithdrawalLimit', 'dividendPurificationPercent', 'badDebtYears', 'employerSeparationAge']);
    return listAmounts(data).some(([field, value]) => value > 0 && !settings.has(field));
}

/** One sentence for reports when the methodology had no rule for some amounts, or null. */
export function getSubtotalNote({ unassessedAssets }: Pick<ZakatCalculationResult, 'unassessedAssets'>, data: Pick<ZakatFormData, 'country' | 'currency'>, format: (amount: number) => string) {
    if (!unassessedAssets?.length) return null;
    const total = unassessedAssets.reduce((sum, item) => sum + item.value, 0);
    return `This is a subtotal. The chosen method has no rule for ${format(total)} of ${getFundPensionCountry(data)?.retirement.name}, so they are not included.`;
}
