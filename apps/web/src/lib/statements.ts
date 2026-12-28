/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Keeps the form's totals in step with the statements and saved accounts that filled them in. */
import { fieldToStepMapping, formatCurrency, generateDocumentId, getAccountHint, type UploadedDocument, type ZakatFormData } from '@zakatflow/core';
import { getFieldsForStep } from '@/hooks/useDocumentExtraction';
import { getCategoryFlags } from '@/lib/categoryFlags';
import { addAmounts, getAmount, listAmounts, setAmount, subtractAmounts, type AmountField } from '@/lib/formAmounts';
import { TOPICS, getTopicFields, getTopicText } from '@/lib/topics';

export type NewStatement = Omit<UploadedDocument, 'id' | 'uploadedAt'> & { currency: string };
type Account = Pick<UploadedDocument, 'institutionName' | 'accountName' | 'accountId'>;

const ALL_FIELDS = [...new Set(Object.values(fieldToStepMapping))].flatMap(getFieldsForStep);

const pick = (amounts: Partial<ZakatFormData>, keep: (field: AmountField, value: number) => boolean) =>
    listAmounts(amounts).reduce<Partial<ZakatFormData>>(
        (kept, [field, value]) => keep(field, value) ? { ...kept, ...setAmount(kept, field, value) } : kept, {});

const normalize = (text?: string) => (text ?? '').toLowerCase().trim();

/** The same rule as for saved accounts: the number decides, and a name counts only when one of the two has no number. */
export function isSameAccount(a: Account, b: Account): boolean {
    const [bankA, bankB] = [normalize(a.institutionName), normalize(b.institutionName)];
    if (!bankA || !bankB || !(bankA.includes(bankB) || bankB.includes(bankA))) return false;
    if (a.accountId && b.accountId) return a.accountId === b.accountId;
    return !!normalize(a.accountName) && normalize(a.accountName) === normalize(b.accountName);
}

/** Names are not kept after the page is reloaded. A short number that stands for the account is. */
const isSameStatement = (earlier: UploadedDocument, added: NewStatement) =>
    earlier.institutionName
        ? isSameAccount(earlier, added)
        : earlier.accountHint !== undefined && earlier.accountHint === getAccountHint(added);

/**
 * Adds statements. Each takes the place of an earlier one from the same account, so that nothing
 * counts twice. Statements added together are never the same account.
 */
export function addStatements(data: ZakatFormData, documents: UploadedDocument[], added: NewStatement[]) {
    const statements = added.map(doc => ({
        ...doc, id: generateDocumentId(), uploadedAt: new Date().toISOString(),
        extractedData: pick(doc.extractedData, (field, value) => value > 0 && ALL_FIELDS.includes(field)),
    }));
    const replaced = documents.filter(earlier => statements.some(statement => isSameStatement(earlier, statement)));
    const removed = replaced.reduce((form, { extractedData }) => ({ ...form, ...subtractAmounts(form, extractedData) }), data);
    const form = statements.reduce(
        (form, { extractedData }) => ({ ...form, ...addAmounts(form, extractedData), ...getCategoryFlags(extractedData) }), removed);
    const updates: Partial<ZakatFormData> = Object.fromEntries(Object.entries(form).filter(([field, value]) => value !== data[field as keyof ZakatFormData]));
    return { updates, documents: [...documents.filter(doc => !replaced.includes(doc)), ...statements], replaced: replaced.length };
}

/** Where amounts went, such as "$58,200 to Investments and $3,150 to Cash and bank accounts". */
export function describeAmounts(amounts: Partial<ZakatFormData>[], data: ZakatFormData): string {
    const totalOf = (fields: AmountField[]) => fields.reduce((sum, field) => sum + amounts.reduce((part, doc) => part + getAmount(doc, field), 0), 0);
    const pages = [
        ...TOPICS.map(topic => ({ label: getTopicText(topic, data).label, total: totalOf(getTopicFields(topic)) })),
        { label: 'What you owe', total: totalOf(getFieldsForStep('liabilities')) },
    ].filter(({ total }) => total > 0).sort((a, b) => b.total - a.total);
    const parts = pages.map(({ label, total }) => `${formatCurrency(total, data.currency)} to ${label}`);
    return [parts.slice(0, -1).join(', '), ...parts.slice(-1)].filter(Boolean).join(' and ');
}

/**
 * Unticking a topic clears its amounts. Forgets them in the statements too, so that removing a
 * statement later does not take them off what the person has typed since.
 */
export function dropClearedAmounts(documents: UploadedDocument[], data: ZakatFormData): UploadedDocument[] {
    const isCleared = (field: AmountField) => getAmount(data, field) === 0;
    if (!documents.some(doc => listAmounts(doc.extractedData).some(([field]) => isCleared(field)))) return documents;
    return documents.map(doc => ({ ...doc, extractedData: pick(doc.extractedData, field => !isCleared(field)) }));
}
