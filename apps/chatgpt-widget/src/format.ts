// AGPL-3.0-or-later
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (value: number) => usd.format(value);
/** Use a real minus sign, which screen readers announce. */
export const signedMoney = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + money(Math.abs(value));
export const isAmount = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0;
