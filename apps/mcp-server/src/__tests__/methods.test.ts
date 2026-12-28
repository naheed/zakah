// AGPL-3.0-or-later
// What the server says about the methods, checked against what the calculator does with them.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { getOurReadings, ZAKAT_PRESETS } from '@zakatflow/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { currencyArgs, METHOD_GROUPS } from './helpers/client.js';
import { MADHAB_IDS } from '../tools/financial_input.js';

vi.mock('../prices.js', async (original) => ({
    ...await original<typeof import('../prices.js')>(),
    getMetalPrices: async () => ({ gold: 4900, silver: 73, asOf: null }),
}));
const { createMcpServer } = await import('../app.js');

const client = new Client({ name: 'methods', version: '1' });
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

async function call(name: string, args: Record<string, unknown> = {}) {
    const reply = await client.callTool({ name, arguments: args });
    return {
        isError: !!reply.isError,
        text: (reply.content as { text: string }[])[0].text,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the shape depends on the tool
        data: reply.structuredContent as any,
    };
}

/** How much of $100,000 in one field a method counts. */
async function counted(madhab: string, field: string): Promise<number> {
    const { data } = await call('calculate_zakat', { ...currencyArgs(madhab), cash: 0, [field]: 100000, madhab });
    return data.breakdown.items.find((item: { id: string }) => item.id === field).counted;
}

describe('worn jewelry in the input descriptions', () => {
    it.each(['calculate_zakat', 'compare_madhabs'].flatMap((tool) => ['gold_jewelry', 'silver_jewelry'].map((field) => [tool, field])))(
        '%s %s names every method as the calculator treats them', async (name, field) => {
            const { tools } = await client.listTools();
            const { description } = (tools.find((tool) => tool.name === name)!.inputSchema.properties as Record<string, { description: string }>)[field];
            const [, full, none] = description.match(/Counted in full by ([^.]+)\. Not counted by ([^.]+)\./)!;
            expect([...full.split(', '), ...none.split(', ')].sort()).toEqual([...MADHAB_IDS].sort());
            for (const id of full.split(', ')) expect(await counted(id, field), id).toBe(100000);
            for (const id of none.split(', ')) expect(await counted(id, field), id).toBe(0);
        });
});

describe('list_methodologies', () => {
    it('gives every method the rules people compare, and its source', async () => {
        const { data, text } = await call('list_methodologies');
        expect(data.methodologies.map((m: { id: string }) => m.id).sort()).toEqual([...MADHAB_IDS].sort());
        for (const { id, rules, source, follows } of data.methodologies) {
            const { assets, liabilities, meta } = ZAKAT_PRESETS[id];
            expect(rules).toEqual({
                worn_jewelry: assets.precious_metals.jewelry.description,
                long_term_investments: assets.investments.passive_investments.description,
                retirement_accounts: assets.retirement.description,
                debts: liabilities.description,
            });
            expect(follows).toBe(meta.follows);
            expect(source).toEqual(meta.reference);
            // Clients that ignore structured results need the same facts.
            expect(text).toContain(JSON.stringify(rules));
        }
    });

    it('states wording that agrees with the calculator', async () => {
        const { data } = await call('list_methodologies');
        for (const { id, rules } of data.methodologies) {
            expect(/exempt/i.test(rules.worn_jewelry) && !/no exemption/i.test(rules.worn_jewelry), id).toBe(await counted(id, 'gold_jewelry') === 0);
            const stated = rules.long_term_investments.match(/(\d+)% (?:of (?:their )?market|proxy)/);
            const share = await counted(id, 'stocks') / 100000;
            if (stated) expect(Number(stated[1]) / 100, id).toBe(share);
            else expect(rules.long_term_investments, id).toMatch(/NOT on market value|do not count while you hold them/);

            // Retirement wording must match how calculate_zakat assesses a 401(k) under 59½
            const retirementCounted = await counted(id, 'four_oh_one_k');
            if (retirementCounted === 100000) {
                expect(rules.retirement_accounts, id).toMatch(/full|100%/i);
                // A full-balance preset does not filter locked pensions automatically; if it mentions them, it must tell the user to leave them out
                if (/locked/i.test(rules.retirement_accounts)) expect(rules.retirement_accounts, id).toMatch(/leave it out|does not filter/i);
            } else if (retirementCounted === 0) {
                expect(rules.retirement_accounts, id).toMatch(/exempt under 59\.5/i);
            } else if (currencyArgs(id).currency) {
                expect(rules.retirement_accounts, id).toMatch(/pension.*27%/i);
            } else {
                expect(rules.retirement_accounts, id).toMatch(/net|taxes.*penalties|penalties.*taxes/i);
            }

            // Debt wording must agree with whether loans and living expenses are deducted
            const withLoans = (await call('calculate_zakat', { currency: 'USD', cash: 100000, loans: 5000, madhab: id })).data.totalLiabilities;
            const withLiving = (await call('calculate_zakat', { currency: 'USD', cash: 100000, living_expenses: 3000, madhab: id })).data.totalLiabilities;
            if (withLoans === 0) {
                expect(rules.debts, id).toMatch(/no debt deduction/i);
            } else if (withLiving === 0) {
                expect(rules.debts, id).toMatch(/living (?:expenses|costs).*not/i);
            } else {
                expect(rules.debts, id).not.toMatch(/living expenses.*not/i);
            }
        }
    });

    it('names the rules that are our own reading, in every tool that explains a method', async () => {
        const { data } = await call('list_methodologies');
        const compared = METHOD_GROUPS.map(methodologies => call('compare_madhabs', { currency: 'USD', cash: 10000, methodologies }));
        const comparisons = (await Promise.all(compared)).flatMap(({ data: { comparisons } }) => comparisons);
        for (const id of MADHAB_IDS) {
            const expected = JSON.parse(JSON.stringify(getOurReadings(ZAKAT_PRESETS[id])));
            expect(expected.length, id).toBeGreaterThan(0);
            expect(data.methodologies.find((m: { id: string }) => m.id === id).our_readings, id).toEqual(expected);
            expect(comparisons.find((c: { methodologyId: string }) => c.methodologyId === id).ourReadings, id).toEqual(expected);
            expect(JSON.parse((await call('get_agent_protocol', { methodology_id: id })).text).our_readings, id).toEqual(expected);
        }
    });

    it('says what it does not cover, without instructing the assistant', async () => {
        const { data, text } = await call('list_methodologies');
        expect(text).toContain(data.scope);
        expect(data.scope).toMatch(/not listed is not supported.*does not rank the methods.*qualified scholar/);
    });
});

