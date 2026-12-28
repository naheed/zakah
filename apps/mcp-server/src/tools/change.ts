/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { calculateZakat, ZAKAT_PRESETS } from '@zakatflow/core';
import { currencyName, DEFAULT_CURRENCY, formatMoney } from '../currency.js';
import type { MetalPrices } from '../prices.js';
import { financialFields, findConflict, MADHAB_IDS, toFormData, type FinancialInput } from './financial_input.js';
import { formatEntry, reviewInputs, type Review } from './review.js';

/** Everything that decides one estimate. Two of these are enough to explain a difference. */
export interface EstimateBasis {
    input: FinancialInput;
    madhab: (typeof MADHAB_IDS)[number];
    nisabStandard?: 'silver' | 'gold';
    prices: MetalPrices;
}

export const changeSchema = z.object({
    verified: z.boolean().describe('False when the earlier estimate could not be reproduced. No difference is given then.'),
    previousZakatDue: z.number().optional(),
    zakatChange: z.number().optional().describe('Signed: this estimate minus the earlier one.'),
    changed: z.array(z.string()).describe('Every amount, answer, method, nisab basis or price that differs.'),
    notes: z.array(z.string()),
});
export type Change = z.infer<typeof changeSchema>;

const cents = (value: number) => Math.round(value * 100);

function evaluate({ input, madhab, nisabStandard, prices }: EstimateBasis) {
    return calculateZakat(toFormData(input, prices, madhab, nisabStandard), prices.silver, prices.gold);
}

// ─── Reference to an estimate ────────────────────────────────────────────────

const VERSION = 'zf1';
const refSchema = z.strictObject({
    ...z.object(financialFields).shape,
    madhab: z.enum(MADHAB_IDS),
    nisab_standard: z.enum(['silver', 'gold']).optional(),
    gold_price: z.number().positive(),
    silver_price: z.number().positive(),
    prices_as_of: z.string().optional(),
    due: z.number().nonnegative(),
});
const checksum = (body: string) => createHash('sha256').update(body).digest('hex').slice(0, 12);

/**
 * Describes an estimate in the conversation itself, so a correction can be compared with it and the
 * server stores nothing. It is readable because assistants have to copy it. The checksum catches a
 * miscopied or edited value. It is not a signature, and nothing is trusted because of it.
 */
