/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it } from 'vitest';
import { defaultFormData, sanitizeDocumentForStorage, type UploadedDocument, type ZakatFormData } from '@zakatflow/core';
import { subtractAmounts } from '../formAmounts';
import { addStatements, describeAmounts, dropClearedAmounts, type NewStatement } from '../statements';

const brokerage: NewStatement = {
    fileName: 'november.pdf', institutionName: 'Marigold', accountName: 'Brokerage', accountId: '4417', summary: '', mimeType: '', currency: 'USD',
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
        add(...docs: NewStatement[]) {
            const added = addStatements(data, documents, docs);
            data = { ...data, ...added.updates };
            documents = added.documents;
            return added.replaced;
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

it('counts every account of a bank that was linked, also when two look the same', () => {
    const form = calculator();
    const checking = { ...brokerage, accountId: undefined, accountName: 'Checking', extractedData: { checkingAccounts: 100 } };
    form.add(checking, checking);
    expect(form.data.checkingAccounts).toBe(200);
    expect(form.documents).toHaveLength(2);
    expect(form.add(checking, checking)).toBe(2);
    expect(form.data.checkingAccounts).toBe(200);
});

it('changes only what the statements fill in', () => {
    expect(addStatements(defaultFormData, [], [{ ...brokerage, extractedData: { cryptoCurrency: 5 } }]).updates).toEqual({ cryptoCurrency: 5, hasCrypto: true });
});

it('says where the amounts went, largest first', () => {
    expect(describeAmounts([brokerage.extractedData, { creditCardBalance: 10 }], defaultFormData))
        .toBe('$52,200 to Investments, $6,000 to Gold and silver, $3,150 to Cash and bank accounts and $10 to What you owe');
    expect(describeAmounts([{}], defaultFormData)).toBe('');
});