describe('get_agent_protocol', () => {
    it.each(MADHAB_IDS)('%s names each section that has no source recorded', async (id) => {
        const rules = JSON.parse((await call('get_agent_protocol', { methodology_id: id })).text);
        const sections = { ...rules.assets, liabilities: rules.liabilities };
        expect(JSON.stringify(rules)).not.toContain('"guidance":');
        expect(rules.no_scholarly_basis_recorded_for).toEqual(['real_estate', 'trusts']);
        for (const [name, section] of Object.entries(sections)) {
            expect(JSON.stringify(section).includes('scholarly_basis'), name).toBe(!rules.no_scholarly_basis_recorded_for.includes(name));
        }
    });

    it('holds no rules for an unknown method, and lists the ones it has', async () => {
        const { isError, text } = await call('get_agent_protocol', { methodology_id: 'jafari' });
        expect(isError).toBe(true);
        expect(text).toContain('holds no rules for "jafari"');
        for (const id of MADHAB_IDS) expect(text).toContain(id);
    });
});

describe('a method based on an organization\'s guidance', () => {
    it('is never offered as the organization\'s own', async () => {
        const { tools } = await client.listTools();
        for (const name of ['calculate_zakat', 'compare_madhabs', 'start_session']) {
            expect(JSON.stringify(tools.find((tool) => tool.name === name)!.inputSchema), name).toContain('has not reviewed or endorsed it');
        }
        const { data } = await call('list_methodologies');
        const { name, description, follows } = data.methodologies.find((m: { id: string }) => m.id === 'uk_nzf');
        expect(follows).toBe('organization');
        expect(name).toContain('based on');
        expect(description).toContain('NZF has not reviewed or endorsed this version');
        expect((await call('get_agent_protocol', { methodology_id: 'uk-nzf-guidance-v1' })).text).toContain('NZF has not reviewed or endorsed this version');
    });
});

describe('routing', () => {
    it('answers questions about methods without amounts', async () => {
        const { tools } = await client.listTools();
        for (const name of ['list_methodologies', 'get_agent_protocol']) {
            const { description, inputSchema } = tools.find((tool) => tool.name === name)!;
            expect(description).toContain('Takes no amounts');
            expect(Object.keys(inputSchema.properties ?? {})).toEqual(name === 'get_agent_protocol' ? ['methodology_id'] : []);
        }
        expect(client.getInstructions()).toMatch(/Explain rules without calculating.*Do not recommend a method: a scholar can/);
    });

    it('moves from an explanation to a personal comparison', async () => {
        const { data } = await call('compare_madhabs', { cash: 15000, gold_jewelry: 5000, methodologies: ['hanafi', 'shafii'] });
        expect(data.comparisons.map((row: { zakatDue: number }) => row.zakatDue)).toEqual([500, 375]);
    });
});
