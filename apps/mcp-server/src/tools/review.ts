/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { z } from 'zod';
import { categoryLabel, type Breakdown } from './explanation.js';
import { financialFields, retirementAccessNote, type FinancialInput } from './financial_input.js';

/**
 * What the tool was sent, before defaults and weighting. Join `inputs[].id` to
 * `breakdown.items[].id` for the counted amount. An input that is not listed was not sent.
 * Nothing here says that a person confirmed an amount, because the server cannot know that.
 */
export const reviewSchema = z.object({
    version: z.literal(1),
    methodologyBasis: z.enum(['requested', 'default']).optional()
        .describe("'default' means no methodology was sent, so one was chosen for the user."),
    inputs: z.array(z.object({
        id: z.string(),
        label: z.string(),
        kind: z.enum(['asset', 'deduction']),
        value: z.number(),
        unit: z.enum(['usd', 'usd_per_month', 'grams']),
        provenance: z.literal('unknown').optional()
            .describe("Set when a zero may only mean that the amount was never mentioned."),
    })).describe("Amounts as sent to this tool, not amounts the user confirmed. Unlisted amounts were not sent."),
    qualifiers: z.array(z.object({
        id: z.enum(['over_59_half', 'first_retirement_access_year']),
        value: z.boolean(),
        basis: z.enum(['entered', 'assumed']),
    })),
});

export type Review = z.infer<typeof reviewSchema>;
type AmountField = Exclude<keyof FinancialInput, 'over_59_half' | 'first_retirement_access_year' | 'gold_karat' | 'bad_debt_years' | 'plan_529_growth'>;

const QUALIFIERS = ['over_59_half', 'first_retirement_access_year'] as const;
const AMOUNT_FIELDS = Object.keys(financialFields)
    .filter(field => field !== 'gold_karat' && field !== 'bad_debt_years' && field !== 'plan_529_growth' && !(QUALIFIERS as readonly string[]).includes(field)) as AmountField[];
const DEDUCTIONS = new Set<AmountField>([
    'loans', 'unpaid_bills', 'monthly_mortgage', 'student_loans', 'property_tax', 'living_expenses',
]);
const MONTHLY = new Set<AmountField>(['monthly_mortgage', 'student_loans', 'living_expenses']);
/** A weight belongs to the same category as the dollar value it is converted to. */
const WEIGHTS: Partial<Record<AmountField, AmountField>> = { gold_grams: 'gold_value', silver_grams: 'silver_value' };

export function reviewInputs(input: FinancialInput, methodologyBasis?: Review['methodologyBasis']): Review {
    const inputs: Review['inputs'] = [];
    for (const field of AMOUNT_FIELDS) {
        const value = input[field];
        if (value === undefined) continue;
        const id = WEIGHTS[field] ?? field;
        const item: Review['inputs'][number] = {
            id,
            label: categoryLabel(id) + (field === 'gold_grams' && value && input.gold_karat ? ` (${input.gold_karat} karat)` : '')
                + (field === 'bad_debt_recovered' && value && input.bad_debt_years ? ` (owed for ${input.bad_debt_years} ${input.bad_debt_years === 1 ? 'year' : 'years'})` : '')
                + (field === 'plan_529_balance' && value && input.plan_529_growth !== undefined ? ` (${usd(input.plan_529_growth)} of it is growth)` : ''),
            kind: DEDUCTIONS.has(field) ? 'deduction' : 'asset',
            value,
            unit: WEIGHTS[field] ? 'grams' : MONTHLY.has(field) ? 'usd_per_month' : 'usd',
            // cash is the only required amount, so callers must send 0 even when nobody mentioned it.
            ...(field === 'cash' && !value && { provenance: 'unknown' as const }),
        };
        // Both units of one metal can only be present when at least one is zero. Keep the one that counts.
        const existing = inputs.findIndex(other => other.id === id);
        if (existing < 0) inputs.push(item);
        else if (value) inputs[existing] = item;
    }

    const qualifiers: Review['qualifiers'] = [];
    for (const id of QUALIFIERS) {
        const value = input[id];
        if (value !== undefined) qualifiers.push({ id, value, basis: 'entered' });
    }
    if (retirementAccessNote(input) && input.over_59_half === undefined) {
        qualifiers.unshift({ id: 'over_59_half', value: false, basis: 'assumed' });
    }
    return { version: 1, ...(methodologyBasis && { methodologyBasis }), inputs, qualifiers };
}

const usd = (value: number) => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 2 });

export const formatEntry = ({ value, unit }: Pick<Review['inputs'][number], 'value' | 'unit'>) =>
    unit === 'grams' ? `${value.toLocaleString('en-US')} g` : usd(value) + (unit === 'usd_per_month' ? ' per month' : '');

function describeEntry(entry: Review['inputs'][number]) {
    const { label, provenance } = entry;
    return `${label}: ${formatEntry(entry)}${provenance ? ' (this may only mean that cash was not mentioned)' : ''}`;
}

/** How the breakdown treated one entered asset. A missing item is unavailable, never zero. */
function describeCounted(input: Review['inputs'][number], breakdown: Breakdown) {
    const item = breakdown.reconciled ? breakdown.items.find(other => other.id === input.id) : undefined;
    if (!item) return 'counted amount unavailable';
    const worth = input.unit === 'grams' ? `worth ${usd(item.gross)}, ` : '';
    return worth + (item.gross > 0 && item.counted === 0 ? 'excluded by this method' : `${usd(item.counted)} counted`);
}

/**
 * The same facts as the card, for the text result. Some clients give the model only the text and
 * others only the structured result, so neither can be the single place where these appear.
 */
export function describeInputs(review: Review, breakdown?: Breakdown): string {
    const lines = review.inputs.map(input => '- ' + describeEntry(input)
        + (breakdown && input.kind === 'asset' && input.value ? ` (${describeCounted(input, breakdown)})` : ''));
    if (review.methodologyBasis === 'default') lines.push('- No methodology was chosen, so the default was used.');
    return ['Inputs as entered, not confirmed. Anything not listed was not included:', ...lines].join('\n');
}

/** Only the assets a method does not count in full, because a comparison lists the inputs once. */
export function describeAdjustments(review: Review, breakdown: Breakdown): string {
    if (!breakdown.reconciled) return 'counted amounts unavailable';
    const adjusted = review.inputs.filter(input => {
        if (input.kind !== 'asset' || !input.value) return false;
        const item = breakdown.items.find(other => other.id === input.id);
        return !item || Math.round(item.gross * 100) !== Math.round(item.counted * 100);
    });
    return adjusted.map(input => `${input.label} ${describeCounted(input, breakdown)}`).join('; ') || 'none, all assets counted in full';
}
