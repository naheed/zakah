import { describe, expect, it } from 'vitest';
import { extractAssetsFromText } from '../tools/parse_blob.js';

describe('extractAssetsFromText', () => {
    it.each<[string, Record<string, number>]>([
        ['I have $50k in cash, stocks: $30,000 and $2k in credit card debt', { cash: 50000, stocks: 30000, loans: 2000 }],
        ['$10,000 in checking and $15,000 in savings', { cash: 25000 }],
        ['checking 5k savings 3k', { cash: 8000 }],
        ['I have $50,000 in my checking account', { cash: 50000 }],
        ['$200k in my 401k and $20,000 in cash', { retirement: 200000, cash: 20000 }],
        ['401k: $200,000 and cash 5k', { retirement: 200000, cash: 5000 }],
        ["I'm 62 with $500,000 in my 401(k) and $20k in the bank", { retirement: 500000, cash: 20000 }],
        ['about 1.5 million in stocks', { stocks: 1500000 }],
        ['cash 500 stocks 1.2m', { cash: 500, stocks: 1200000 }],
        ['I owe $4,000 on my credit card and have $9,000 in the bank', { loans: 4000, cash: 9000 }],
        ['50 grams of gold and $5,000 cash', { cash: 5000 }],
        ['50 grams gold $5,000 cash', { cash: 5000 }],
        ['2 bitcoin and 100 shares of stock and $300 in silver', { silver: 300 }],
        ['$5,000 in Bitcoin, $3,000 cash', { crypto: 5000, cash: 3000 }],
        ['$80,000 cash, $10,000 in credit card debt, $2,000 monthly mortgage', { cash: 80000, loans: 10000 }],
        ['$80,000 cash $2,000 mortgage', { cash: 80000 }],
        ['Cash\n$50,000\nGold\n$10,000.50', { cash: 50000, gold: 10000.5 }],
        ['Checking: $12,345.67.', { cash: 12345.67 }],
        ['my method is simple', {}],
        ['no idea', {}],
    ])('%s', (blob, expected) => {
        expect(extractAssetsFromText(blob)).toEqual(expected);
    });

    it('stays fast on long input', () => {
        const start = Date.now();
        extractAssetsFromText('$1,000 '.repeat(20000) + 'cash');
        extractAssetsFromText('1,111'.repeat(20000));
        expect(Date.now() - start).toBeLessThan(2000);
    });
});
