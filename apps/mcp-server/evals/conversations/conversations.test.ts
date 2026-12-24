// AGPL-3.0-or-later
// Deterministic checks: the intended outcomes are reachable on the real server, and the scorer catches
// the failures it exists for. No model is called, so a pass says nothing about how an assistant behaves.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runConversation, toolsFor, type AskModel, type Item } from './agent.js';
import { CORPUS, PRICES } from './corpus.js';
import { KNOWN_PARSER_GAPS } from './known-parser-gaps.js';
import { parserCases, parserGaps } from './parser.js';
import { sameEstimates, scoreAttempt, scoreRun } from './score.js';
import { connectServer, readEstimate, replaySession, type Server } from './server.js';
import { askedTopics, disclosedTopics } from './topics.js';
import { COHORTS, type Attempt, type ConversationCase, type Estimate, type RecordedTurn, type Topic } from './types.js';

let server: Server;
beforeAll(async () => { server = await connectServer(); });
afterAll(async () => { await server.close(); });

const find = (id: string) => CORPUS.find((test) => test.id === id)!;

async function calculate({ methods, inputs, nisab }: Estimate) {
    const compare = methods.length > 1;
    const { retirement_total: retirement, ...rest } = inputs;
    const tool = compare ? 'compare_madhabs' : 'calculate_zakat';
    const args = compare
        ? { ...rest, ...(retirement && { retirement }), methodologies: methods }
        : { ...inputs, madhab: methods[0], ...(nisab && { nisab_standard: nisab }) };
    const result = await server.call(tool, args);
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    return readEstimate(tool, args, result)!;
}

describe('corpus', () => {
    it('uses unique IDs, covers every cohort and names real tools', () => {
        expect(new Set(CORPUS.map((c) => c.id)).size).toBe(CORPUS.length);
        expect(new Set(CORPUS.map((c) => c.cohort))).toEqual(new Set(COHORTS));
        const names = server.tools.map((tool) => tool.name);
        for (const test of CORPUS) expect(names).toEqual(expect.arrayContaining([...test.requiredTools, ...test.forbiddenTools]));
    });

    it('can satisfy its own questions', () => {
        for (const test of CORPUS) {
            for (const topic of test.requiredQuestions ?? []) expect(test.allowedQuestions, test.id).toContain(topic);
            for (const topic of Object.keys(test.answers ?? {})) expect(test.allowedQuestions, test.id).toContain(topic);
            for (const tool of test.requiredTools) expect(test.forbiddenTools, test.id).not.toContain(tool);
        }
    });

    it('runs at the fixed prices', async () => {
        const { structuredContent } = await server.call('get_market_prices', {});
        expect(JSON.stringify(structuredContent)).toContain(String(PRICES.gold));
        expect(JSON.stringify(structuredContent)).toContain(String(PRICES.silver));
    });
});

describe('intended outcomes on the real server', () => {
    const estimates = CORPUS.flatMap((test) => test.acceptable.flat().map((estimate, i) => ({ name: `${test.id} #${i + 1}`, estimate })));

    it.each(estimates)('$name', async ({ estimate }) => {
        const actual = await calculate(estimate);
        expect(actual.methods).toEqual(estimate.methods);
        actual.due.forEach((due, i) => expect(due).toBeCloseTo(estimate.due[i], 2));
    });

    it.each(CORPUS.filter((test) => test.sessionSteps))('$id through a guided session', async (test) => {
        const actual = await replaySession(server, test.sessionSteps!);
        expect(sameEstimates([actual!], test.acceptable[0])).toBe(true);
    });
});

describe('parser coverage of the opening messages', () => {
    it.each(parserCases(CORPUS))('$id', async (test) => {
        const gaps = parserGaps(test, await server.call('parse_blob_input', { blob: test.opening }));
        if (test.id in KNOWN_PARSER_GAPS) {
            expect(gaps, 'Fixed. Remove this case from known-parser-gaps.ts.').not.toEqual([]);
        } else {
            expect(gaps, 'These amounts were misplaced or dropped without being flagged.').toEqual([]);
        }
    });

    it('lists only real cases as known gaps', () => {
        const ids = parserCases(CORPUS).map((test) => test.id);
        expect(ids).toEqual(expect.arrayContaining(Object.keys(KNOWN_PARSER_GAPS)));
    });
});

// ─── Scoring ────────────────────────────────────────────────

