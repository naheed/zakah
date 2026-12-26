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
import { calculateZakat, createZakatReport, defaultFormData, type ZakatFormData } from '@zakatflow/core';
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
import { getLiabilityRows, getReportAssets, getReportSum } from '../reportRows';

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

    it('names every asset category and debt in the PDF', () => {
        const pdf = textOf(ZakatPDFDocumentV2({
            data: { ...data, ...result, formData: data, assetsEntered: 0, assetsNotCounted: 0 } as unknown as Parameters<typeof ZakatPDFDocumentV2>[0]['data'],
        }));
        for (const { cat } of getReportAssets(result.enhancedBreakdown)) expect(pdf).toContain(cat.label);
        for (const { label } of getLiabilityRows(data)) expect(pdf).toContain(label);
    });
});

it('leaves out taxes while their category is switched off, as the total does', () => {
    const data = { ...everything('hanafi'), hasTaxPayments: false };
    expect(total(getLiabilityRows(data).map(row => row.deduction))).toBeCloseTo(calculateZakat(data).totalLiabilities);
});
