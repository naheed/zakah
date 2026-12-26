/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Keeps the form's totals in step with the statements and saved accounts that filled them in. */
import { fieldToStepMapping, type UploadedDocument, type ZakatFormData } from '@zakatflow/core';
import { getFieldsForStep } from '@/hooks/useDocumentExtraction';
import { getCategoryFlags } from '@/lib/categoryFlags';
import { addAmounts, getAmount, listAmounts, setAmount, subtractAmounts, type AmountField } from '@/lib/formAmounts';

export type NewStatement = Omit<UploadedDocument, 'id' | 'uploadedAt'>;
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

const hasSameAmounts = (a: UploadedDocument, b: NewStatement) => {
    const list = (doc: NewStatement) => JSON.stringify(listAmounts(doc.extractedData).sort(([x], [y]) => x.localeCompare(y)));
    return list(a) === list(b);
};

/** Bank names are not kept after the page is reloaded, so from then on only the amounts can tell. */
const isSameStatement = (earlier: UploadedDocument, added: NewStatement) =>
    earlier.institutionName ? isSameAccount(earlier, added) : hasSameAmounts(earlier, added);

/** Adds a statement. It takes the place of an earlier one from the same account, so that nothing counts twice. */
export function addStatement(data: ZakatFormData, documents: UploadedDocument[], added: NewStatement) {
    const statement = { ...added, extractedData: pick(added.extractedData, (field, value) => value > 0 && ALL_FIELDS.includes(field)) };
    const replaced = documents.filter(earlier => isSameStatement(earlier, statement));
    const removed = replaced.reduce<Partial<ZakatFormData>>(
        (updates, { extractedData }) => ({ ...updates, ...subtractAmounts({ ...data, ...updates }, extractedData) }), {});
    const updates = {
        ...removed,
        ...addAmounts({ ...data, ...removed }, statement.extractedData),
        ...getCategoryFlags(statement.extractedData),
    };
    return { statement, updates, replacedIds: replaced.map(({ id }) => id) };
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
