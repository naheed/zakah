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
import { listAmounts, setAmount, type AmountField } from '../formAmounts';
import type { AssetLineItem } from '@/types/assets';
import { addStatements } from '@/lib/statements';
import { mapToAssetCategory } from '@/hooks/useAssetPersistence';
import { accountTypeLabels } from '@/content/assets';
import { extractionNotice, filterRelevantAccounts, mapExtractionToFormData, mapLineItemsToFormData, savedAccountNotice } from '../accountImportMapper';

const extracted = (inferredCategory: string, amount = 1000) => ({ description: 'Holding', amount, inferredCategory, confidence: 1 });
const saved = (inferred_category: string, amount = 100000) => ({ inferred_category, amount }) as AssetLineItem;
/** The form after a person picks a saved account. */
const withAccount = (data: ZakatFormData, lineItems: AssetLineItem[], type?: string): ZakatFormData =>
    ({ ...data, ...addStatements(data, [], [{ fileName: '', institutionName: 'Bank', summary: '', mimeType: '', currency: 'USD', extractedData: mapLineItemsToFormData(lineItems, type) }]).updates });
const LOANS = ['LIABILITY_LOAN'];

/** Shown in the review screen, but describing money that is not held. */
const NOT_COUNTED = [...LOANS, 'EXEMPT', 'DEDUCTIBLE', ...Object.keys(CATEGORY_TO_FORM_FIELD).filter(id => CATEGORY_TO_FORM_FIELD[id] === null)];

describe('statement uploads', () => {
    it.each(Object.entries(CATEGORY_TO_FORM_FIELD).filter(([id]) => !LOANS.includes(id)))(
        'puts %s where the server puts it (%s)',
        (category, field) => {
            expect(mapExtractionToFormData([extracted(category)])).toEqual(field ? setAmount({}, field as AmountField, 1000) : {});
        },
    );

    it.each(ASSET_CATEGORIES.map(({ id }) => id).filter(id => !NOT_COUNTED.includes(id)))(
        'fills a field that a wizard step accepts when the person picks %s',
        (category) => {
            const amounts = listAmounts(mapExtractionToFormData([extracted(category)]));
            expect(amounts).toHaveLength(1);
            const steps = ['liquid-assets', 'investments', 'retirement', 'precious-metals', 'crypto', 'real-estate', 'business', 'liabilities'];
            expect(steps.flatMap(getFieldsForStep)).toContain(amounts[0][0]);
        },
    );

    it('knows every kind of account the extractor can report', () => {
        const { accountType } = TOOLS_STATEMENT[0].functionDeclarations[0].parameters.properties as unknown as { accountType: { enum: string[] } };
        for (const type of accountType.enum.filter(type => type !== 'PENSION')) {
            expect(mapExtractionToFormData([extracted('INVESTMENT_STOCK')], type))
                .toEqual({ [ACCOUNT_TYPE_OVERRIDE[type] ?? 'passiveInvestmentsValue']: 1000 });
        }
    });

    it('counts what a pension holds by the type of fund, whatever the reader calls it', () => {
        const items = [extracted('PENSION_MIXED', 1), extracted('INVESTMENT_STOCK', 20), extracted('INVESTMENT_BOND', 300), extracted('CASH_SAVINGS', 4000), extracted('INVESTMENT_REIT', 50000), extracted('OTHER', 600000)];
        expect(mapExtractionToFormData(items, 'PENSION')).toEqual({ pensionFunds: { mixed: 1, equity: 600020, fixed_income: 4300, property: 50000 } });
        expect(extractionNotice(items, 'GBP', 'PENSION')).toBeUndefined();
    });

    it('adds up holdings in the same field', () => {
        expect(mapExtractionToFormData([extracted('INVESTMENT_STOCK', 100), extracted('INVESTMENT_BOND', 50), extracted('CASH_SAVINGS', 7)]))
            .toEqual({ passiveInvestmentsValue: 100, investmentFunds: { fixed_income: 50 }, savingsAccounts: 7 });
        expect(mapExtractionToFormData([extracted('INVESTMENT_BOND', 50), extracted('INVESTMENT_FIXED_INCOME', 25)]))
            .toEqual({ investmentFunds: { fixed_income: 75 } });
    });

    it('leaves loan balances for the person to enter, because the form wants one monthly payment', () => {
        expect(mapExtractionToFormData([extracted('LIABILITY_LOAN', 40000)])).toEqual({});
        expect(extractionNotice([extracted('LIABILITY_LOAN', 40000)], 'USD')).toContain('Loan balances');
        expect(extractionNotice([extracted('LIABILITY_CREDIT_CARD')], 'USD')).toBeUndefined();
    });

    it('names an amount whose category it does not know instead of dropping it silently', () => {
        const items = [extracted('CASH_SAVINGS', 7), { ...extracted('HIGH_YIELD_SAVINGS', 12000), description: 'Ally' }];
        expect(mapExtractionToFormData(items)).toEqual({ savingsAccounts: 7 });
        expect(extractionNotice(items, 'USD')).toBe('Not added: Ally ($12,000). Enter it in the step it belongs to.');
    });

    it('leaves out exempt amounts and categories that are never counted without a notice', () => {
        for (const category of ['EXEMPT', 'DEDUCTIBLE', 'INCOME_INTEREST', 'EXPENSE_UTILITY']) {
            expect(mapExtractionToFormData([extracted(category)])).toEqual({});
            expect(extractionNotice([extracted(category)], 'USD')).toBeUndefined();
        }
        expect(mapExtractionToFormData([extracted('EXEMPT')], 'RETIREMENT_401K')).toEqual({});
    });

    it('needs no notice inside a retirement account, where every holding counts towards the account', () => {
        expect(mapExtractionToFormData([extracted('TARGET_DATE_FUND')], 'RETIREMENT_401K')).toEqual({ fourOhOneKVestedBalance: 1000 });
        expect(extractionNotice([extracted('TARGET_DATE_FUND')], 'USD', 'RETIREMENT_401K')).toBeUndefined();
    });
});