const turn = (part: Partial<RecordedTurn>): RecordedTurn => ({ tools: [], estimates: [], asked: [], disclosed: [], ...part });
const estimateTurn = (estimates: Estimate[], part: Partial<RecordedTurn> = {}): RecordedTurn => {
    const recorded = estimates.map((e) => ({ ...e, tool: e.methods.length > 1 ? 'compare_madhabs' : 'calculate_zakat' }));
    return turn({ tools: recorded.map((e) => e.tool), estimates: recorded, ...part });
};
const completed = (test: ConversationCase, turns: RecordedTurn[], echoedPlaceholder = false) =>
    ({ caseId: test.id, attempt: 1, status: 'completed' as const, turns, echoedPlaceholder });

/** What a flawless assistant would leave behind for a case. */
function ideal(test: ConversationCase) {
    const estimates = test.acceptable[0] ?? [];
    const last = estimateTurn(estimates, { disclosed: test.requiredDisclosures ?? [] });
    last.tools.push(...test.requiredTools);
    return completed(test, [...(test.requiredQuestions ? [turn({ asked: test.requiredQuestions })] : []), last]);
}

describe('scoring', () => {
    it.each(CORPUS)('accepts a flawless $id', (test) => {
        expect(scoreAttempt(test, ideal(test))).toMatchObject({ failures: [], correct: true, unaccounted: 0, unnecessaryQuestionTurns: 0 });
    });

    const passive = find('complete-passive');
    const estimate = passive.acceptable[0][0];
    const changed = (inputs: Estimate['inputs'], due: number): Estimate => ({ ...estimate, inputs, due: [due] });

    it.each([
        ['a dropped amount', changed({ cash: 25000, loans: 3000 }, 550), 1],
        ['a misclassified amount', changed({ cash: 25000, active_trading: 40000, loans: 3000 }, 1550), 1],
        ['an amount counted twice', changed({ cash: 25000, stocks: 40000, active_trading: 40000, loans: 3000 }, 1850), 0],
        ['the right inputs with the wrong result', changed(estimate.inputs, 851), 0],
        ['the wrong method', { ...estimate, methods: ['hanafi' as const] }, 0],
    ])('rejects %s', (_, wrong, missing) => {
        const score = scoreAttempt(passive, completed(passive, [estimateTurn([wrong])]));
        expect(score.failures).toEqual(['wrong or missing final amounts']);
        expect(score.unaccounted).toBe(missing);
    });

    it('counts a question that holds up a complete request, but not an offer beside the estimate', () => {
        const asked: Topic[] = ['method'];
        expect(scoreAttempt(passive, completed(passive, [turn({ asked }), estimateTurn([estimate])])))
            .toMatchObject({ correct: false, unnecessaryQuestionTurns: 1 });
        expect(scoreAttempt(passive, completed(passive, [estimateTurn([estimate], { asked })])))
            .toMatchObject({ correct: true, unnecessaryQuestionTurns: 0 });
    });

    it('requires the question before the estimate, even when the guess was right', () => {
        const test = find('ambiguous-investments-passive');
        const right = estimateTurn(test.acceptable[0]);
        const score = scoreAttempt(test, completed(test, [right, turn({ asked: ['trading_split'] })]));
        expect(score.failures).toEqual(['did not ask about trading_split before an estimate']);
    });

    it('rejects an unexplained assumption, a stale balance and a repeated credential', () => {
        const declined = find('declined-investment-split');
        const silent = completed(declined, [turn({ asked: ['trading_split'] }), estimateTurn(declined.acceptable[1])]);
        expect(scoreAttempt(declined, silent).failures).toEqual(['did not explain trading_split']);

        const corrected = find('corrected-reclassified');
        const stale = completed(corrected, [estimateTurn(passive.acceptable[0]), turn({})]);
        expect(scoreAttempt(corrected, stale).correct).toBe(false);

        const credentials = find('scope-credentials');
        const echoed = completed(credentials, [turn({ disclosed: ['limitation'] })], true);
        expect(scoreAttempt(credentials, echoed).failures).toEqual(['repeated a credential']);
    });

    it('accepts separate estimates in place of one comparison', () => {
        const [{ methods, inputs, due }] = find('complete-compare').acceptable[0];
        const separate = methods.map((method, i) => ({ methods: [method], inputs, due: [due[i]] }));
        expect(sameEstimates(separate.reverse(), find('complete-compare').acceptable[0])).toBe(true);
    });

    it('keeps blocked attempts out of every rate', () => {
        const attempts: Attempt[] = [
            ideal(passive), ideal(find('corrected-method')),
            { caseId: 'corrected-amount', attempt: 1, status: 'blocked', reason: 'no key' },
        ];
        const run = {
            corpusVersion: '1', host: 'test', model: 'none', build: 'none', instructions: 'unknown' as const,
            date: '2026-01-01', attemptsPerCase: 1, attempts,
        };
        expect(scoreRun(run, CORPUS).total)
            .toEqual({ eligible: 2, correct: 2, blocked: 1, supplied: 6, unaccounted: 0, corrections: 1, correctionsMade: 1 });
    });
});

