import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../app.js';
import { MADHAB_IDS } from '../tools/financial_input.js';
import { METHOD_GROUPS, readReportLink } from './helpers/client.js';

type Args = Record<string, unknown>;
type ToolResult = { isError?: boolean; content: { text: string }[]; structuredContent: Record<string, never> };

const METHODOLOGIES = MADHAB_IDS;

let client: Client;

const call = async (name: string, args: Args) =>
    (await client.callTool({ name, arguments: args })) as unknown as ToolResult;

/** Named, because the UK method is never assumed to be in dollars. */
const inDollars = (args: Args) => ({ currency: 'USD', ...args });

/** Zakat, assets and debts per methodology, from one calculate_zakat call each. */
async function calculated(args: Args) {
    return Object.fromEntries(await Promise.all(METHODOLOGIES.map(async (madhab) => {
        const { zakatDue, totalAssets, totalLiabilities, nisab } = (await call('calculate_zakat', { ...inDollars(args), madhab })).structuredContent;
        return [madhab, { zakatDue, totalAssets, totalLiabilities, nisab }];
    })));
}

/** The same figures from compare_madhabs, which takes at most four methodologies at a time. */
async function compared(args: Args) {
    const results = await Promise.all(METHOD_GROUPS.map((methodologies) => call('compare_madhabs', { ...inDollars(args), methodologies })));
    return Object.fromEntries(results.flatMap(({ structuredContent }) =>
        (structuredContent.comparisons as { methodologyId: string; zakatDue: number; totalAssets: number; totalLiabilities: number; nisab: number }[])
            .map(({ methodologyId, zakatDue, totalAssets, totalLiabilities, nisab }) => [methodologyId, { zakatDue, totalAssets, totalLiabilities, nisab }])));
}

beforeAll(async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await createMcpServer().connect(serverTransport);
    client = new Client({ name: 'parity-test', version: '1.0.0' });
    await client.connect(clientTransport);
});

afterAll(async () => {
    await client.close();
});

describe('calculate_zakat and compare_madhabs', () => {
    it('accept the same financial fields', async () => {
        const { tools } = await client.listTools();
        const fields = (name: string) => Object.keys(tools.find((tool) => tool.name === name)!.inputSchema.properties!);
        const shared = fields('calculate_zakat').filter((field) => !['madhab', 'nisab_standard', 'corrects', 'retirement_total'].includes(field));
        expect(fields('compare_madhabs').sort()).toEqual([...shared, 'retirement', 'methodologies'].sort());
    });

    it('agree on every amount field, one at a time', async () => {
        const { tools } = await client.listTools();
        const properties = tools.find((tool) => tool.name === 'calculate_zakat')!.inputSchema.properties as Record<string, { type?: string }>;
        const amounts = Object.keys(properties).filter((field) => properties[field].type === 'number' && !['cash', 'retirement_total', 'gold_karat', 'bad_debt_years', 'plan_529_growth'].includes(field));
        expect(amounts.length).toBeGreaterThan(30);
        for (const field of amounts) {
            const args = { cash: 100000, [field]: 1234 };
            expect(await compared(args), field).toEqual(await calculated(args));
        }
    });

    it.each([
        ['under 59½', { over_59_half: false }, 500],
        ['in the first year of access', { over_59_half: true, first_retirement_access_year: true }, 2375],
        ['in a later year of access', { over_59_half: true }, 1250],
    ])('agree on retirement %s', async (_label, access, bradfordDue) => {
        const viaCompare = await compared({ cash: 20000, retirement: 100000, ...access });
        expect(viaCompare).toEqual(await calculated({ cash: 20000, retirement_total: 100000, ...access }));
        expect(viaCompare).toEqual(await calculated({ cash: 20000, four_oh_one_k: 100000, ...access }));
        expect(viaCompare.bradford.zakatDue).toBe(bradfordDue);
    });

    it('both reject overlapping retirement amounts', async () => {
        const overlap = { cash: 1000, four_oh_one_k: 5000 };
        const calculate = await call('calculate_zakat', { ...overlap, retirement_total: 5000 });
        const compare = await call('compare_madhabs', { ...overlap, retirement: 5000, methodologies: ['bradford', 'hanafi'] });
        expect(calculate.isError).toBe(true);
        expect(calculate.content[0].text).toContain('send retirement_total or');
        expect(compare.isError).toBe(true);
        expect(compare.content[0].text).toContain('send retirement or');
    });

    it('both ask about 59½ only when it is missing and matters', async () => {
        const note = /ask only "Are you under 59½, or not\?"/;
        const texts = async (args: Args) => [
            (await call('calculate_zakat', { cash: 20000, ...args })).content[0].text,
            (await call('compare_madhabs', { cash: 20000, ...args, methodologies: ['bradford', 'hanafi'] })).content[0].text,
        ];
        for (const text of await texts({ four_oh_one_k: 100000 })) expect(text).toMatch(note);
        for (const text of await texts({ four_oh_one_k: 100000, over_59_half: false })) expect(text).not.toMatch(note);
        for (const text of await texts({ stocks: 100000 })) expect(text).not.toMatch(note);
    });
});

