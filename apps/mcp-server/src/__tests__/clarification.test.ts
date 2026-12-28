// AGPL-3.0-or-later
// What the server gives an assistant so that it can settle unclear amounts. Whether a model does so is
// measured by the conversation evaluations.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Extraction } from '../tools/extract_amounts.js';

vi.mock('../prices.js', async (original) => ({
    ...await original<typeof import('../prices.js')>(),
    getMetalPrices: async () => ({ gold: 4900, silver: 73, asOf: null }),
}));
const { createMcpServer } = await import('../app.js');

const client = new Client({ name: 'clarification', version: '1' });
const server = createMcpServer({ clientSource: 'claude' });
beforeAll(async () => {
    const [user, tool] = InMemoryTransport.createLinkedPair();
    await server.connect(tool);
    await client.connect(user);
});
afterAll(async () => {
    await client.close();
    await server.close();
});

async function call(name: string, args: Record<string, unknown>) {
    const reply = await client.callTool({ name, arguments: args });
    return {
        isError: !!reply.isError,
        text: (reply.content as { text: string }[])[0].text,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the shape depends on the tool
        data: reply.structuredContent as any,
    };
}

const REQUEST = '$25k cash, $40k investments and $3k due now';

describe('an unclear investment under Bradford', () => {
    async function settled(answer: { stocks: number; active_trading: number }) {
        const { data } = await call('parse_blob_input', { blob: REQUEST });
        const { mapped, ambiguous } = data.extraction as Extraction;
        expect(ambiguous).toMatchObject([{ amount: 40000, candidateFields: Object.keys(answer) }]);
        expect(ambiguous[0].question).toMatch(/actively traded.*long term/);
        return { ...Object.fromEntries(mapped.map(({ field, amount }) => [field, amount])), ...answer };
    }

    it.each([
        ['passive', { stocks: 40000, active_trading: 0 }, 850, 800],
        ['active', { stocks: 0, active_trading: 40000 }, 1550, 1550],
        ['evenly split', { stocks: 20000, active_trading: 20000 }, 1200, 1175],
    ])('%s: estimates, survives a failed correction and compares the same holdings', async (_, answer, bradford, hanafi) => {
        const inputs = await settled(answer);
        expect((await call('calculate_zakat', { ...inputs, madhab: 'bradford' })).data.zakatDue).toBe(bradford);

        expect((await call('calculate_zakat', { ...inputs, cash: -5000, madhab: 'bradford' })).isError).toBe(true);
        expect((await call('calculate_zakat', { ...inputs, madhab: 'bradford' })).data.zakatDue).toBe(bradford);

        const { data } = await call('compare_madhabs', { ...inputs, methodologies: ['bradford', 'hanafi'] });
        expect(data.comparisons.map((c: { zakatDue: number }) => c.zakatDue)).toEqual([bradford, hanafi]);
    });

    it('gives a subtotal without the amount when it stays unanswered', async () => {
        const { data, text } = await call('parse_blob_input', { blob: REQUEST });
        const ready = Object.fromEntries((data.extraction as Extraction).mapped.map(({ field, amount }) => [field, amount]));
        expect(ready).toEqual({ cash: 25000, loans: 3000 });
        expect(text).toContain('give a subtotal, not a final total');
        expect((await call('calculate_zakat', { ...ready, madhab: 'bradford' })).data.zakatDue).toBe(550);
    });
});

describe('assumptions stated in results', () => {
    const inputs = { cash: 25000, stocks: 40000, loans: 3000 };
    const HELD = 'The $40,000 in stocks was treated as held long term.';
    const DUE = 'The $3,000 in loans was treated as due now.';

    it('are in both the estimate and the comparison', async () => {
        for (const { text } of [
            await call('calculate_zakat', { ...inputs, madhab: 'bradford' }),
            await call('compare_madhabs', { ...inputs, methodologies: ['bradford', 'hanafi'] }),
        ]) {
            expect(text).toContain(HELD);
            expect(text).toContain(DUE);
        }
    });

    it('are left out when they could not change the amount', async () => {
        const { text } = await call('calculate_zakat', { cash: 25000, stocks: 40000, madhab: 'shafii' });
        expect(text).not.toContain('was treated as');
    });
});

