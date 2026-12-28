// AGPL-3.0-or-later
import { isAmount } from './format';
import type { Change, NisabDetails, Review, ComparisonResult, SessionProgress, ZakatResult } from './types';

export type View = {
    /** ISO 4217 code of the amounts. Older servers leave it out and use dollars. */
    currency?: string;
} & (
    | { kind: 'nisab'; name: string; details: NisabDetails }
    | { kind: 'pending' }
    | { kind: 'error'; message: string }
    | { kind: 'session'; data: SessionProgress }
    | { kind: 'comparison'; data: ComparisonResult }
    | { kind: 'result'; data: ZakatResult });

export const failure = (message: string): View => ({kind: 'error', message});
const malformed = failure('The calculation is incomplete. Ask in chat to check the inputs and recalculate.');
const record = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);
const named = (value: unknown) => typeof value === 'string' && !!value.trim();

// Only display known guidance. Raw protocol errors may contain financial inputs.
function recovery(detail: string) {
    if (/session changed|expectedRevision/i.test(detail))
        return failure('This session changed. Review the latest balances in chat before confirming your correction.');
    if (/session not found|expired session|session has expired/i.test(detail))
        return failure('This session is unavailable. Start a new session in chat and confirm your balances.');
    if (/choose different|duplicate method/i.test(detail))
        return failure('Choose two to four different methods in chat.');
    if (/currency/i.test(detail))
        return failure('Say in chat which currency your amounts are in. Amounts in different currencies cannot be added up.');
    if (/gold_grams|silver_grams/i.test(detail))
        return failure('Enter each metal in grams or by value, using one unit per holding.');
    if (/market price|metal price/i.test(detail))
        return failure('Current prices are unavailable. Ask in chat to check prices again later.');
    return failure('The update could not be confirmed. Check your balances in chat before trying again.');
}

function validNisab(d: unknown): d is NisabDetails {
    return record(d) && (d.standard === 'gold' || d.standard === 'silver')
        && isAmount(d.gramsRequired) && isAmount(d.nisabValue)
        && (d.asOf === null || typeof d.asOf === 'string')
        && (d.freshness === 'current' || d.freshness === 'stale' || d.freshness === 'fallback')
        && (d.basis === 'default' || d.basis === 'override');
}

const validUnassessed = (list: unknown) => list === undefined || (Array.isArray(list) &&
    list.every(x => record(x) && named(x.id) && named(x.label) && isAmount(x.value)));

function validBreakdown(b: unknown) {
    if (b === undefined) return true;
    return record(b) && typeof b.reconciled === 'boolean' && Array.isArray(b.items) &&
        b.items.every(i => record(i) && named(i.id) && named(i.label) && isAmount(i.counted) && isAmount(i.gross)) &&
        Array.isArray(b.assumptions) && b.assumptions.every(named) && isAmount(b.deductions) &&
        (b.rateOverrides === undefined || (Array.isArray(b.rateOverrides) &&
            b.rateOverrides.every(x => record(x) && named(x.label) && isAmount(x.amount) && isAmount(x.rate)))) &&
        validUnassessed(b.unassessed);
}

const validEntry = (i: Record<string, unknown>) => named(i.label) && isAmount(i.value) &&
    (i.kind === 'asset' || i.kind === 'deduction') &&
    typeof i.unit === 'string' && /^(?:[a-z]{3}(?:_per_month)?|grams)$/.test(i.unit);

/** Review data is optional detail. Hide it when it is malformed or from a newer version, and keep the estimate. */
function validReview(r: unknown): r is Review {
    const unique = (list: Record<string, unknown>[]) => new Set(list.map(x => x.id)).size === list.length;
    return record(r) && r.version === 1 &&
        (r.methodologyBasis === undefined || r.methodologyBasis === 'requested' || r.methodologyBasis === 'default') &&
        Array.isArray(r.inputs) && r.inputs.every(i => record(i) && named(i.id) && validEntry(i) &&
            (i.provenance === undefined || i.provenance === 'unknown')) && unique(r.inputs) &&
        Array.isArray(r.qualifiers) && r.qualifiers.every(q => record(q) && typeof q.value === 'boolean' &&
            (q.id === 'over_59_half' || q.id === 'first_retirement_access_year') &&
            (q.basis === 'entered' || q.basis === 'assumed')) && unique(r.qualifiers);
}

