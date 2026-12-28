import type { Country } from '../config/countries';

/** A country that doesn't exist. The tests use it to show that a country needs a file and no code. */
export const BORDURIA: Country = {
    meta: { code: 'BO', name: 'Borduria', sources: [{ title: 'Pensions Act' }] },
    currency: { code: 'BOB', symbol: 'Bf', name: 'francs', backup_prices: { gold: 20_000, silver: 240, date: '2026-12-25' } },
    retirement: {
        name: 'Bordurian pensions',
        household_reminder: 'Include the pensions of you and your spouse.',
        quick_estimate: { label: 'Bordurian pensions', help: 'The state fund.' },
        law: { penalty_free_age: 62, penalty_rate: 1, tax_free_growth_age: 62, default_tax_rate: 0.15 },
        accounts: [
            { id: 'state_fund', kind: 'locked', name: 'State fund', label: 'State pension fund', in_a_sentence: 'the state fund', help: 'The balance on your statement.' },
            { id: 'savers_plan', kind: 'open', name: "Saver's plan", label: "Saver's plan", in_a_sentence: "a saver's plan" },
        ],
    },
    wording: {
        topics: {
            'liquid-assets': { label: 'Cash and bank accounts', examples: 'Giro accounts, cash at home' },
            investments: { label: 'Investments', examples: 'Shares and funds' },
            retirement: { label: 'Pensions', examples: "State fund, saver's plan" },
        },
        fields: {
            checkingAccounts: { label: 'Giro accounts' },
            savingsAccounts: { help: 'Leave out interest you earned.' },
            digitalWallets: { help: 'Any app that holds money.' },
            passiveInvestmentsValue: { help: 'Held for more than a year.' },
            activeInvestments: { label: 'Shares you trade' },
            dividends: { help: 'From this year.' },
        },
    },
};
