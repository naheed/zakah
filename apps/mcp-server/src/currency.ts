/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { CHAT_COUNTRIES, DEFAULT_COUNTRY, getAccounts, getCountry, type Country } from '@zakatflow/core';

// Every amount in one call is in one currency. The country files say which currencies there are, and which
// accounts and gold and silver prices go with each, so a new country needs no change here.

/** ISO 4217 codes of the currencies the tools take. */
export const CURRENCIES = [...new Set(CHAT_COUNTRIES.map(({ currency }) => currency.code))];
/** Used when none is given. The result then says that it was assumed. */
export const DEFAULT_CURRENCY = DEFAULT_COUNTRY.currency.code;

export const countryOf = (currency = DEFAULT_CURRENCY): Country => getCountry({ currency });

/** Such as "pounds (GBP)", because "dollars" alone could mean several currencies. */
export const currencyName = (currency = DEFAULT_CURRENCY) => `${countryOf(currency).currency.name} (${currency})`;
export const CURRENCY_LIST = CURRENCIES.map(currencyName).join(' or ');

/** An amount in a sentence. It shows as many decimals as the amount has, up to `digits`, unless `fixed` is set. */
export const formatMoney = (value: number, currency = DEFAULT_CURRENCY, { digits = 2, fixed = false } = {}) =>
    value.toLocaleString('en-US', { style: 'currency', currency, minimumFractionDigits: fixed ? digits : 0, maximumFractionDigits: digits });

/** The unit of an entered amount: the currency in lowercase, or grams. */
export const moneyUnit = (currency = DEFAULT_CURRENCY) => currency.toLowerCase();
const PER_MONTH = '_per_month';
export const monthlyUnit = (currency = DEFAULT_CURRENCY) => moneyUnit(currency) + PER_MONTH;
export const isMonthlyUnit = (unit: string) => unit.endsWith(PER_MONTH);
export const currencyOfUnit = (unit: string) => unit.replace(PER_MONTH, '').toUpperCase();
export const AMOUNT_UNITS = [...CURRENCIES.flatMap(code => [moneyUnit(code), monthlyUnit(code)]), 'grams'];

/** Methods made for a country whose currency is not the default one. */
const FOREIGN_METHODS = new Map(CHAT_COUNTRIES.flatMap(country =>
    country.suggested_method && country.currency.code !== DEFAULT_CURRENCY ? [[country.suggested_method.id, country] as const] : []));

/** The currency someone who asks about a method most likely wants, for answers that take no amounts. */
export const currencyOfMethod = (method: string) => FOREIGN_METHODS.get(method)?.currency.code ?? DEFAULT_CURRENCY;

const PENSION_PREFIX = 'pension_';
const FUND_PENSION_COUNTRY = CHAT_COUNTRIES.find(country => getAccounts(country, 'fund_pension').length > 0);

/**
 * Asks for the currency when the default would probably be wrong. Counting pounds as dollars would give a wrong
 * nisab and a total that looks right, so a method or an account of another country is never assumed to be in dollars.
 */
export function findMissingCurrency(input: { currency?: string } & Record<string, unknown>, methods: readonly string[]): string | null {
    if (input.currency) return null;
    const ask = (reason: string) => `No estimate was made, because the currency is missing. ${reason} Send currency with the code that all the amounts are in: ${CURRENCY_LIST}. Ask the user if it is not clear.`;
    for (const method of methods) {
        const country = FOREIGN_METHODS.get(method);
        if (country) return ask(`${method} is made for the ${country.meta.name}, so ${countryOf().currency.name} are not assumed.`);
    }
    const isForeign = FUND_PENSION_COUNTRY && FUND_PENSION_COUNTRY.currency.code !== DEFAULT_CURRENCY;
    if (isForeign && Object.entries(input).some(([field, value]) => field.startsWith(PENSION_PREFIX) && value)) {
        return ask(`The pension fields are for ${FUND_PENSION_COUNTRY.retirement.name}, so ${countryOf().currency.name} are not assumed.`);
    }
    return null;
}

/** One line for the text results, because some clients show the model nothing else. */
export const describeCurrency = (currency?: string) => currency
    ? `Currency: ${currencyName(currency)}`
    : `Currency: ${currencyName()}, assumed because none was given. Amounts in another currency need to be sent again with currency set.`;