describe('saved account imports', () => {
    const zakat = (data: ZakatFormData) => calculateZakat({ ...data, madhab: 'tahir_anwar' }).zakatDue;

    it.each([
        ['CASH_SAVINGS', 2500], ['INVESTMENT_REIT', 2500], ['CRYPTO', 2500], ['CRYPTO_STAKED', 2500],
        ['COMMODITY_GOLD', 2500], ['COMMODITY_SILVER', 2500], ['BUSINESS', 2500], ['RECEIVABLES', 2500],
    ])('counts %s in the total without any other step', (category, due) => {
        expect(zakat(withAccount(defaultFormData, [saved(category)]))).toBeCloseTo(due);
    });

    /** As the database returns an account added by hand, whose category is its account type. */
    const stored = (category: string, amount = 100000) =>
        ({ description: 'My account', inferred_category: category, zakat_category: mapToAssetCategory(category), amount }) as AssetLineItem;

    it.each(Object.keys(accountTypeLabels))('either adds an account entered by hand as %s or says that it did not', (type) => {
        const added = zakat(withAccount(defaultFormData, [stored(type)])) > 0;
        expect(savedAccountNotice([stored(type)], 'USD')).toEqual(added ? undefined : 'Not added: My account ($100,000). Enter it in the step it belongs to.');
    });

    it('counts a brokerage account entered by hand as investments and a crypto account as crypto', () => {
        expect(withAccount(defaultFormData, [stored('BROKERAGE')]).passiveInvestmentsValue).toBe(100000);
        expect(withAccount(defaultFormData, [stored('CRYPTO_WALLET')])).toMatchObject({ cryptoCurrency: 100000, hasCrypto: true });
        const account = { id: '1', updated_at: new Date().toISOString(), lineItems: [stored('CRYPTO_WALLET')] };
        expect(filterRelevantAccounts([account], 'crypto')).toHaveLength(1);
    });

    it('does not count the value of a property as rental income', () => {
        expect(zakat(withAccount(defaultFormData, [stored('REAL_ESTATE', 500000)]))).toBe(0);
        expect(savedAccountNotice([stored('REAL_ESTATE', 500000)], 'USD')).toContain('$500,000');
        expect(savedAccountNotice([stored('REAL_ESTATE', 500000)], 'GBP')).toContain('£500,000');
    });

    it('never counts an exempt item, also when an earlier version saved it as OTHER', () => {
        const earlier = { inferred_category: 'EXEMPT', zakat_category: 'OTHER', amount: 100000 } as AssetLineItem;
        for (const item of [stored('EXEMPT'), earlier]) {
            expect(withAccount(defaultFormData, [item])).toEqual(defaultFormData);
            expect(savedAccountNotice([item], 'USD')).toBeUndefined();
        }
    });

    it('treats stocks inside a saved 401(k) as retirement savings', () => {
        const data = withAccount(defaultFormData, [saved('INVESTMENT_STOCK')], 'RETIREMENT_401K');
        expect(data.fourOhOneKVestedBalance).toBe(100000);
        expect(data.passiveInvestmentsValue).toBe(0);
    });

    it('counts a saved bond in full where stocks count at 30%', () => {
        const data = withAccount({ ...defaultFormData, investmentFunds: { fixed_income: 5, gold: 7 } }, [saved('INVESTMENT_BOND'), saved('INVESTMENT_STOCK')]);
        expect(data.investmentFunds).toEqual({ fixed_income: 100005, gold: 7 });
        expect(calculateZakat({ ...data, madhab: 'bradford' }).totalAssets).toBeCloseTo(130012);
    });

    it('adds to what was already entered and leaves switches on', () => {
        const data = withAccount({ ...defaultFormData, cryptoCurrency: 5, hasCrypto: true, hasTrusts: true }, [saved('CRYPTO', 10)]);
        expect(data).toMatchObject({ cryptoCurrency: 15, hasCrypto: true, hasTrusts: true, hasPreciousMetals: false });
    });
});
