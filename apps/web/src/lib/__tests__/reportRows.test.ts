/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, createZakatReport, defaultFormData, formatCurrency, type ZakatFormData } from '@zakatflow/core';
import { ALL_CATEGORIES_ON, ASSET_FIELDS, LIABILITY_FIELDS, MADHABS } from '../../../../../packages/core/src/__tests__/methodologyRulebook';

const { saveAs } = vi.hoisted(() => ({ saveAs: vi.fn() }));
vi.mock('file-saver', () => ({ saveAs }));
vi.mock('@react-pdf/renderer', () => {
    const element = (name: string) => name;
    return {
        Document: element('Document'), Page: element('Page'), View: element('View'), Text: element('Text'), Image: element('Image'),
        Link: element('Link'), Svg: element('Svg'), Path: element('Path'),
        StyleSheet: { create: (styles: unknown) => styles },
        Font: { register: vi.fn(), registerHyphenationCallback: vi.fn() },
        pdf: vi.fn(),
    };
});

import { ZakatPDFDocumentV2 } from '@/components/zakat/ZakatPDFDocumentV2';
import { generateCSV, type MetalPricesForExport } from '../csvExport';
import { getDebtConditions, getDebtRows, getGiveAway, getLiabilityRows, getNothingDueText, getPricesText, getReportAssets, getReportRows, getReportSum, getWealthReason, getZakatFormula } from '../reportRows';

const format = (amount: number) => formatCurrency(amount, 'USD', 0);
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

/** A different amount in every field, so a missing row can't be hidden by another one. */
function everything(madhab: ZakatFormData['madhab'], over59Half = false): ZakatFormData {
    const amounts = Object.fromEntries([
        ...ASSET_FIELDS.map((field, i) => [field, 10000 + 137 * i]),
        ...LIABILITY_FIELDS.map((field, i) => [field, 100 + 13 * i]),
    ]);
    return { ...defaultFormData, ...ALL_CATEGORIES_ON, ...amounts, madhab, isOver59Half: over59Half };
}

/** All text in a tree of React elements. */
function textOf(node: unknown): string {
    if (Array.isArray(node)) return node.map(textOf).join(' ');
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (node && typeof node === 'object' && 'type' in node && typeof node.type === 'function') return textOf(node.type((node as unknown as { props: unknown }).props));
    if (node && typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: unknown } }).props.children);
    return '';
}

async function exportCsv(data: ZakatFormData, prices?: MetalPricesForExport): Promise<string[][]> {
    generateCSV(createZakatReport(data, calculateZakat(data)), undefined, prices);
    const blob = saveAs.mock.calls[0][0] as Blob;
    const text = await new Promise<string>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsText(blob);
    });
    return text.split('\n').map(line => (line.match(/"(?:[^"]|"")*"|[^,]+/g) ?? []).map(cell => cell.replace(/^"|"$/g, '')));
}
const section = (rows: string[][], title: string) => {
    const start = rows.findIndex(([cell]) => cell === title) + 2;
    return rows.slice(start, rows.findIndex((row, i) => i >= start && row.length === 0));
};

it.each([
    ['2026-12-25', '2026-12-25'],
    [null, 'Approximate: current prices could not be loaded'],
])('the CSV lists the metal prices it was given, dated %s', async (lastUpdated, label) => {
    saveAs.mockClear();
    const rows = await exportCsv(defaultFormData, { goldPrice: 3000, silverPrice: 30.5, lastUpdated });
    expect(section(rows, 'MARKET PRICES USED')).toEqual([['Gold', '3000.00', label], ['Silver', '30.50', label]]);
});

