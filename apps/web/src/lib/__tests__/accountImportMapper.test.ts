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

import { describe, expect, it } from 'vitest';
import { ASSET_CATEGORIES, calculateZakat, defaultFormData, type ZakatFormData } from '@zakatflow/core';
import { ACCOUNT_TYPE_OVERRIDE, CATEGORY_TO_FORM_FIELD, TOOLS_STATEMENT } from '../../../supabase/functions/parse-financial-document/extractionConfig';
import { getFieldsForStep } from '@/hooks/useDocumentExtraction';
import type { AssetLineItem } from '@/types/assets';
import { hasLoanBalance, mapExtractionToFormData, mergeAccountIntoFormData } from '../accountImportMapper';

const extracted = (inferredCategory: string, amount = 1000) => ({ description: 'Holding', amount, inferredCategory, confidence: 1 });
const saved = (inferred_category: string, amount = 100000) => ({ inferred_category, amount }) as AssetLineItem;
const LOANS = ['LIABILITY_LOAN'];

/** Shown in the review screen, but describing money that is not held. */
const NOT_COUNTED = [...LOANS, 'EXEMPT', 'DEDUCTIBLE', ...Object.keys(CATEGORY_TO_FORM_FIELD).filter(id => CATEGORY_TO_FORM_FIELD[id] === null)];

describe('statement uploads', () => {
    it.each(Object.entries(CATEGORY_TO_FORM_FIELD).filter(([id]) => !LOANS.includes(id)))(
        'puts %s where the server puts it (%s)',
        (category, field) => {
            expect(mapExtractionToFormData([extracted(category)])).toEqual(field ? { [field]: 1000 } : {});
        },
    );

    it.each(ASSET_CATEGORIES.map(({ id }) => id).filter(id => !NOT_COUNTED.includes(id)))(
        'fills a field that a wizard step accepts when the person picks %s',
        (category) => {
            const fields = Object.keys(mapExtractionToFormData([extracted(category)]));
            expect(fields).toHaveLength(1);
            const steps = ['liquid-assets', 'investments', 'retirement', 'precious-metals', 'crypto', 'real-estate', 'business', 'liabilities'];
            expect(steps.flatMap(getFieldsForStep)).toContain(fields[0]);
        },
    );

    it('knows every kind of account the extractor can report', () => {
        const { accountType } = TOOLS_STATEMENT[0].functionDeclarations[0].parameters.properties as unknown as { accountType: { enum: string[] } };
        for (const type of accountType.enum) {
            expect(mapExtractionToFormData([extracted('INVESTMENT_STOCK')], type))
                .toEqual({ [ACCOUNT_TYPE_OVERRIDE[type] ?? 'passiveInvestmentsValue']: 1000 });
        }
    });

    it('adds up holdings in the same field', () => {
        expect(mapExtractionToFormData([extracted('INVESTMENT_STOCK', 100), extracted('INVESTMENT_BOND', 50), extracted('CASH_SAVINGS', 7)]))
            .toEqual({ passiveInvestmentsValue: 150, savingsAccounts: 7 });
    });

    it('leaves loan balances for the person to enter, because the form wants one monthly payment', () => {
        expect(mapExtractionToFormData([extracted('LIABILITY_LOAN', 40000)])).toEqual({});
        expect(hasLoanBalance([extracted('LIABILITY_LOAN', 40000)])).toBe(true);
        expect(hasLoanBalance([extracted('LIABILITY_CREDIT_CARD')])).toBe(false);
    });
});

describe('saved account imports', () => {
    const zakat = (data: ZakatFormData) => calculateZakat({ ...data, madhab: 'hanafi' }).zakatDue;

    it.each([
        ['CASH_SAVINGS', 2500], ['INVESTMENT_REIT', 2500], ['CRYPTO', 2500], ['CRYPTO_STAKED', 2500],
        ['COMMODITY_GOLD', 2500], ['COMMODITY_SILVER', 2500], ['BUSINESS', 2500], ['REAL_ESTATE', 2500], ['RECEIVABLES', 2500],
    ])('counts %s in the total without any other step', (category, due) => {
        expect(zakat(mergeAccountIntoFormData(defaultFormData, [saved(category)]))).toBeCloseTo(due);
    });

    it('treats stocks inside a saved 401(k) as retirement savings', () => {
        const data = mergeAccountIntoFormData(defaultFormData, [saved('INVESTMENT_STOCK')], 'RETIREMENT_401K');
        expect(data.fourOhOneKVestedBalance).toBe(100000);
        expect(data.passiveInvestmentsValue).toBe(0);
    });

    it('adds to what was already entered and leaves switches on', () => {
        const data = mergeAccountIntoFormData({ ...defaultFormData, cryptoCurrency: 5, hasCrypto: true, hasTrusts: true }, [saved('CRYPTO', 10)]);
        expect(data).toMatchObject({ cryptoCurrency: 15, hasCrypto: true, hasTrusts: true, hasPreciousMetals: false });
    });
});
