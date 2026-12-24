import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { ZAKAT_PRESETS } from '@zakatflow/core';
import { createMcpServer } from '../app.js';

type Args = Record<string, unknown>;
type ToolResult = { isError?: boolean; content: { text: string }[]; structuredContent: Record<string, never> };

const METHODOLOGIES = Object.keys(ZAKAT_PRESETS);

let client: Client;

const call = async (name: string, args: Args) =>
    (await client.callTool({ name, arguments: args })) as unknown as ToolResult;

/** Zakat, assets and debts per methodology, from one calculate_zakat call each. */
async function calculated(args: Args) {
    return Object.fromEntries(await Promise.all(METHODOLOGIES.map(async (madhab) => {
        const { zakatDue, totalAssets, totalLiabilities, nisab } = (await call('calculate_zakat', { ...args, madhab })).structuredContent;
        return [madhab, { zakatDue, totalAssets, totalLiabilities, nisab }];
    })));
}

/** The same figures from compare_madhabs, which takes at most four methodologies at a time. */
async function compared(args: Args) {
    const groups = [METHODOLOGIES.slice(0, 4), METHODOLOGIES.slice(4)];
    const results = await Promise.all(groups.map((methodologies) => call('compare_madhabs', { ...args, methodologies })));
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
        const shared = fields('calculate_zakat').filter((field) => !['madhab', 'nisab_standard', 'retirement_total'].includes(field));
        expect(fields('compare_madhabs').sort()).toEqual([...shared, 'retirement', 'methodologies'].sort());
    });

    it('agree on every amount field, one at a time', async () => {
        const { tools } = await client.listTools();
        const properties = tools.find((tool) => tool.name === 'calculate_zakat')!.inputSchema.properties as Record<string, { type?: string }>;
        const amounts = Object.keys(properties).filter((field) => properties[field].type === 'number' && !['cash', 'age', 'retirement_total'].includes(field));
        expect(amounts.length).toBeGreaterThan(30);
        for (const field of amounts) {
            const args = { cash: 100000, [field]: 1234 };
            expect(await compared(args), field).toEqual(await calculated(args));
        }
    });

    it.each([
        ['under 59½', { age: 40 }, 500],
        ['in the first year of access', { age: 60, first_retirement_access_year: true }, 2375],
        ['in a later year of access', { age: 60 }, 1250],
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

    it('both ask for an age only when it is missing and matters', async () => {
        const note = /No age was given/;
        const texts = async (args: Args) => [
            (await call('calculate_zakat', { cash: 20000, ...args })).content[0].text,
            (await call('compare_madhabs', { cash: 20000, ...args, methodologies: ['bradford', 'hanafi'] })).content[0].text,
        ];
        for (const text of await texts({ four_oh_one_k: 100000 })) expect(text).toMatch(note);
        for (const text of await texts({ four_oh_one_k: 100000, age: 40 })) expect(text).not.toMatch(note);
        for (const text of await texts({ stocks: 100000 })) expect(text).not.toMatch(note);
    });
});

describe('create_report_link', () => {
    it('carries the retirement access answers into the report', async () => {
        const link = async (args: Args) => {
            const { structuredContent } = await call('create_report_link', { cash: 20000, retirement: 100000, ...args });
            return JSON.parse(Buffer.from(new URL(structuredContent.reportLink).searchParams.get('data')!, 'base64').toString());
        };
        expect(await link({ age: 60 })).toMatchObject({ age: 60, fourOhOneKVestedBalance: 100000 });
        expect(await link({ age: 60, first_retirement_access_year: true })).toMatchObject({
            age: 60, isOver59Half: true, isFirstRetirementAccessYear: true,
        });
    });
});