it.each([
    ['bradford', '30% (underlying zakatable company assets (an estimate)). Your $40,000 in stocks counts as $12,000'],
    ['hanbali', '30% (underlying zakatable company assets (an estimate)). Your $40,000 in stocks counts as $12,000'],
    ['qaradawi', '30% (underlying zakatable company assets (an estimate)). Your $40,000 in stocks counts as $12,000'],
    ['amja', '0% (income/dividends only). Your $40,000 in stocks counts as $0'],
    ['hanafi', '25% (underlying zakatable company assets (an estimate)). Your $40,000 in stocks counts as $10,000'],
    ['maliki', '0% (nothing is due until they are sold, then the proceeds count once). Your $40,000 in stocks counts as $0'],
    ...['shafii', 'tahir_anwar'].map(madhab => [madhab, null] as const),
] as const)('explains how %s counts stocks held long term', async (madhab, sentence) => {
    const { text } = await call('calculate_zakat', { cash: 25000, stocks: 40000, madhab });
    if (sentence) expect(text).toContain(`values passive stock investments at ${sentence} for Zakat purposes.`);
    else expect(text).not.toContain('values passive stock investments');
    expect((await call('calculate_zakat', { cash: 25000, madhab })).text).not.toContain('values passive stock investments');
});

it('says that under 59½ was assumed for any retirement amounts, even equal ones', async () => {
    const accounts = ['retirement_total', 'four_oh_one_k', 'traditional_ira', 'roth_ira_earnings'];
    const inputs = [
        ...accounts.map(account => ({ [account]: 30000 })),
        { four_oh_one_k: 30000, traditional_ira: 30000 }, { traditional_ira: 30000, roth_ira_earnings: 30000 },
        { four_oh_one_k: 60000, traditional_ira: 30000, roth_ira_earnings: 30000 },
    ];
    for (const input of inputs) {
        const ask = async (more: object) => (await call('calculate_zakat', { cash: 25000, madhab: 'bradford', ...input, ...more })).text;
        expect(await ask({}), JSON.stringify(input)).toContain('assessed as if the user is under 59½');
        expect(await ask({ over_59_half: false })).not.toContain('assessed as if');
    }
});

it('does not mention 59½ for methods that count the full balance at any age', async () => {
    const amounts = { cash: 25000, over_59_half: undefined };
    for (const madhab of ['hanafi', 'shafii', 'tahir_anwar']) {
        const { text } = await call('calculate_zakat', { ...amounts, retirement_total: 30000, madhab });
        expect(text, madhab).not.toContain('59½');
    }
    const compare = async (methodologies: string[]) => (await call('compare_madhabs', { ...amounts, retirement: 30000, methodologies })).text;
    expect(await compare(['hanafi', 'shafii'])).not.toContain('59½');
    expect(await compare(['hanafi', 'maliki'])).toContain('assessed as if the user is under 59½');
});

it('gives every client the rules without the ChatGPT plugin', async () => {
    const instructions = client.getInstructions()!;
    expect(instructions.length).toBeLessThanOrEqual(512);
    expect(instructions).toContain('Never ask about unmentioned debts. Unknown is not zero.');

    const { tools } = await client.listTools();
    for (const name of ['calculate_zakat', 'compare_madhabs']) {
        const tool = tools.find((t) => t.name === name)!;
        expect(tool.description).toMatch(/only the user knows.*did not mention, including debts, are optional.*makes the result a subtotal.*needs every confirmed amount again.*previous estimate valid/);
        const fields = tool.inputSchema.properties as Record<string, { description: string }>;
        expect(fields.stocks.description).toContain('may belong here, in active_trading or partly in each');
        expect(fields.gold_value.description).toContain('a weight in gold_grams');
        expect(fields.gold_jewelry.description).toContain('unknown metal');
        expect(fields.loans.description).toContain('does not show how much is due now');
    }
});
