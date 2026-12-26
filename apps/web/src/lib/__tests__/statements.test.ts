/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it } from 'vitest';
import { defaultFormData, sanitizeDocumentForStorage, type UploadedDocument, type ZakatFormData } from '@zakatflow/core';
import { subtractAmounts } from '../formAmounts';
import { addStatement, dropClearedAmounts, type NewStatement } from '../statements';

const brokerage: NewStatement = {
    fileName: 'november.pdf', institutionName: 'Marigold', accountName: 'Brokerage', accountId: '4417', summary: '', mimeType: '',
    extractedData: { savingsAccounts: 3150, passiveInvestmentsValue: 37200.1, investmentFunds: { fixed_income: 15000 }, goldInvestmentValue: 6000 },
};

/** The calculator in small: a form and the statements that filled it in. */
function calculator(start: Partial<ZakatFormData> = {}) {
    let data: ZakatFormData = { ...defaultFormData, ...start };
    let documents: UploadedDocument[] = [];
    return {
        get data() { return data; },
        get documents() { return documents; },
        type: (updates: Partial<ZakatFormData>) => { data = { ...data, ...updates }; },
        add(doc: NewStatement) {
            const { statement, updates, replacedIds } = addStatement(data, documents, doc);
            data = { ...data, ...updates };
            documents = [...documents.filter(({ id }) => !replacedIds.includes(id)), { ...statement, id: crypto.randomUUID(), uploadedAt: '' }];
            return replacedIds.length;
        },
        remove(index = 0) {
            data = { ...data, ...subtractAmounts(data, documents[index].extractedData) };
            documents = documents.filter((_, i) => i !== index);
        },
        reload: () => { documents = documents.map(sanitizeDocumentForStorage); },
        leaveFirstPage: () => { documents = dropClearedAmounts(documents, data); },
    };
}
const filled = { savingsAccounts: 3150, passiveInvestmentsValue: 37200.1, investmentFunds: { fixed_income: 15000 }, goldInvestmentValue: 6000 };

it('fills in every page that the statement has amounts for', () => {
    const form = calculator();
    expect(form.add(brokerage)).toBe(0);
    expect(form.data).toMatchObject({ ...filled, hasInvestments: true, hasPreciousMetals: true });
});

it('counts a statement once when it is read again, also after a reload', () => {
    const form = calculator();
    form.add(brokerage);
    expect(form.add(brokerage)).toBe(1);
    form.reload();
    expect(form.add(brokerage)).toBe(1);
    expect(form.data).toMatchObject(filled);
    expect(form.documents).toHaveLength(1);
});

it('keeps two accounts with the same balance apart after a reload', () => {
    const form = calculator();
    const savings = { ...brokerage, extractedData: { savingsAccounts: 5000 } };
    form.add(savings);
    form.reload();
    expect(form.add({ ...savings, accountId: '9001' })).toBe(0);
    form.reload();
    expect(form.data.savingsAccounts).toBe(10000);
    form.add({ ...savings, extractedData: { savingsAccounts: 6000 } });
    expect(form.data.savingsAccounts).toBe(11000);
    expect(JSON.stringify(form.documents[0])).not.toMatch(/Marigold|9001|Brokerage/);
});

it('replaces an account with its corrected or newer amounts, and keeps what was typed on top', () => {
    const form = calculator({ savingsAccounts: 500 });
    form.add(brokerage);
    form.add({ ...brokerage, documentDate: '2026-12-31', extractedData: { savingsAccounts: 4000 } });
    expect(form.data).toMatchObject({ savingsAccounts: 4500, passiveInvestmentsValue: 0, investmentFunds: { fixed_income: 0 }, goldInvestmentValue: 0 });
});

it.each([
    ['another number', { accountId: '9001' }],
    ['another bank', { institutionName: 'Larkspur' }],
    ['another name and no number', { accountId: undefined, accountName: 'Joint' }],
])('adds an account with %s', (_name, change) => {
    const form = calculator();
    form.add(brokerage);
    expect(form.add({ ...brokerage, ...change })).toBe(0);
    expect(form.data.savingsAccounts).toBe(6300);
});

it('takes the amounts off when the statement is removed, and keeps what was typed', () => {
    const form = calculator({ passiveInvestmentsValue: 100.2, investmentFunds: { gold: 7 } });
    form.add(brokerage);
    form.remove();
    expect(form.data).toMatchObject({ savingsAccounts: 0, passiveInvestmentsValue: 100.2, investmentFunds: { gold: 7, fixed_income: 0 }, goldInvestmentValue: 0 });
});

it('never goes below zero when the person lowered an amount first', () => {
    const form = calculator();
    form.add(brokerage);
    form.type({ savingsAccounts: 1000 });
    form.remove();
    expect(form.data.savingsAccounts).toBe(0);
});

it('does not take off what was typed after the topic was cleared on the first page', () => {
    const form = calculator();
    form.add(brokerage);
    form.type({ savingsAccounts: 0 });
    form.leaveFirstPage();
    form.type({ savingsAccounts: 5000 });
    form.remove();
    expect(form.data).toMatchObject({ savingsAccounts: 5000, passiveInvestmentsValue: 0 });
});
