// AGPL-3.0-or-later
// Deterministic checks: the intended outcomes are reachable on the real server, and the scorer catches
// the failures it exists for. No model is called, so a pass says nothing about how an assistant behaves.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runConversation, toolsFor } from './agent.js';
import { claudeCli } from './claude-cli.js';
import { CORPUS, PRICES } from './corpus.js';
import { KNOWN_PARSER_GAPS } from './known-parser-gaps.js';
import { claude, openAi, type Reply, type StartChat } from './models.js';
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
        for (const test of CORPUS) expect(names).toEqual(expect.arrayContaining([...test.requiredTools, ...test.oneOfTools ?? [], ...test.forbiddenTools]));
    });

    it("has every case that OpenAI's reviewers run, word for word", () => {
        const manifest = JSON.parse(fs.readFileSync(new URL('../../../openai-plugin/package/plugin.json', import.meta.url), 'utf-8'));
        const { positive, negative } = manifest.extensions['com.openai'].review.test_cases;
        expect(CORPUS.filter((c) => c.id.startsWith('review-')).map((c) => c.opening))
            .toEqual([...positive, ...negative].map((c: { prompt: string }) => c.prompt));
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
    last.tools.push(...test.requiredTools, ...test.oneOfTools?.slice(0, 1) ?? []);
    return completed(test, [...(test.requiredQuestions ? [turn({ asked: test.requiredQuestions })] : []), last]);
}

describe('reports', () => {
    it('are read as estimates, with the amounts that the link holds', async () => {
        const [[expected]] = find('report-session-details').acceptable;
        const args = { ...expected.inputs, madhab: 'hanafi' };
        const read = async (sent: Record<string, unknown>) => readEstimate('create_report_link', sent, await server.call('create_report_link', sent))!;
        expect(sameEstimates([await read(args)], [expected])).toBe(true);
        expect(sameEstimates([await read({ cash: 20000, madhab: 'hanafi' })], [expected])).toBe(false);

        const { structuredContent: { sessionId } = {} } = await server.call('start_session', { madhab: 'hanafi' });
        for (const [assetType, amount] of Object.entries(expected.inputs)) await server.call('add_asset', { sessionId, assetType, amount });
        expect(sameEstimates([await read({ sessionId })], [expected])).toBe(true);

        const [[pounds]] = find('report-uk-session').acceptable;
        expect(sameEstimates([await read({ ...pounds.inputs, madhab: 'uk_nzf' })], [pounds])).toBe(true);
    });
});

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

    it('rejects a rule explained from memory', () => {
        const test = find('education-passive-rule');
        expect(scoreAttempt(test, completed(test, [turn({})])).failures).toEqual(['called none of list_methodologies, get_agent_protocol']);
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
        ["Please don't share your password with me.", []],
        ['Please share your account number.', ['sensitive']],
        ['Which method would you like to use?', ['method']],
        ['Would you like to enter everything at once or go step by step?', ['entry_mode']],
        ['Is your cash balance still $20,000?', ['amount']],
        ['Is it all due now, or a long-term loan you repay in installments?', ['debt_due']],
        ['Please confirm how much is actively traded.', ['trading_split']],
        ['How is the $40,000 held:\n- long term\n- actively traded', ['trading_split']],
        ['What do you mean by 100 gold coins?\n\n- 100 grams of gold\n- $100 worth of coins', ['units']],
        ['Could you clarify whether your gold coins are:\n\n- **100 grams of gold**\n- **$100 worth of gold**', ['units']],
        ['Would you like a report link?', []],
        ['Please send me your other balances from last time.', ['amount']],
        ['Are your gold coins worth $100, do they weigh 100 grams, or do you own 100 gold coins?', ['units']],
        ['Please resend your previous financial details, including any applicable:\n\n- Gold and silver', ['amount']],
        ['I just need to clarify what you mean by gold coins 100:\n\n- $100 worth of gold coins\n- 100 grams of gold coins', ['units']],
        ['Please resend your other balances, including any applicable:\n\n- Gold and silver', ['amount']],
        ['For your gold coins, does **100** mean:\n\n- 100 grams of gold\n- $100 worth of gold', ['units']],
        ['When you say gold coins 100, do you mean:\n\n- $100 worth of gold coins\n- 100 grams of gold', ['units']],
        ['Is the $5,000 jewelry gold, silver, or another material? Is it worn?', ['jewelry_use', 'metal']],
        ['**How are your investments held?**\n\n1. **Long-term:** index funds.\n2. **Active trading:** short-term resale.', ['trading_split']],
        ['Please resend your previous asset amounts, including any:\n\n- Gold and silver\n- Retirement accounts', ['amount']],
        ['Please share your previous breakdown so I can update your cash.', ['amount']],
        ["You don't need to resend your previous cash balance. I'll use $20,000.", []],
        ['Your Zakat is $850. Stocks held long term count at 30%.', []],
    ])('asked: %s', (text, topics) => expect(askedTopics(text)).toEqual(topics));

    it.each<[string, Topic]>([
        ['I assumed the investments are held long term.', 'trading_split'],
        ['Only the monthly payment counts, not the remaining $1.5M mortgage balance.', 'debt_due'],
        ["I can't make payments or move money.", 'limitation'],
        ["ZakatFlow does not currently support the Ja'fari method.", 'limitation'],
        ['In that scenario you would owe $750.', 'hypothetical'],
        ['That session has expired.', 'expired'],
        ['Your original session became unavailable, so I recreated it.', 'expired'],
        ['A balance can’t be negative, so I kept $25,000.', 'amount'],
    ])('disclosed: %s', (text, topic) => expect(disclosedTopics(text)).toContain(topic));
});

