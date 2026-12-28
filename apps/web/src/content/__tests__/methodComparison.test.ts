/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, getOurReadings } from '@zakatflow/core';
import { ASSET_SHARES, LIABILITY_MULTIPLIERS, MADHABS, NISAB_GRAMS } from '../../../../../packages/core/src/__tests__/methodologyRulebook';
import { METHODS } from '@/lib/methods';
import { type RuleId, getMethodRule, getSectionReadings, groupMethods, groupWithMost } from '../methodComparison';

const RULES: RuleId[] = [
    'nisab', 'year', 'solar-rate', 'jewelry', 'shares', 'reits', 'retirement', 'education-savings', 'liquidity-pools',
    'rent', 'land', 'undecided', 'service-invoices', 'good-debt', 'bad-debt', 'debts',
];
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe.each(MADHABS)('the comparison says for %s what the calculator does', (method) => {
    const rule = (id: RuleId) => getMethodRule(id, method);
    const { thresholds: { nisab, zakat_rate } } = ZAKAT_PRESETS[method];

    it('nisab and rate', () => {
        const [gold, silver] = NISAB_GRAMS[method];
        expect(rule('nisab')).toMatch(new RegExp(`^${nisab.default_standard === 'gold' ? gold : silver} grams of ${nisab.default_standard}\\.`));
        expect(rule('nisab').includes('If you only have gold')).toBe(nisab.gold_only_standard === 'gold');
        expect(parseFloat(rule('solar-rate'))).toBeCloseTo(zakat_rate.solar * 100, 5);
    });

    it('what counts', () => {
        const count = (share: number) => share === 1 ? /full value/ : share === 0 ? /don't count|doesn't count|when you sell/ : new RegExp(`count at ${share * 100}%`);
        expect(rule('shares')).toMatch(count(ASSET_SHARES.passiveInvestmentsValue[0][method]));
        expect(rule('reits')).toMatch(count(ASSET_SHARES.reitsValue[0][method]));
        expect(rule('jewelry').startsWith('It counts')).toBe(ASSET_SHARES.goldJewelryValue[0][method] > 0);
        expect(rule('land').includes('every year')).toBe(ASSET_SHARES.landBankingValue[0][method] > 0);
        expect(rule('liquidity-pools').startsWith("What you put in doesn't")).toBe(ASSET_SHARES.liquidityPoolValue[0][method] === 0);
        expect(rule('good-debt').includes('every year')).toBe(ASSET_SHARES.goodDebtOwedToYou[0][method] > 0);
    });

    it('what is taken off', () => {
        const months = LIABILITY_MULTIPLIERS.monthlyMortgage[method];
        expect(rule('debts')).toMatch(months === 0 ? /don't lower/ : months === 12 ? /12 months of loan/ : /this month's loan/);
        expect(rule('debts').includes("month's living costs")).toBe(LIABILITY_MULTIPLIERS.monthlyLivingExpenses[method] > 0);
    });
});

it('says when a plan counts before 59½, for the method that waits until then', () => {
    expect(getMethodRule('retirement', 'bradford')).toContain('If you left an employer at 55 or later, the 401(k) or 403(b) from that job counts from then.');
    expect(getMethodRule('retirement', 'hanafi')).not.toContain('left an employer');
});

it.each(RULES)('every method has one answer about %s', (id) => {
    const groups = groupMethods(id);
    expect(groups.flatMap(({ methods }) => methods).sort()).toEqual([...METHODS].sort());
    for (const { text } of groups) expect(text).toMatch(/^[A-Z0-9].*\.$/);
});

it('the Methodology page shows every section of the configs that has our reading', () => {
    const shown = [...read('../../pages/Methodology.tsx').matchAll(/<OurReadings section="([^"]+)"/g)].map(([, section]) => section);
    const held = new Set(METHODS.flatMap((method) => getOurReadings(ZAKAT_PRESETS[method]).map(({ rule }) => rule)));
    expect([...held].filter((section) => !shown.includes(section))).toEqual([]);
    expect(getSectionReadings('liabilities').some(({ methods }) => methods.includes('maliki'))).toBe(true);
});

/** Rulings on these pages come from the configs. A sentence that lists methods by hand goes out of date. */
it('the general text of the Methodology page has no list of methods', () => {
    const text = read('../methodology.ts');
    expect(text).not.toMatch(/Tahir Anwar|(Hanafi|Shafi'i|Maliki|Hanbali|AMJA|Bradford)(,| and) (the )?(Hanafi|Shafi'i|Maliki|Hanbali|AMJA|Bradford)/);
});

describe('the documents on GitHub', () => {
    const row = (table: string, method: string) => table.split('\n').find((line) => new RegExp(`^\\|( \\*\\*.*\\|)? \`${method}\` \\|`).test(line)) ?? '';
    const cells = (line: string) => line.split('|').slice(1, -1).map((cell) => cell.trim());

    it.each(MADHABS)('the README and the writing guide agree with the config of %s', (method) => {
        const { thresholds: { nisab }, assets: { precious_metals, investments: { passive_investments } } } = ZAKAT_PRESETS[method];
        const grams = nisab.default_standard === 'gold' ? nisab.gold_grams : nisab.silver_grams;
        const threshold = new RegExp(`${nisab.default_standard} \\(${grams}g\\)`, 'i');
        const shares = passive_investments.treatment === 'upon_sale' ? /when sold/ : passive_investments.rate === 0 ? /only/ : new RegExp(`${passive_investments.rate * 100}%`);

        const readme = cells(row(read('../../../../../README.md'), method));
        const guide = cells(row(read('../../../../../.agents/skills/zakatflow-technical-writing/references/fiqh-terminology.md'), method));
        expect(readme, 'README').toHaveLength(8);
        expect(readme[7].toLowerCase()).toBe(ZAKAT_PRESETS[method].meta.follows);
        expect(readme[2]).toMatch(threshold);
        expect(readme[3].startsWith('Zakatable')).toBe(precious_metals.jewelry.zakatable);
        expect(readme[4]).toMatch(shares);

        expect(guide, 'writing guide').not.toHaveLength(0);
        expect(guide[2]).toMatch(threshold);
        expect(guide[3].includes('Zakatable')).toBe(precious_metals.jewelry.zakatable);
        expect(guide[4]).toMatch(shares);
    });
});

it('an answer shown for "all other methods" is the one of every method not named', () => {
    for (const id of RULES) {
        const { exceptions, most } = groupWithMost(id);
        const named = exceptions.flatMap(({ methods }) => methods);
        expect([...named, ...(most?.methods ?? [])].sort(), id).toEqual([...METHODS].sort());
        if (most) for (const method of most.methods) expect(getMethodRule(id, method), `${id} ${method}`).toBe(most.text);
    }
});