describe('create_report_link', () => {
    it('carries the retirement access answers into the report', async () => {
        const link = async (args: Args) => {
            const { structuredContent } = await call('create_report_link', { cash: 20000, retirement: 100000, ...args });
            return readReportLink(structuredContent.reportLink);
        };
        expect(await link({ over_59_half: true })).toMatchObject({ isOver59Half: true, fourOhOneKVestedBalance: 100000 });
        expect(await link({ over_59_half: true, first_retirement_access_year: true })).toMatchObject({
            isOver59Half: true, isFirstRetirementAccessYear: true,
        });
    });
});

describe('age privacy', () => {
    it('no tool takes an age or date of birth', async () => {
        const { tools } = await client.listTools();
        for (const tool of tools) {
            const fields = Object.keys(tool.inputSchema.properties ?? {});
            expect(fields.filter((field) => /(^|_)age($|_)|birth|dob/.test(field)), tool.name).toEqual([]);
        }
        const result = await call('calculate_zakat', { cash: 1000, age: 40 });
        expect(result.isError).toBe(true);
    });
});

describe('add_asset', () => {
    const start = async () => (await call('start_session', {})).structuredContent.sessionId as string;
    const add = async (sessionId: string, args: Args) => {
        const result = await call('add_asset', { sessionId, ...args });
        return { due: result.structuredContent.runningZakat as number, text: result.content[0].text };
    };

    it('applies the 59½ answer and keeps it for later entries', async () => {
        const sessionId = await start();
        expect((await add(sessionId, { assetType: 'cash', amount: 20000 })).due).toBe(500);
        const unanswered = await add(sessionId, { assetType: 'retirement', amount: 100000 });
        expect(unanswered.due).toBe(500);
        expect(unanswered.text).toContain('Are you under 59½, or not?');

        const answered = await add(sessionId, { assetType: 'retirement', amount: 0, over_59_half: true });
        expect(answered.due).toBe(1250);
        expect(answered.text).not.toContain('59½');
        expect((await add(sessionId, { assetType: 'cash', amount: 20000 })).due).toBe(1750);

        const firstYear = await add(sessionId, { assetType: 'cash', amount: 0, over_59_half: true, first_retirement_access_year: true });
        expect(firstYear.due).toBe(2875);
    });

    it('does not ask again once the user says they are under 59½', async () => {
        const sessionId = await start();
        const first = await add(sessionId, { assetType: 'retirement', amount: 100000, over_59_half: false });
        const second = await add(sessionId, { assetType: 'retirement', amount: 5000 });
        expect(first.text + second.text).not.toContain('59½');
    });
});

describe('confirmed portfolio corrections', () => {
    it.each([
        ['passive', {stocks:40000}, 850],
        ['active', {active_trading:40000}, 1550],
        ['split', {stocks:20000, active_trading:20000}, 1200],
    ] as const)('replaces the investment classification with %s without counting it twice',async (_,holdings,expected)=>{
        const args = {cash:25000,loans:3000,...holdings};
        const direct = await calculated(args);
        expect(direct.bradford.zakatDue).toBe(expected);
        expect(await compared(args)).toEqual(direct);
    });
    it('retains a disclosed assumption when retirement access is unknown',async()=>{
        const args = {cash:20000, four_oh_one_k:100000};
        const response = await call('calculate_zakat',{...args, madhab:'bradford'});
        expect(response.structuredContent.breakdown).toMatchObject({assumptions:[expect.stringContaining('under 59½')]});
        expect(await calculated(args)).toEqual(await compared(args));
    });
    it('provides clarification and neutrality instructions on connection',()=>{
        const guidance=client.getInstructions();
        for(const phrase of ['active trading','wearable jewelry','debt currently due','never their exact age','Do not recommend a method']) {
            expect(guidance).toContain(phrase);
        }
    });
});