describe.each(MADHABS.flatMap(madhab => [[madhab, false], [madhab, true]] as const))('%s report (over 59½: %s)', (madhab, over) => {
    beforeEach(() => saveAs.mockClear());
    const data = everything(madhab, over);
    const result = calculateZakat(data);

    it('lists rows that add up to the total assets and total debts', () => {
        expect(total(getReportAssets(result.enhancedBreakdown).map(({ cat }) => cat.zakatableAmount))).toBeCloseTo(result.totalAssets);
        const debts = getLiabilityRows(data);
        expect(debts).toHaveLength(LIABILITY_FIELDS.length);
        expect(total(debts.map(row => row.deduction))).toBeCloseTo(result.totalLiabilities);
    });

    it('exports CSV rows that add up to the same totals', async () => {
        const rows = await exportCsv(data);
        expect(total(section(rows, 'ASSET BREAKDOWN').map(row => Number(row[4])))).toBeCloseTo(result.totalAssets, 0);
        expect(total(section(rows, 'LIABILITIES DEDUCTED').map(row => Number(row[3])))).toBeCloseTo(result.totalLiabilities, 0);
    });

    it('gets from everything entered to the assets counted', async () => {
        const { entered, notCounted } = getReportSum(result);
        expect(entered - notCounted).toBeCloseTo(result.totalAssets);
        const rows = await exportCsv(data);
        const amount = (label: string) => Number(rows.find(row => row[0] === label)?.[1]);
        expect(amount('Assets Entered')).toBeCloseTo(entered, 1);
        expect(amount('Not Counted')).toBeCloseTo(notCounted, 1);
        expect(amount('Assets Counted')).toBeCloseTo(result.totalAssets, 1);
    });

    it('shows every amount and debt with a reason, and the shown rows add up', () => {
        const rows = getReportRows(data, result, format);
        const debts = getDebtRows(data, format);
        expect(total(rows.map(row => row.entered))).toBeCloseTo(getReportSum(result).entered);
        expect(total(rows.map(row => row.counted))).toBeCloseTo(result.totalAssets);
        expect(total(debts.map(row => row.deduction))).toBeCloseTo(result.totalLiabilities);
        for (const { counted, entered, reason } of rows) {
            // An amount that counts in full needs no explanation. Any other one gets one.
            if (counted === entered) expect(reason).toMatch(/^All of /);
            else expect(reason).toMatch(/^(None|[\d.]+%) of \$[\d,]+\. .+\.$/);
        }
    });

    it('puts the same rows and prices in the PDF', () => {
        const metalPrices = { goldPrice: 3000, silverPrice: 30.5, lastUpdated: '2026-12-25' };
        const pdf = textOf(ZakatPDFDocumentV2({ report: createZakatReport(data, { ...result, interestToPurify: 40 }), metalPrices, userName: 'Aisha' }));
        for (const { label, reason } of [...getReportRows(data, result, format), ...getDebtRows(data, format)]) {
            expect(pdf).toContain(label);
            expect(pdf).toContain(reason);
        }
        // Debts are shown as amounts taken off, not as negative values
        expect(pdf).not.toMatch(/[-−] ?\$/);
        expect(pdf).toMatch(/What counts .*Total that counts.* What is taken off .*Total taken off.*Zakatable wealth/s);
        for (const amount of [result.totalAssets, result.totalLiabilities]) expect(pdf).toContain(format(amount));
        for (const text of [format(result.zakatDue), getZakatFormula(data, result, format), 'Aisha', '$3,000.00', '$30.50', 'Dec 25, 2026']) expect(pdf).toContain(text);
        expect(pdf).toContain('Give $40 to charity as well');
        expect(pdf).not.toMatch(/undefined|NaN|\[object/);
    });
});

it('leaves out taxes while their category is switched off, as the total does', () => {
    const data = { ...everything('hanafi'), hasTaxPayments: false };
    expect(total(getLiabilityRows(data).map(row => row.deduction))).toBeCloseTo(calculateZakat(data).totalLiabilities);
});

it.each([
    [40, 0, 'Give $40 to charity as well', /^It is the interest you earned\./],
    [0, 25, 'Give $25 to charity as well', /^It is the part of your dividends that isn't halal\./],
    [40, 25, 'Give $65 to charity as well', /^It is \$40 of interest and \$25 of dividends/],
])('says what to give away next to the Zakat: %d of interest and %d of dividends', (interestToPurify, dividendsToPurify, title, text) => {
    const giveAway = getGiveAway({ interestToPurify, dividendsToPurify }, format)!;
    expect(giveAway.title).toBe(title);
    expect(giveAway.text).toMatch(text);
});

it('says nothing about giving away when there is nothing', () => {
    expect(getGiveAway({ interestToPurify: 0, dividendsToPurify: 0 }, format)).toBeNull();
});

it('names the Zakat for the earlier years of a repaid debt', () => {
    const data = { ...defaultFormData, madhab: 'shafii' as const, cashOnHand: 90000, hasDebtOwedToYou: true, badDebtRecovered: 10000 };
    const formula = (badDebtYears?: number) => {
        const report = { ...data, badDebtYears };
        return getZakatFormula(report, calculateZakat(report), format);
    };
    expect(formula()).toBe('2.5% of $100,000');
    expect(formula(5)).toBe('2.5% of $100,000, plus $939 for 4 earlier years that a repaid debt was owed to you');
});

it('shares a cap on debts between them, so that the rows add up to the total', () => {
    const data = { ...defaultFormData, madhab: 'hanafi' as const, checkingAccounts: 6_000, creditCardBalance: 8_000, unpaidBills: 4_000 };
    const { liabilities } = ZAKAT_PRESETS.hanafi;
    const config = { ...ZAKAT_PRESETS.hanafi, liabilities: { ...liabilities, personal_debt: { ...liabilities.personal_debt, cap: 'total_assets' as const } } };
    expect(getLiabilityRows(data, config).map(({ deduction }) => deduction)).toEqual([4_000, 2_000]);
    expect(getDebtRows(data, String, config)[0].reason).toMatch(/limits what debts take off/);
});

it('says why a 401(k) counts before 59½ when they left that employer at 55 or later', () => {
    const data = { ...defaultFormData, madhab: 'bradford' as const, fourOhOneKVestedBalance: 200_000, employerSeparationAge: 55 };
    const reason = (updates: Partial<ZakatFormData>) => {
        const report = { ...data, ...updates };
        return getReportRows(report, calculateZakat(report), format)[0].reason;
    };
    expect(reason({})).toMatch(/^30% .*companies' cash and goods/);
    expect(reason({ separatedPlanBalance: 100_000 })).toMatch(/^15% .*Only the plan of the employer you left counts/);
    expect(reason({ employerSeparationAge: undefined })).toMatch(/without a penalty until you are 59½/);
});

describe('conditions on debts', () => {
    const loan = { ...defaultFormData, checkingAccounts: 12_000, monthlyMortgage: 1_000 };
    const conditions = (data: ZakatFormData, madhab: ZakatFormData['madhab']) => getDebtConditions({ ...data, madhab }).join(' ');

    it('come from the config of the method', () => {
        for (const madhab of MADHABS) {
            const { surplus_assets_first, loans_only_in_hardship, exclude_loan_interest } = ZAKAT_PRESETS[madhab].liabilities.personal_debt;
            const text = conditions(loan, madhab);
            expect(text.includes('beyond your needs'), madhab).toBe(!!surplus_assets_first);
            expect(text.includes('hard to afford'), madhab).toBe(!!loans_only_in_hardship);
            expect(text.includes('interest'), madhab).toBe(!!exclude_loan_interest);
        }
        // Belongings that cover a part of the debts leave the rest to take off
        expect(conditions(loan, 'maliki')).toMatch(/beyond your needs.*only the debts that their value can't cover/);
        expect(conditions(loan, 'uk_nzf')).toMatch(/hard to afford.*interest/);
        expect(conditions(loan, 'qaradawi')).toContain('interest');
    });

    it('are left out when the method took off no such debt', () => {
        const card = { ...defaultFormData, checkingAccounts: 12_000, creditCardBalance: 500 };
        expect(conditions(card, 'uk_nzf')).toBe('');
        expect(conditions(card, 'maliki')).toContain('beyond your needs');
        for (const madhab of MADHABS) expect(conditions({ ...defaultFormData, checkingAccounts: 12_000 }, madhab)).toBe('');
    });

    it('are in the PDF and the spreadsheet', async () => {
        const data = { ...loan, madhab: 'uk_nzf' as const };
        const pdf = textOf(ZakatPDFDocumentV2({ report: createZakatReport(data, calculateZakat(data)), metalPrices: { goldPrice: 3000, silverPrice: 30, lastUpdated: null } }));
        const cells = (await exportCsv(data)).flat();
        for (const text of getDebtConditions(data)) {
            expect(pdf).toContain(text);
            expect(cells).toContain(text);
        }
        expect(pdf).toContain('uses up all of the $12,000 that counts');
    });
});

it('says why nothing is due', () => {
    const text = (data: Partial<ZakatFormData>) => getNothingDueText(calculateZakat({ ...defaultFormData, madhab: 'hanafi', ...data }, 30, 3000), format);
    expect(text({ checkingAccounts: 12_000, monthlyMortgage: 1_100 })).toBe('Your method takes off $13,200 for debts and costs. That uses up all of the $12,000 that counts, so no Zakat is due.');
    expect(text({ checkingAccounts: 1_000, creditCardBalance: 900 })).toMatch(/^The zakatable wealth is \$100, after \$900 for debts and costs\. That is below the nisab/);
    expect(text({ checkingAccounts: 100 })).toMatch(/^The zakatable wealth is \$100\. That is below the nisab/);
});

describe.each(MADHABS)('%s, when debts are more than what counts', (madhab) => {
    const data = { ...defaultFormData, madhab, checkingAccounts: 1_000, creditCardBalance: 5_000, monthlyMortgage: 900 };
    const result = calculateZakat(data);

    it('no amount is negative', () => {
        const amounts = [result.totalAssets, result.totalLiabilities, result.netZakatableWealth, result.zakatDue, ...getReportRows(data, result, format).map(row => row.counted), ...getDebtRows(data, format).map(row => row.deduction)];
        for (const amount of amounts) expect(amount).toBeGreaterThanOrEqual(0);
        const pdf = textOf(ZakatPDFDocumentV2({ report: createZakatReport(data, result), metalPrices: { goldPrice: 3000, silverPrice: 30, lastUpdated: null } }));
        expect(pdf).not.toMatch(/[-−] ?\$/);
    });

    it('says how the wealth that is left follows from the totals', () => {
        expect(getWealthReason(result, format)).toBe(result.totalLiabilities > 0 ? 'More is taken off than counts, so nothing is left.' : null);
        const richer = calculateZakat({ ...data, checkingAccounts: 50_000 });
        expect(getWealthReason(richer, format)).toBe(richer.totalLiabilities > 0 ? `$50,000 less ${format(richer.totalLiabilities)}.` : null);
    });
});

it('says which nisab was used, and why it is gold for someone with only gold', () => {
    const prices = { goldPrice: 3600, silverPrice: 40, lastUpdated: null };
    const text = (data: Partial<ZakatFormData>) => {
        const form = { ...defaultFormData, madhab: 'hanafi' as const, nisabStandard: 'silver' as const, hasPreciousMetals: true, ...data };
        return getPricesText(form, calculateZakat(form, 40, 3600), prices);
    };
    expect(text({ goldInvestmentValue: 5000 })).toContain('by gold, because gold is the only wealth that counts.');
    expect(text({ goldInvestmentValue: 5000, cashOnHand: 1 })).toContain('by silver. ');
});
