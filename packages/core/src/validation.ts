/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { defaultFormData } from './calculators/utils';
import { FUND_TYPES } from './config/schema';
import { ZAKAT_PRESETS } from './config/presets';
import type { ZakatFormData } from './zakatTypes';

type Field = keyof ZakatFormData;

/** The highest value of the numbers that are a share and not an amount. */
const HIGHEST: Partial<Record<Field, number>> = { estimatedTaxRate: 1, retirementWithdrawalLimit: 1, dividendPurificationPercent: 100 };
/** Numbers that `defaultFormData` leaves out. */
const OPTIONAL_NUMBERS: Field[] = ['businessServiceReceivables', 'badDebtYears', 'employerSeparationAge', 'separatedPlanBalance', 'educationSavingsGrowth'];
/** Amounts by name, such as the amount in each type of fund. */
const LISTS: Partial<Record<Field, readonly string[] | undefined>> = { investmentFunds: FUND_TYPES, pensionFunds: FUND_TYPES, countryAccounts: undefined };
const TEXT_CHOICES: Partial<Record<Field, readonly string[]>> = {
    madhab: Object.keys(ZAKAT_PRESETS), calendarType: ['lunar', 'solar'], nisabStandard: ['gold', 'silver'], passiveInvestmentIntent: ['mudir', 'muhtakir'],
    entryMethod: ['manual', 'upload'],
};
const NUMBERS = new Set<string>([...OPTIONAL_NUMBERS, ...Object.keys(defaultFormData).filter((key) => typeof defaultFormData[key as Field] === 'number')]);
const FLAGS = new Set<string>(['hasCash', 'hasInvestments', 'hasRetirement', ...Object.keys(defaultFormData).filter((key) => typeof defaultFormData[key as Field] === 'boolean')]);
const TEXTS = new Set<string>(['country', ...Object.keys(TEXT_CHOICES), ...Object.keys(defaultFormData).filter((key) => typeof defaultFormData[key as Field] === 'string')]);

const isAmount = (value: unknown, highest = Infinity) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= highest;

/** Whether a number can be used in a calculation. Lists are checked amount by amount. */
function isUsable(field: string, value: unknown): boolean {
    if (field in LISTS) return !!value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((amount) => amount === undefined || isAmount(amount));
    return isAmount(value, HIGHEST[field as Field]);
}

/**
 * Replaces each number that can't be right, such as a negative amount or a tax rate of 200%, with its default,
 * which is 0 for an amount. `invalidFields` names them, so that nobody takes the result for complete.
 */
export function cleanNumbers(data: ZakatFormData): { data: ZakatFormData; invalidFields: Field[] } {
    const invalidFields = [...NUMBERS, ...Object.keys(LISTS)].filter((field) => {
        const value = data[field as Field];
        return value !== undefined && !isUsable(field, value);
    }) as Field[];
    if (invalidFields.length === 0) return { data, invalidFields };

    const clean = Object.fromEntries(invalidFields.map((field) => [field, field in LISTS
        ? Object.fromEntries(Object.entries(data[field] ?? {}).filter(([, amount]) => isAmount(amount)))
        : defaultFormData[field]]));
    return { data: { ...data, ...clean }, invalidFields };
}

/** Reads a form that came from outside the app, such as a link. Leaves out unknown fields. Throws if a value can't be right. */
export function readFormData(input: unknown): Partial<ZakatFormData> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Not a form');
    const known = Object.entries(input).filter(([field, value]) => {
        const isKnown = NUMBERS.has(field) || FLAGS.has(field) || TEXTS.has(field) || field in LISTS || field === 'householdMembers';
        if (!isKnown) return false;
        const isValid = FLAGS.has(field) ? typeof value === 'boolean'
            : TEXTS.has(field) ? typeof value === 'string' && (TEXT_CHOICES[field as Field]?.includes(value) ?? true)
            : field === 'householdMembers' ? Array.isArray(value)
            : isUsable(field, value) && (LISTS[field as Field] === undefined || Object.keys(value).every((name) => LISTS[field as Field]!.includes(name)));
        if (!isValid) throw new Error(`Not a valid value for ${field}`);
        return true;
    });
    return Object.fromEntries(known);
}