/** Hide a change that does not lead to the total on the same card. A wrong difference is worse than none. */
function validChange(c: unknown, due: unknown): c is Change {
    if (!record(c) || ![c.changed, c.notes].every(list => Array.isArray(list) && list.every(named))) return false;
    if (c.verified === false) return true;
    return c.verified === true && isAmount(due) && isAmount(c.previousZakatDue) && Number.isFinite(c.zakatChange) &&
        Math.abs(c.previousZakatDue + (c.zakatChange as number) - due) < 0.015;
}

/** An amount without a readable currency can't be shown, because a wrong symbol is worse than no card. */
const validCurrency = (c: unknown) => c === undefined || (typeof c === 'string' && /^[A-Z]{3}$/.test(c));

export function readView(result: unknown): View {
    const view = readContent(result);
    if (view.kind === 'error' || view.kind === 'pending') return view;
    const { currency } = (result as { structuredContent: { currency?: string } }).structuredContent;
    return validCurrency(currency) ? { ...view, currency } : malformed;
}

function readContent(result: unknown): View {
    if (!record(result)) return malformed;
    if (result.isError) {
        const text = Array.isArray(result.content) ? result.content.find(item => item?.type === 'text')?.text : '';
        return recovery(typeof text === 'string' ? text : '');
    }
    const d = result.structuredContent;
    if (!record(d)) return malformed;
    if (!validBreakdown(d.breakdown)) return malformed;
    if (d.nisabDetails !== undefined && !validNisab(d.nisabDetails)) return malformed;
    if (d.type === 'nisab_info') {
        if (typeof d.methodologyName !== 'string' || !validNisab(d.nisabDetails)) return malformed;
        return { kind: 'nisab', name: d.methodologyName, details: d.nisabDetails };
    }
    if (d.type === 'comparison') {
        if (d.differences !== undefined && (!Array.isArray(d.differences) ||
            !d.differences.every(diff=>record(diff) && named(diff.to) && named(diff.from) &&
                Number.isFinite(diff.netChange) && Number.isFinite(diff.zakatChange) && Array.isArray(diff.itemIds)))) return malformed;
        if (!Array.isArray(d.comparisons) || d.comparisons.length < 2 || d.comparisons.length > 4 ||
            !d.comparisons.every(r => record(r) && named(r.methodologyId) && named(r.methodologyName) && validBreakdown(r.breakdown) &&
                (r.nisabDetails === undefined || validNisab(r.nisabDetails))) ||
            new Set(d.comparisons.map(r => r.methodologyId)).size !== d.comparisons.length) return malformed;
        return { kind: 'comparison', data: d as unknown as ComparisonResult };
    }
    if (d.type === 'session_progress') {
        const categories = ['cash','gold','silver','stocks','loans','retirement'];
        const validCategory = (value: unknown) => typeof value === 'string' && categories.includes(value);
        const balances = d.balances;
        if (balances !== undefined && (!record(balances) || !categories.every(k=>isAmount(balances[k])))) return malformed;
        for (const list of [d.reviewedCategories,d.skippedCategories]) {
            if (list !== undefined && (!Array.isArray(list) || !list.every(validCategory))) return malformed;
        }
        if (d.expiresAt !== undefined && (typeof d.expiresAt !== 'string' || !Number.isFinite(Date.parse(d.expiresAt)))) return malformed;
        if (d.details !== undefined && (!Array.isArray(d.details) || !d.details.every(i => record(i) && named(i.field) && validEntry(i)))) return malformed;
        if (!validUnassessed(d.unassessed)) return malformed;
        if (d.handoff !== undefined && (!record(d.handoff) || !record(d.handoff.amounts) ||
            !Object.values(d.handoff.amounts).every(isAmount))) return malformed;
        if (d.revision !== undefined && (typeof d.revision !== 'number' || !Number.isSafeInteger(d.revision) || d.revision < 0)) return malformed;
        if (!named(d.sessionId) || !named(d.methodology) || !Array.isArray(d.assets) ||
            !d.assets.every(a => record(a) && validCategory(a.type)
                && Number.isFinite(a.amount)) ||
            (d.runningZakat !== undefined && !isAmount(d.runningZakat))) return malformed;
        return {kind:'session', data: {...d, change: validChange(d.change, d.runningZakat) ? d.change : undefined} as unknown as SessionProgress};
    }
    if (named(d.methodology) && named(d.methodologyId) && typeof d.isAboveNisab === 'boolean' &&
        [d.zakatDue, d.nisab, d.totalAssets, d.totalLiabilities, d.netZakatableWealth].every(isAmount)) {
        return {kind:'result', data: {...d, review: validReview(d.review) ? d.review : undefined,
            change: validChange(d.change, d.zakatDue) ? d.change : undefined} as unknown as ZakatResult};
    }
    return malformed;
}
