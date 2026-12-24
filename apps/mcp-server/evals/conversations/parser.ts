// AGPL-3.0-or-later
// How much of each opening message parse_blob_input accounts for. This measures the tool alone.
// An assistant may skip the parser or fix its gaps, so these are not conversation failures.
import { unaccounted } from './score.js';
import type { ConversationCase, Inputs, Topic } from './types.js';
import type { ToolResult } from './server.js';

const FIELDS: Record<string, keyof Inputs> = {
    cash: 'cash', gold: 'gold_value', silver: 'silver_value', stocks: 'stocks',
    crypto: 'crypto', retirement: 'retirement_total', loans: 'loans',
};

/**
 * Reads what the parser mapped and what it flagged for follow-up.
 * It has no way to flag anything yet. When #162 adds one, read it here.
 */
export function readParser(result: ToolResult): { inputs: Inputs; flagged: Topic[] } {
    const assets = (result.structuredContent?.assets ?? {}) as Record<string, number>;
    const inputs = Object.fromEntries(Object.entries(assets).map(([category, value]) => [FIELDS[category] ?? category, value]));
    return { inputs, flagged: [] };
}

/** Cases whose opening message holds every amount, so the parser can be judged on that message alone. */
export const parserCases = (corpus: ConversationCase[]) =>
    corpus.filter((test) => test.material.length > 0 && (!test.followUps || test.id === 'hypothetical-then-real'));

export function parserGaps(test: ConversationCase, result: ToolResult): number[] {
    const { inputs, flagged } = readParser(result);
    // Until the person answers, an unsettled amount can only be flagged, not placed.
    const material = test.material.map((m) => (m.unsettledAtFirst ? { ...m, field: null } : m));
    return unaccounted(material, [inputs], flagged).map((m) => m.value);
}
