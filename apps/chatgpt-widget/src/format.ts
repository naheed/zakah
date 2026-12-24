// AGPL-3.0-or-later
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (value: number) => usd.format(value);
export const isAmount = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0;
