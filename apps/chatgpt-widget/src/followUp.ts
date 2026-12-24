// AGPL-3.0-or-later
import { isAmount } from './format';
import type { Action } from './components/Actions';
import type { ComparisonResult, Difference, MethodologyEntry } from './types';

const JEWELRY = ['gold_jewelry', 'silver_jewelry'];
const INVESTMENTS = ['stocks', 'reits'];

type Topic = 'jewelry' | 'investments' | 'threshold';
const LABELS: Record<Topic, string> = {
    jewelry: 'Why is worn jewelry treated differently?',
    investments: 'Why are long-term investments counted differently?',
    threshold: 'Why does only one meet the nisab?',
};
const PROMPTS: Record<Topic, (first: string, second: string) => string> = {
    jewelry: (first, second) => `Why do ${first} and ${second} treat worn jewelry differently?`,
    investments: (first, second) => `Why do ${first} and ${second} count long-term investments differently?`,
    threshold: (first, second) => `Why does only one of ${first} and ${second} meet its nisab here?`,
};

/** The one cause of a difference, when the counted amounts confirm it. */
function topicOf(diff: Difference, from: MethodologyEntry, to: MethodologyEntry): Topic | null {
    if (diff.kind === 'threshold') {
        return typeof from.isAboveNisab === 'boolean' && typeof to.isAboveNisab === 'boolean'
            && from.isAboveNisab !== to.isAboveNisab ? 'threshold' : null;
    }
    if (diff.kind !== 'assets' || diff.itemIds.length !== 1) return null;
    const [id] = diff.itemIds;
    const counted = [from, to].map(({ breakdown }) =>
        breakdown?.reconciled ? breakdown.items.find(item => item.id === id)?.counted : undefined);
    if (counted.includes(undefined) || counted[0] === counted[1]) return null;
    return JEWELRY.includes(id) ? 'jewelry' : INVESTMENTS.includes(id) ? 'investments' : null;
}

/**
 * One question about the largest difference with a single confirmed cause, between the reference
 * and another method. Null when there is none, or when two different causes are equally large.
 * The prompt becomes the person's own chat message, so it holds no amounts, links or session IDs.
 */
export function contextualQuestion(result: ComparisonResult, referenceId?: string): Action | null {
    const valid = result.comparisons.filter(row => !row.error && isAmount(row.zakatDue));
    const base = referenceId || valid[0]?.methodologyId;
    const candidates = (result.differences ?? []).flatMap(diff => {
        const from = valid.find(row => row.methodologyId === diff.from);
        const to = valid.find(row => row.methodologyId === diff.to);
        if (!from || !to || !diff.zakatChange || (diff.from !== base && diff.to !== base)) return [];
        const topic = topicOf(diff, from, to);
        return topic ? [{ topic, from, to, size: Math.abs(diff.zakatChange) }] : [];
    }).sort((a, b) => b.size - a.size);
    const [top] = candidates;
    if (!top || candidates.some(other => other.size === top.size && other.topic !== top.topic)) return null;
    return [LABELS[top.topic], `${PROMPTS[top.topic](top.from.methodologyName, top.to.methodologyName)} Explain it from the rules of both methods. There is no need to calculate again.`];
}
