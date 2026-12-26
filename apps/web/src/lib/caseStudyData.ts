import {
    ZAKAT_PRESETS,
    ZakatFormData,
    ZakatMethodologyConfig,
    calculateZakat,
    defaultFormData,
    formatCurrency,
} from '@zakatflow/core';
import { METHODS } from '@/lib/methods';

export const AHMED_PROFILE: ZakatFormData = {
    ...defaultFormData,
    // Household Info
    isHousehold: true,
    householdMembers: [
        { id: 'self', name: 'Ahmed', relationship: 'self' },
        { id: 'spouse', name: 'Fatima', relationship: 'spouse' }
    ],
    age: 42,

    // Assets
    checkingAccounts: 45000,          // "Cash and savings"
    rentalPropertyIncome: 12000,      // "Rental Income"

    // Retirement
    fourOhOneKVestedBalance: 320000,  // "320k 401(k), vested"
    isOver59Half: false,              // Under 59.5 (Age 42)
    rothIRAContributions: 60000,      // "Roth Contrib"

    // Investments
    passiveInvestmentsValue: 150000,  // "Passive ETF"
    passiveInvestmentIntent: 'muhtakir',
    reitsValue: 30000,               // "REITs"

    // Real Estate / Land
    hasRealEstate: true,             // Without this the engine skips land and rental income
    landBankingValue: 75000,         // "Land Banking"

    // Metals
    goldJewelryValue: 8000,          // "Gold Jewelry"
    hasPreciousMetals: true,

    // Liabilities
    monthlyMortgage: 3000,           // $36k / 12 months = $3,000/mo
    creditCardBalance: 5000,         // "Credit Card"
};

/** Principal due after the next 12 months. Shown for context: the engine only takes payments coming due. */
const REMAINING_MORTGAGE = 200000;

export interface CaseStudyRow {
    label: string;
    amount: number;
    note?: string;
}

const withTotal = (rows: CaseStudyRow[], label: string): CaseStudyRow[] => [
    ...rows,
    { label, amount: rows.reduce((sum, row) => sum + row.amount, 0) },
];

export const AHMED_ASSETS: CaseStudyRow[] = withTotal([
    { label: 'Cash and savings', amount: AHMED_PROFILE.checkingAccounts },
    { label: 'Rent they still have', amount: AHMED_PROFILE.rentalPropertyIncome },
    { label: '401(k), vested', amount: AHMED_PROFILE.fourOhOneKVestedBalance },
    { label: 'Roth IRA contributions', amount: AHMED_PROFILE.rothIRAContributions },
    { label: 'Long-term ETFs', amount: AHMED_PROFILE.passiveInvestmentsValue },
    { label: 'REITs', amount: AHMED_PROFILE.reitsValue },
    { label: 'Land kept for its price to rise', amount: AHMED_PROFILE.landBankingValue },
    { label: 'Gold jewelry', amount: AHMED_PROFILE.goldJewelryValue },
], 'Total they own');

export const AHMED_LIABILITIES: CaseStudyRow[] = withTotal([
    { label: 'Mortgage, next 12 months', amount: AHMED_PROFILE.monthlyMortgage * 12 },
    { label: 'Mortgage, after that', amount: REMAINING_MORTGAGE, note: 'Not yet due, so not deducted' },
    { label: 'Credit card', amount: AHMED_PROFILE.creditCardBalance },
], 'Total they owe');

const summarize = (rows: CaseStudyRow[]) =>
    rows.slice(0, -1).map(row => `${formatCurrency(row.amount)} ${row.label}`).join(', ');

export const AHMED_PROFILE_ITEMS = [
    `Ahmed (${AHMED_PROFILE.age}), Fatima (40)`,
    `Assets: ${summarize(AHMED_ASSETS)}`,
    `Liabilities: ${summarize(AHMED_LIABILITIES)}`,
];

export const calculateAhmed = (config: ZakatMethodologyConfig) =>
    calculateZakat(AHMED_PROFILE, undefined, undefined, config);

/** Ahmed's Zakat under every official methodology, lowest first. */
export const getAhmedResults = () =>
    METHODS.map(method => ZAKAT_PRESETS[method])
        .filter(config => config.meta.tier === 'official')
        .map(config => ({
            label: config.meta.ui_label ?? config.meta.name,
            zakatDue: calculateAhmed(config).zakatDue,
        }))
        .sort((a, b) => a.zakatDue - b.zakatDue);

export const getAhmedSummary = () => {
    const results = getAhmedResults();
    /** One end of the range, with every methodology that gives that amount. */
    const describe = (due: number) =>
        `${formatCurrency(due)} (${results.filter(r => r.zakatDue === due).map(r => r.label).join(' and ')})`;
    return `Methodology matters. The same financial situation can result in Zakat ranging from ${describe(results[0].zakatDue)} to ${describe(results[results.length - 1].zakatDue)} depending on how retirement accounts, investments, jewelry and debts are treated.`;
};