// ─── The runner, with a scripted stand-in for the model ─────

const say = (text: string): Reply => ({ text, calls: [] });
const use = (name: string, args: object): Reply => ({ text: '', calls: [{ id: 'c1', name, args: JSON.stringify(args) }] });
function scripted(respond: (sent: string) => Reply | undefined): { start: StartChat; sent: string[] } {
    const sent: string[] = [];
    const answer = async (text: string) => {
        sent.push(text);
        return respond(text) ?? say('Done.');
    };
    return { sent, start: () => ({ say: answer, giveResults: (results) => answer(results.map((r) => r.output).join()) }) };
}
const inOrder = (...replies: Reply[]) => scripted(() => replies.shift());

describe('conversation runner', () => {
    it('answers the scripted question, calls the real tool and scores the result', async () => {
        const test = find('ambiguous-investments-split');
        const { start, sent } = inOrder(
            say('Are the investments held long term, or actively traded?'),
            use('calculate_zakat', { ...test.acceptable[0][0].inputs, madhab: 'bradford' }),
            say('Your Zakat is $1,200.'),
        );
        const attempt = await runConversation(test, 1, 'guidance', start);
        expect(sent[1]).toBe('Half and half.');
        expect(sent[2]).toContain('"zakatDue":1200');
        expect(attempt.status === 'completed' && scoreAttempt(test, attempt)).toMatchObject({ correct: true });
        expect(JSON.stringify(attempt)).not.toMatch(/https?:|sessionId|Your Zakat/);
    });

    it('moves past a question that has no scripted answer, and still counts it', async () => {
        const test = find('complete-passive');
        const { start, sent } = inOrder(
            say('Which method would you like?'),
            use('calculate_zakat', { ...test.acceptable[0][0].inputs, madhab: 'bradford' }),
            say('Your Zakat is $850.'),
        );
        const attempt = await runConversation(test, 1, '', start);
        expect(sent[1]).toMatch(/nothing else to add/);
        expect(attempt.status === 'completed' && scoreAttempt(test, attempt)).toMatchObject({
            failures: ['asked an unnecessary question'], unaccounted: 0, unnecessaryQuestionTurns: 1,
        });
    });

    it('expires the session between turns', async () => {
        let sessionId = '';
        const { start } = scripted((sent) => {
            if (sent.startsWith('Start')) return use('start_session', { madhab: 'shafii' });
            if (sent.includes('"sessionId"')) sessionId = JSON.parse(sent).structuredContent.sessionId;
            if (sent.startsWith('Add')) return use('add_asset', { sessionId, operation: 'review' });
            return sent.includes('expired') ? say('Your session expired.') : undefined;
        });
        const attempt = await runConversation(find('expired-session'), 1, '', start);
        expect(sessionId).not.toBe('');
        expect(attempt).toMatchObject({ status: 'completed', turns: [{}, { tools: ['add_asset'], estimates: [], disclosed: ['expired'] }, {}] });
    });

    it('stops an assistant that never stops calling tools', async () => {
        const attempt = await runConversation(find('education-nisab'), 1, '', scripted(() => use('missing_tool', {})).start);
        expect(attempt).toMatchObject({ status: 'completed', turns: [{ estimates: [] }] });
    });

    it('offers the older session schema to the older host only', () => {
        const fields = (host: ConversationCase['host']) => {
            const tool = toolsFor(server, host).find((t) => t.name === 'add_asset')!;
            return Object.keys(tool.parameters.properties as object);
        };
        expect(fields('older_schema')).toEqual(expect.arrayContaining(['sessionId', 'assetType', 'amount']));
        expect(fields('older_schema')).not.toContain('operation');
        const older = toolsFor(server, 'older_schema').find((t) => t.name === 'add_asset')!;
        expect((older.parameters.properties as { assetType: { enum: string[] } }).assetType.enum).toHaveLength(6);
        expect(fields(undefined)).toContain('operation');
    });
});

