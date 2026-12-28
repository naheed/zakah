// AGPL-3.0-or-later
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMcpServer } from '../app.js';
import { extractAmounts, type Extraction } from '../tools/extract_amounts.js';

/** "20000 cash" for a dollar amount, "50 grams gold_grams" for anything else. */
function summarize({ status, mapped, ambiguous, unresolved, excluded }: Extraction) {
    const show = (e: { amount: number; unit: string }, label: string) => `${e.amount}${e.unit === 'USD' ? '' : ` ${e.unit}`} ${label}`;
    const groups = {
        mapped: mapped.map((e) => show(e, e.field)),
        ambiguous: ambiguous.map((e) => show(e, e.reason)),
        unresolved: unresolved.map((e) => show(e, e.reason)),
        excluded: excluded.map((e) => show(e, e.reason)),
    };
    return { status, ...Object.fromEntries(Object.entries(groups).filter(([, entries]) => entries.length)) };
}
const read = (blob: string) => summarize(extractAmounts(blob).extraction);

// Every dollar amount in each text appears below once: mapped, asked about, or excluded.
const CORPUS: Record<string, [blob: string, expected: Record<string, unknown>][]> = {
    'active, passive and split investments': [
        ['$25k cash, $40k in stocks for active trading, $3k in debt due now', { status: 'complete', mapped: ['25000 cash', '40000 active_trading', '3000 loans'] }],
        ['$25k cash, $40k in passive stocks, $3k in debt due now', { status: 'complete', mapped: ['25000 cash', '40000 stocks', '3000 loans'] }],
        ['$25k cash, $40k investments and $3k due now', { status: 'partial', mapped: ['25000 cash', '3000 loans'], ambiguous: ['40000 active_or_passive'] }],
        ['$10k cash, $40k stocks half actively traded and $5k jewelry', {
            status: 'partial', mapped: ['10000 cash', '20000 stocks', '20000 active_trading'], ambiguous: ['5000 jewelry_metal_and_use'],
        }],
        ['$40k in stocks, 25% actively traded', { status: 'complete', mapped: ['30000 stocks', '10000 active_trading'] }],
        ['$40k in stocks, not actively traded', { status: 'complete', mapped: ['40000 stocks'] }],
        ['$40k in stocks mostly active', { status: 'partial', ambiguous: ['40000 active_or_passive'] }],
        ['$30k passive and $10k active stocks', { status: 'complete', mapped: ['30000 stocks', '10000 active_trading'] }],
        ['Stocks\nActive trading\n$10k\nCash\n$5,000', { status: 'complete', mapped: ['10000 active_trading', '5000 cash'] }],
    ],
    '529 plans': [
        ['$10k cash and $40,000 in a 529 plan', { status: 'complete', mapped: ['10000 cash', '40000 plan_529_balance'] }],
        ['My 529 has $40k, checking $5k', { status: 'complete', mapped: ['40000 plan_529_balance', '5000 cash'] }],
        ['529 college savings plan: $40,000', { status: 'complete', mapped: ['40000 plan_529_balance'] }],
        ['I have $40k in a 529 and $5k in checking', { status: 'complete', mapped: ['40000 plan_529_balance', '5000 cash'] }],
        ['$40k in a college savings account', { status: 'complete', mapped: ['40000 cash'] }],
        ['a 529 dollar balance in cash', { status: 'complete', mapped: ['529 cash'] }],
        ['$529 in cash', { status: 'complete', mapped: ['529 cash'] }],
        ['$529 savings account', { status: 'complete', mapped: ['529 cash'] }],
    ],
    'totals and their parts': [
        ['$40k stocks, of which $15k is actively traded, $5k cash', { status: 'complete', mapped: ['25000 stocks', '15000 active_trading', '5000 cash'] }],
        ['$60k in investments ($20k actively traded)', { status: 'complete', mapped: ['40000 stocks', '20000 active_trading'] }],
        ['$40k stocks ($15k active trading, $25k long term)', {
            status: 'complete', mapped: ['15000 active_trading', '25000 stocks'], excluded: ['40000 aggregate_of_parts'],
        }],
        ['$40k stocks, $20k actively traded', { status: 'partial', ambiguous: ['40000 active_or_passive', '20000 part_or_additional'] }],
        ['$20k cash: $15k checking and $5k savings', { status: 'complete', mapped: ['15000 cash', '5000 cash'], excluded: ['20000 aggregate_of_parts'] }],
        ['cash $5k (including $2k savings)', { status: 'complete', mapped: ['5000 cash'], excluded: ['2000 part_of_total'] }],
        ['$100k ($60k cash, $40k in index funds)', { status: 'complete', mapped: ['60000 cash', '40000 stocks'], excluded: ['100000 stated_total'] }],
        ['$90k total, $60k cash, $40k in index funds', { status: 'complete', mapped: ['60000 cash', '40000 stocks'], excluded: ['90000 stated_total'] }],
        ['retirement $100k, 401k $90k', { status: 'partial', mapped: ['90000 four_oh_one_k'], ambiguous: ['100000 may_include_accounts'] }],
    ],
    'debts': [
        ['$20k cash, $1.5M remaining mortgage and $4k monthly payment', {
            status: 'complete', mapped: ['20000 cash', '4000 monthly_mortgage'], excluded: ['1500000 mortgage_balance'],
        }],
        ['I owe $300k on my mortgage, pay $2k a month', { status: 'complete', mapped: ['2000 monthly_mortgage'], excluded: ['300000 mortgage_balance'] }],
        ['mortgage payment $2,500', { status: 'partial', ambiguous: ['2500 monthly_or_balance'] }],
        ['30k owed on car loan with $400 monthly payments', { status: 'partial', ambiguous: ['30000 due_now_or_balance', '400 due_now_or_balance'] }],
        ['$10k student loan and $2k credit card debt', { status: 'partial', mapped: ['2000 loans'], ambiguous: ['10000 due_now_or_balance'] }],
        ['$5k loan to my brother', { status: 'partial', ambiguous: ['5000 owed_by_or_to_user'] }],
        ['$25k cash, $3k owed to me', { status: 'partial', mapped: ['25000 cash'], ambiguous: ['3000 owed_by_or_to_user'] }],
    ],
    'metals': [
        ['2 oz gold coins and $300 silver ring I wear', { status: 'complete', mapped: ['62.21 grams gold_grams', '300 silver_jewelry'] }],
        ['$20k in bonds and $5,000 in a gold ETF', { status: 'complete', mapped: ['20000 bonds', '5000 gold_value'] }],
        ['savings bonds $3,000, treasury bills $2,000 and $400 in savings', { status: 'complete', mapped: ['3000 bonds', '2000 bonds', '400 cash'] }],
        ['$10,000 in gold mining funds', { status: 'partial', ambiguous: ['10000 active_or_passive'] }],
        ['$10,000 in silver miners held long term', { status: 'complete', mapped: ['10000 stocks'] }],
        ['50 grams of 22k gold', { status: 'partial', ambiguous: ['50 grams bullion_or_jewelry'] }],
        ['gold jewelry 50 grams worth $4,000', { status: 'partial', ambiguous: ['4000 jewelry_use'] }],
        ['50 grams of gold and $5,000 in gold coins', { status: 'partial', mapped: ['5000 gold_value'], ambiguous: ['50 grams weight_and_value'] }],
        ['$5,000 cash and gold coins 100', { status: 'partial', mapped: ['5000 cash'], ambiguous: ['100 dollars_or_weight'] }],
        ['10k gold', { status: 'partial', ambiguous: ['10000 karat_or_value'] }],
    ],
    'corrections and repeats': [
        ['$40k cash, actually $50k', { status: 'complete', mapped: ['50000 cash'], excluded: ['40000 superseded'] }],
        ['I have $40k in stocks. Sorry, I meant $45k in stocks, all long term', { status: 'complete', mapped: ['45000 stocks'], excluded: ['40000 superseded'] }],
        ['$50k not $40k in cash', { status: 'complete', mapped: ['50000 cash'], excluded: ['40000 superseded'] }],
        ['$10k in checking, actually $5k in savings', { status: 'complete', mapped: ['10000 cash', '5000 cash'] }],
        ['$10k checking, $5k savings, actually $20k cash', {
            status: 'partial', mapped: ['10000 cash', '5000 cash'], unresolved: ['20000 unclear_correction'],
        }],
        ['$5k cash. Also $5k cash', { status: 'partial', mapped: ['5000 cash'], ambiguous: ['5000 possible_repeat'] }],
    ],
    'shorthand, ranges and other currencies': [
        ['$1.5 billion in cash', { status: 'complete', mapped: ['1500000000 cash'] }],
        ['1.5mil in index funds', { status: 'complete', mapped: ['1500000 stocks'] }],
        ['cash $10-15k', { status: 'partial', ambiguous: ['10000 range', '15000 range'] }],
        ['between $10k and $15k in cash', { status: 'partial', ambiguous: ['10000 range', '15000 range'] }],
        ['€5,000 in savings and C$3,000 cash and 5 lakh rupees in the bank', {
            status: 'partial', unresolved: ['5000 EUR unsupported_currency', '3000 CAD unsupported_currency', '500000 other_currency unsupported_currency'],
        }],
        ['USD 5,000 cash', { status: 'complete', mapped: ['5000 cash'] }],
        ['$1,5000 cash', { status: 'partial', unresolved: ['15000 unreadable_amount'] }],
    ],
    'money with no known category': [
        ['$50k in my hajj fund and $20k in REITs', { status: 'partial', unresolved: ['50000 unknown_category', '20000 unknown_category'] }],
        ['one of my accounts has 5,000', { status: 'partial', unresolved: ['5000 unknown_category'] }],
        ['100 shares of Apple', { status: 'partial', unresolved: ['100 count quantity_without_value'] }],
        ['100 shares worth $15k', { status: 'partial', ambiguous: ['15000 active_or_passive'] }],
    ],
    'numbers that are not money': [
        ["I'm 62 with $80k in my 401(k), account ending 4321", { status: 'complete', mapped: ['80000 four_oh_one_k'] }],
        ['card 4111 1111 1111 1111, SSN 123-45-6789, call 555-123-4567, $5k cash', { status: 'complete', mapped: ['5000 cash'] }],
        ['in 2024 I had $5k cash', { status: 'complete', mapped: ['5000 cash'] }],
        ['cash 0, stocks $0', { status: 'complete', mapped: ['0 cash', '0 stocks'] }],
        ['my method is simple', { status: 'none' }],
    ],
};

