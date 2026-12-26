/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** The currency of donations, the yearly amount and saved accounts. Amounts in different currencies are never added together. */

import { formatCurrency } from '@zakatflow/core';
import { COUNTRIES } from './region';

/** When pounds were added. Everything recorded before that is in dollars. */
const POUNDS_SINCE = Date.parse('2026-12-25T22:48:35Z');

interface Recorded { currency?: string; created_at: string }

/** What is known for certain. Undefined for a record made after pounds were added, but before its currency was kept. */
export const getCertainCurrency = ({ currency, created_at }: Recorded): string | undefined =>
    currency ?? (Date.parse(created_at) < POUNDS_SINCE ? 'USD' : undefined);

interface Amount { amount: number; currency: string }

export const getTotal = (amounts: Amount[], currency: string): number =>
    amounts.reduce((sum, each) => (each.currency === currency ? sum + each.amount : sum), 0);

/** Such as "$300" or "$300 and £200" */
export function formatTotals(amounts: Amount[]): string {
    const currencies = [...new Set(amounts.map(({ currency }) => currency))];
    return currencies.map(currency => formatCurrency(getTotal(amounts, currency), currency)).join(' and ');
}

const NAMES: Record<string, string> = { USD: 'dollars', GBP: 'pounds' };
export const getCurrencyName = (currency: string) => NAMES[currency] ?? currency;

/** The address of Donations, with the amount of a report. */
export const getDonationsLink = (zakatDue: number, currency: string, params = '') =>
    `/donations?${params}zakatDue=${zakatDue}&currency=${currency}`;

/** The currency in an address or on a statement, if it is one that we support */
export const readCurrency = (value?: string | null) => COUNTRIES.find(({ currency }) => currency === value)?.currency;