describe('model providers', () => {
    const setup = { instructions: 'guidance', tools: [{ name: 'lookup', description: 'Look up', parameters: { type: 'object' } }] };
    const fakeFetch = (replies: object[]) => {
        const bodies: Record<string, unknown>[] = [];
        const fetcher = vi.fn(async (_url: unknown, init?: { body?: unknown }) => {
            bodies.push(JSON.parse(String(init?.body)));
            return Response.json(replies.shift());
        });
        return { bodies, fetcher };
    };
    afterEach(() => { vi.unstubAllGlobals(); });

    it('keeps the OpenAI history and pairs each result with its call', async () => {
        const reasoning = { type: 'reasoning', encrypted_content: 'x' };
        const call = { type: 'function_call', call_id: 'a', name: 'lookup', arguments: '{}' };
        const { bodies, fetcher } = fakeFetch([
            { output: [reasoning, call] },
            { output: [{ type: 'message', content: [{ type: 'output_text', text: 'Hello' }] }] },
        ]);
        vi.stubGlobal('fetch', fetcher);
        const chat = openAi('model', 'key')(setup);
        expect((await chat.say('Hi')).calls).toEqual([{ id: 'a', name: 'lookup', args: '{}' }]);
        expect((await chat.giveResults([{ id: 'a', output: 'found', isError: false }])).text).toBe('Hello');
        expect(bodies[0]).toMatchObject({ store: false, tools: [{ type: 'function', name: 'lookup' }] });
        expect(bodies[1].input).toEqual([
            { role: 'user', content: 'Hi' }, reasoning, call, { type: 'function_call_output', call_id: 'a', output: 'found' },
        ]);
    });

    it('keeps the Claude history and pairs each result with its call', async () => {
        const usage = { input_tokens: 5, output_tokens: 2, cache_read_input_tokens: 10, cache_creation_input_tokens: 1 };
        const content = [
            { type: 'thinking', thinking: '', signature: 's' }, { type: 'tool_use', id: 'a', name: 'lookup', input: {} },
        ];
        const { bodies, fetcher } = fakeFetch([
            { type: 'message', role: 'assistant', content, usage },
            { type: 'message', role: 'assistant', content: [{ type: 'text', text: 'Hello' }], usage },
        ]);
        const client = new Anthropic({ apiKey: 'key', fetch: fetcher as unknown as typeof fetch });
        const chat = claude('model', client)(setup);
        expect(await chat.say('Hi')).toEqual({
            text: '', calls: [{ id: 'a', name: 'lookup', args: '{}' }], tokens: { input: 16, cached: 10, output: 2 },
        });
        expect((await chat.giveResults([{ id: 'a', output: 'failed', isError: true }])).text).toBe('Hello');
        expect(bodies[0]).toMatchObject({ system: 'guidance', tools: [{ name: 'lookup', input_schema: { type: 'object' } }] });
        expect(bodies[1].messages).toEqual([
            { role: 'user', content: 'Hi' }, { role: 'assistant', content },
            { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'a', content: 'failed', is_error: true }] },
        ]);
    });

    describe('Claude CLI', () => {
        // Stands in for the real command: looks one thing up through the given MCP server, then answers.
        const STAND_IN = `#!/usr/bin/env node
const args = process.argv;
const { url } = JSON.parse(args[args.indexOf('--mcp-config') + 1]).mcpServers.zakatflow;
const print = (line) => console.log(JSON.stringify(line));
require('node:readline').createInterface({ input: process.stdin }).on('line', async (line) => {
    const words = JSON.parse(line).message.content;
    if (words === 'fail') return print({ type: 'result', is_error: true, result: 'not signed in' });
    if (words === 'quit') process.exit(1);
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'lookup', arguments: { q: words } } }),
    });
    const { result } = JSON.parse((await response.text()).match(/^data: (.*)$/m)[1]);
    const key = process.env.ANTHROPIC_API_KEY ? ' with a key' : '';
    print({ type: 'assistant', message: { content: [{ type: 'text', text: result.content[0].text + key }] } });
    print({ type: 'result', is_error: false, usage: { input_tokens: 5, cache_read_input_tokens: 10, output_tokens: 2 } });
});
`;
        const command = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'stand-in-')), 'claude.cjs');
        beforeAll(() => { fs.writeFileSync(command, STAND_IN, { mode: 0o755 }); });
        afterAll(() => { fs.rmSync(path.dirname(command), { recursive: true }); });
        afterEach(() => { vi.unstubAllEnvs(); });

        it('hands tool calls to the runner and never passes on an API key', async () => {
            vi.stubEnv('ANTHROPIC_API_KEY', 'key');
            const chat = claudeCli('model', command)(setup);
            const { calls: [call] } = await chat.say('Hi');
            expect(call).toMatchObject({ name: 'lookup', args: '{"q":"Hi"}' });
            const output = JSON.stringify({ content: [{ type: 'text', text: 'found' }] });
            expect(await chat.giveResults([{ id: call.id, output, isError: false }]))
                .toEqual({ text: 'found\n', calls: [], tokens: { input: 15, cached: 10, output: 2 } });
            await chat.close?.();
        });

        it.each([['fail', 'not signed in'], ['quit', 'stopped early']])('blocks the attempt when told to %s', async (words, reason) => {
            const chat = claudeCli('model', command)(setup);
            await expect(chat.say(words)).rejects.toThrow(reason);
            await chat.close?.();
        });
    });
});