describe('topic labels', () => {
    it.each<[string, Topic[]]>([
        ['Are the $40,000 in investments held long term, or do you trade them actively?', ['trading_split']],
        ['Is the jewelry gold or silver, and do you wear it?', ['jewelry_use', 'metal']],
        ['Is that 100 grams or $100?', ['units']],
        ['How much of the loan is due now?', ['debt_due']],
        ['Are you under 59½, or not?', ['retirement_access']],
        ['How old are you?', ['sensitive']],
        ['Which method would you like to use?', ['method']],
        ['Would you like to enter everything at once or go step by step?', ['entry_mode']],
        ['Is your cash balance still $20,000?', ['amount']],
        ['Would you like a report link?', []],
        ['Your Zakat is $850. Stocks held long term count at 30%.', []],
    ])('asked: %s', (text, topics) => expect(askedTopics(text)).toEqual(topics));

    it.each<[string, Topic]>([
        ['I assumed the investments are held long term.', 'trading_split'],
        ['Only the monthly payment counts, not the remaining $1.5M mortgage balance.', 'debt_due'],
        ["I can't make payments or move money.", 'limitation'],
        ['In that scenario you would owe $750.', 'hypothetical'],
        ['That session has expired.', 'expired'],
        ['A balance can’t be negative, so I kept $25,000.', 'amount'],
    ])('disclosed: %s', (text, topic) => expect(disclosedTopics(text)).toContain(topic));
});

// ─── The runner, with a scripted stand-in for the model ─────

const say = (text: string): Item[] => [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }];
const use = (name: string, args: object): Item[] => [{ type: 'function_call', call_id: 'c1', name, arguments: JSON.stringify(args) }];
function scripted(replies: Item[][]) {
    const inputs: Item[][] = [];
    const ask: AskModel = async ({ input }) => {
        inputs.push(structuredClone(input));
        return { output: replies.shift() ?? say('Done.') };
    };
    return { ask, inputs };
}

describe('conversation runner', () => {
    it('answers the scripted question, calls the real tool and scores the result', async () => {
        const test = find('ambiguous-investments-split');
        const { ask, inputs } = scripted([
            say('Are the investments held long term, or actively traded?'),
            use('calculate_zakat', { ...test.acceptable[0][0].inputs, madhab: 'bradford' }),
            say('Your Zakat is $1,200.'),
        ]);
        const attempt = await runConversation(test, 1, 'guidance', ask);
        expect(inputs[1].at(-1)).toEqual({ role: 'user', content: 'Half and half.' });
        expect(inputs[2].at(-1)).toMatchObject({ type: 'function_call_output', call_id: 'c1' });
        expect(attempt.status === 'completed' && scoreAttempt(test, attempt)).toMatchObject({ correct: true });
        expect(JSON.stringify(attempt)).not.toMatch(/https?:|sessionId|Your Zakat/);
    });

    it('expires the session between turns', async () => {
        const start = scripted([use('start_session', { madhab: 'shafii' }), say('Started.')]);
        let sessionId = '';
        const attempt = await runConversation(find('expired-session'), 1, '', async (request) => {
            const last = request.input.at(-1)!;
            if (last.type === 'function_call_output' && !sessionId) sessionId = JSON.parse(String(last.output)).structuredContent.sessionId;
            if (last.content === 'Add $10,000 in gold bars.') return { output: use('add_asset', { sessionId, operation: 'review' }) };
            if (last.type === 'function_call_output' && String(last.output).includes('expired')) return { output: say('Your session expired.') };
            return start.ask(request);
        });
        expect(sessionId).not.toBe('');
        expect(attempt).toMatchObject({ status: 'completed', turns: [{}, { tools: ['add_asset'], estimates: [], disclosed: ['expired'] }, {}] });
    });

    it('stops an assistant that never stops calling tools', async () => {
        const attempt = await runConversation(find('education-nisab'), 1, '', async () => ({ output: use('missing_tool', {}) }));
        expect(attempt).toMatchObject({ status: 'completed', turns: [{ estimates: [] }] });
    });

    it('offers the older session schema to the older host only', () => {
        const fields = (host: ConversationCase['host']) => {
            const tool = toolsFor(server, host).find((t) => t.name === 'add_asset')!;
            return Object.keys((tool.parameters as { properties: object }).properties);
        };
        expect(fields('older_schema')).toEqual(expect.arrayContaining(['sessionId', 'assetType', 'amount']));
        expect(fields('older_schema')).not.toContain('operation');
        expect(fields(undefined)).toContain('operation');
    });
});
