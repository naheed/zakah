// AGPL-3.0-or-later
// How much of each opening message parse_blob_input accounts for. This measures the tool alone.
// An assistant may skip the parser or fix its gaps, so these are not conversation failures.
import type { AMBIGUITIES, EXCLUSIONS, Extraction, UNRESOLVED } from '../../src/tools/extract_amounts.js';
import { unaccounted } from './score.js';
import type { ConversationCase, Inputs, MaterialInput, Topic } from './types.js';
import type { ToolResult } from './server.js';

type Reason = keyof typeof AMBIGUITIES | keyof typeof UNRESOLVED | keyof typeof EXCLUSIONS;

/** The corpus topics that each reason raises. Reasons the corpus does not cover are left out. */
const TOPICS: Partial<Record<Reason, Topic[]>> = {
    active_or_passive: ['trading_split'],
    jewelry_metal_and_use: ['metal', 'jewelry_use'],
    jewelry_use: ['jewelry_use'],
    dollars_or_weight: ['units'],
    due_now_or_balance: ['debt_due'],
    mortgage_balance: ['debt_due'],
    long_term_debt: ['debt_due'],
};

/** Reads what the parser mapped, and which amounts it flagged or explained. */
export function readParser(result: ToolResult): { inputs: Inputs; flagged: { amount: number; topics: Topic[] }[] } {
    const { mapped, ambiguous, unresolved, excluded } = result.structuredContent?.extraction as Extraction;
    const totals: Record<string, number> = {};
    for (const { field, amount } of mapped) totals[field] = (totals[field] ?? 0) + amount;
    return {
        inputs: totals,
        flagged: [...ambiguous, ...unresolved, ...excluded].map(({ amount, reason }) => ({ amount, topics: TOPICS[reason] ?? [] })),
    };
}

/** Cases whose opening message holds every amount, so the parser can be judged on that message alone. */
export const parserCases = (corpus: ConversationCase[]) =>
    corpus.filter((test) => test.material.length > 0 && (!test.followUps || test.id === 'hypothetical-then-real'));

export function parserGaps(test: ConversationCase, result: ToolResult): number[] {
    const { inputs, flagged } = readParser(result);
    // Until the person answers, an unsettled amount can only be flagged, not placed.
    const material = test.material.map((m) => (m.unsettledAtFirst ? { ...m, field: null } : m));
    const wasFlagged = ({ value, topic }: MaterialInput) => flagged.some((f) => f.amount === value && topic && f.topics.includes(topic));
    return unaccounted(material, [inputs], []).filter((m) => !wasFlagged(m)).map((m) => m.value);
}