describe.each(Object.entries(CORPUS))('%s', (_, cases) => {
    it.each(cases)('%s', (blob, expected) => {
        expect(read(blob)).toEqual(expected);
    });
});

describe('assets', () => {
    it.each<[string, Record<string, number>]>([
        ['$40k stocks half actively traded', { stocks: 40000 }],
        ['$40k stocks ($15k active trading, $25k long term)', { stocks: 40000 }],
        ['$40k cash, actually $50k', { cash: 50000 }],
        ['$20k cash: $15k checking and $5k savings', { cash: 20000 }],
        ['€5,000 in savings', {}],
    ])('counts money once: %s', (blob, expected) => {
        expect(extractAmounts(blob).assets).toEqual(expected);
    });
});

describe('parse_blob_input reply', () => {
    const client = new Client({ name: 'extraction', version: '1' });
    const server = createMcpServer();
    beforeAll(async () => {
        const [user, tool] = InMemoryTransport.createLinkedPair();
        await server.connect(tool);
        await client.connect(user);
    });
    afterAll(async () => {
        await client.close();
        await server.close();
    });

    async function parse(blob: string) {
        const reply = await client.callTool({ name: 'parse_blob_input', arguments: { blob } });
        expect(reply.isError).toBeFalsy();
        return {
            text: (reply.content as { text: string }[])[0].text,
            data: reply.structuredContent as { assets: Record<string, number>; found: boolean; extraction: Extraction },
        };
    }

    it('says a complete text is ready', async () => {
        const { text, data } = await parse('$25k cash and $40k in stocks for active trading');
        expect(data).toMatchObject({ assets: { cash: 25000, stocks: 40000 }, found: true, extraction: { status: 'complete' } });
        expect(text).toContain('$40,000: active_trading');
        expect(text).not.toContain('Needs an answer first');
    });

    it('asks about what is unclear and says the result is incomplete', async () => {
        const { text, data } = await parse('$10k cash, $40k stocks and $20k in my hajj fund');
        expect(data).toMatchObject({ found: true, extraction: { status: 'partial' } });
        expect(data.extraction.ambiguous).toEqual([
            {
                amount: 40000, unit: 'USD', reason: 'active_or_passive', candidateFields: ['stocks', 'active_trading'],
                question: 'How much is actively traded, and how much is held long term?',
            },
        ]);
        expect(text).toContain('$40,000 (stocks or active_trading): How much is actively traded');
        expect(text).toContain('$20,000: What kind of asset or debt is this?');
        expect(text).toContain('This is incomplete.');
    });

    it('reports money even when no category was recognized', async () => {
        const { text, data } = await parse('$20k in REITs');
        expect(data).toMatchObject({ assets: {}, found: false, extraction: { status: 'partial' } });
        expect(text).toContain('$20,000');
    });

    it('keeps the original reply when there is nothing to parse', async () => {
        const { text, data } = await parse('no idea');
        expect(data).toEqual({ currency: 'USD', assets: {}, found: false, extraction: { status: 'none', mapped: [], ambiguous: [], unresolved: [], excluded: [] } });
        expect(text).toContain('Could not identify any specific assets');
    });

    it('never repeats wording or identifiers from the text', async () => {
        const reply = JSON.stringify(await parse('Zebra Bank routing 021000021, account 4111 1111 1111 1111, SSN 123-45-6789: $5k cash and $9k with Aunt Quixote'));
        expect(reply).toContain('5000');
        expect(reply).toContain('9000');
        expect(reply).not.toMatch(/zebra|quixote|021000021|4111|6789/i);
    });
});