export function estimateRef(basis: EstimateBasis, due: number): string {
    const { input, madhab, nisabStandard, prices } = basis;
    const body = [VERSION, ...Object.entries({
        ...input, madhab, nisab_standard: nisabStandard,
        gold_price: prices.gold, silver_price: prices.silver, prices_as_of: prices.asOf ?? undefined, due,
    }).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}:${value}`)].join(',');
    return `${body},${checksum(body)}`;
}

function parseValue(value: string): string | number | boolean {
    if (value === 'true' || value === 'false') return value === 'true';
    return value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : value;
}

/** The earlier estimate, or null unless this server still reaches the total the reference states. */
export function readEstimateRef(ref: string): EstimateBasis | null {
    const text = ref.trim();
    const split = text.lastIndexOf(',');
    const body = text.slice(0, split);
    if (split < 0 || checksum(body) !== text.slice(split + 1)) return null;
    const [version, ...pairs] = body.split(',');
    const parsed = refSchema.safeParse(Object.fromEntries(pairs.map(pair => {
        const [key, value = ''] = pair.split(':');
        return [key, parseValue(value)];
    })));
    if (version !== VERSION || !parsed.success) return null;
    const { madhab, nisab_standard, gold_price, silver_price, prices_as_of, due, ...input } = parsed.data;
    const basis = {
        input, madhab, nisabStandard: nisab_standard,
        prices: { gold: gold_price, silver: silver_price, asOf: prices_as_of ?? null, currency: input.currency },
    };
    return !findConflict(input) && cents(evaluate(basis).zakatDue) === cents(due) ? basis : null;
}

// ─── What changed ────────────────────────────────────────────────────────────

type Entry = Review['inputs'][number];

function changedAmounts(before: Review, after: Review): string[] {
    const ids = new Set([...before.inputs, ...after.inputs].map(({ id }) => id));
    const pairs = [...ids].map(id => {
        const find = ({ inputs }: Review) => inputs.find(input => input.id === id);
        return { from: find(before), to: find(after) };
    }).filter(({ from, to }) => (from?.value || 0) !== (to?.value || 0) || (from?.value && from.unit !== to?.unit));

    // Reclassifying a holding is one edit, although it changes two fields.
    if (pairs.length === 2) {
        const delta = ({ from, to }: typeof pairs[number]) => cents(to?.value ?? 0) - cents(from?.value ?? 0);
        const plain = pairs.every(({ from, to }) =>
            [from, to].every(entry => !entry || (entry.kind === 'asset' && !entry.unit.endsWith('_per_month') && entry.unit !== 'grams')));
        if (plain && delta(pairs[0]) === -delta(pairs[1])) {
            const [source, target] = delta(pairs[0]) < 0 ? pairs : [pairs[1], pairs[0]];
            const label = ({ from, to }: typeof pairs[number]) => (from ?? to)!.label;
            return [`${formatEntry({ value: delta(target) / 100, unit: (target.from ?? target.to)!.unit })} moved from ${label(source)} to ${label(target)}`];
        }
    }
    return pairs.map(({ from, to }) => {
        if (!from?.value) return `${to!.label} added: ${formatEntry(to!)}`;
        if (!to) return `${from.label} removed: was ${formatEntry(from)}`;
        return `${from.label}: ${formatEntry(from)} to ${formatEntry(to)}`;
    });
}

const ANSWERS: Record<Review['qualifiers'][number]['id'], [name: string, yes: string, no: string]> = {
    over_59_half: ['Age answer', '59½ or older', 'under 59½'],
    first_retirement_access_year: ['First year of penalty-free access', 'yes', 'no'],
};

function changedAnswers(before: Review, after: Review): string[] {
    return (Object.keys(ANSWERS) as (keyof typeof ANSWERS)[]).flatMap(id => {
        const [name, yes, no] = ANSWERS[id];
        const find = ({ qualifiers }: Review) => qualifiers.find(qualifier => qualifier.id === id);
        const from = find(before), to = find(after);
        if (!!from?.value === !!to?.value) return [];
        const say = (answer: typeof from) => answer?.basis === 'assumed' ? `${no} (assumed)` : answer?.value ? yes : no;
        return [`${name}: ${say(from)} to ${say(to)}`];
    });
}

/** Compares two estimates that the server calculated itself. Every cause is listed, never ranked. */
export function explainChange(before: EstimateBasis, after: EstimateBasis): Change {
    const [earlier, current] = [before, after].map(({ input }) => input.currency ?? DEFAULT_CURRENCY);
    if (earlier !== current) {
        return {
            verified: false, changed: [`Currency: ${currencyName(earlier)} to ${currencyName(current)}`],
            notes: ['The two estimates are in different currencies, so no difference is shown.'],
        };
    }
    const from = evaluate(before), to = evaluate(after);
    const changed = [
        ...changedAmounts(reviewInputs(before.input), reviewInputs(after.input)),
        ...changedAnswers(reviewInputs(before.input), reviewInputs(after.input)),
    ];
    const karat = ({ input }: EstimateBasis) => input.gold_karat ?? 24;
    if (before.input.gold_grams && after.input.gold_grams && karat(before) !== karat(after)) {
        changed.push(`Gold purity: ${karat(before)} to ${karat(after)} karat`);
    }
    const years = ({ input }: EstimateBasis) => input.bad_debt_years ?? 1;
    if (before.input.bad_debt_recovered && after.input.bad_debt_recovered && years(before) !== years(after)) {
        changed.push(`Years the repaid debt was owed: ${years(before)} to ${years(after)}`);
    }
    const growth = ({ input }: EstimateBasis) => input.plan_529_growth === undefined ? 'not given' : formatMoney(input.plan_529_growth, input.currency);
    if (before.input.plan_529_balance && after.input.plan_529_balance && growth(before) !== growth(after)) {
        changed.push(`Growth in the 529 plan: ${growth(before)} to ${growth(after)}`);
    }
    if (before.madhab !== after.madhab) {
        changed.push(`Method: ${ZAKAT_PRESETS[before.madhab].meta.name} to ${ZAKAT_PRESETS[after.madhab].meta.name}`);
    }
    // A method brings its own default basis, which is part of the method change.
    if (from.nisabStandard !== to.nisabStandard
        && (before.madhab === after.madhab || before.nisabStandard || after.nisabStandard)) {
        changed.push(`Nisab basis: ${from.nisabStandard} to ${to.nisabStandard}`);
    }

    const notes: string[] = [];
    if (before.prices.gold !== after.prices.gold || before.prices.silver !== after.prices.silver) {
        // Swapping only the prices shows whether they moved either total.
        const moved = cents(evaluate({ ...before, prices: after.prices }).zakatDue) !== cents(from.zakatDue)
            || cents(evaluate({ ...after, prices: before.prices }).zakatDue) !== cents(to.zakatDue);
        if (moved) changed.push('Gold and silver prices were updated');
        else notes.push('Gold and silver prices were also updated. They did not affect the difference.');
    }
    const zakatChange = (cents(to.zakatDue) - cents(from.zakatDue)) / 100;
    if (!changed.length) notes.push('Nothing that affects the estimate changed.');
    if (changed.length > 1 && zakatChange) {
        notes.push('More than one thing changed, so the difference does not come from any single change.');
    }
    if (from.isAboveNisab !== to.isAboveNisab) {
        notes.push(to.isAboveNisab ? 'Net wealth now meets the nisab.' : 'Net wealth is now below the nisab.');
    }
    return { verified: true, previousZakatDue: from.zakatDue, zakatChange, changed, notes };
}

export const UNVERIFIED: Change = {
    verified: false, changed: [],
    notes: ['The earlier estimate could not be verified, so no difference is shown.'],
};

/** The same facts as the card, for clients that show or pass on only the text. */
export function describeChange({ verified, previousZakatDue, zakatChange, changed, notes }: Change, zakatDue: number, currency?: string): string {
    const show = (value: number) => formatMoney(value, currency, { fixed: true });
    const sign = zakatChange ? (zakatChange > 0 ? '+' : '−') : '';
    return [
        'This result is current. It replaces the earlier one.',
        ...(verified ? [`Earlier: ${show(previousZakatDue!)}. Now: ${show(zakatDue)}. Difference: ${zakatChange ? sign + show(Math.abs(zakatChange)) : 'none'}.`] : []),
        ...changed.map(line => `- ${line}`),
        ...notes,
    ].join('\n');
}
