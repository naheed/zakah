/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { z } from 'zod';
import { categoryLabel } from './explanation.js';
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
type AmountField = Exclude<keyof FinancialInput, 'over_59_half' | 'first_retirement_access_year'>;

const QUALIFIERS = ['over_59_half', 'first_retirement_access_year'] as const;
const AMOUNT_FIELDS = Object.keys(financialFields)
    .filter(field => !(QUALIFIERS as readonly string[]).includes(field)) as AmountField[];
const DEDUCTIONS = new Set<AmountField>([
    'loans', 'unpaid_bills', 'monthly_mortgage', 'student_loans', 'property_tax', 'living_expenses',
]);
const MONTHLY = new Set<AmountField>(['monthly_mortgage', 'living_expenses']);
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
            label: categoryLabel(id),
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
