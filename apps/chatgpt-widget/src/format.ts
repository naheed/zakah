// AGPL-3.0-or-later
import { createContext, useContext } from 'react';

/** Writes amounts in the currency of the result. Servers before 1.6.0 only worked in dollars and don't name it. */
export function formatters(currency = 'USD') {
    const format = new Intl.NumberFormat('en-US', { style: 'currency', currency });
    const money = (value: number) => format.format(value);
    return {
        money,
        /** Use a real minus sign, which screen readers announce. */
        signedMoney: (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + money(Math.abs(value)),
    };
}
export type Money = ReturnType<typeof formatters>['money'];

export const CurrencyFormat = createContext(formatters());
export const useMoney = () => useContext(CurrencyFormat);

export const isAmount = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0;
