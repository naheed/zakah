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
import { useId, useState } from 'react';
import { Trash, SpinnerGap } from '@phosphor-icons/react';
import { COUNTRIES, formatCurrency, getCategoriesGrouped, getCategoryLabel, toDay } from '@zakatflow/core';
import { content } from '@/content';
import { useCurrency } from '@/hooks/useCurrency';
import { getCurrencyName, readCurrency } from '@/lib/donationCurrency';
import { PENSION_CATEGORIES, getPensionCategory } from '@/lib/accountImportMapper';
import { currencySymbol } from '@/lib/region';
import type { ExtractionLineItem } from '@/hooks/useDocumentParsingV2';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface ReviewedStatement {
    institutionName: string;
    accountName: string;
    accountType: string;
    documentDate?: string;
    currency: string;
    lineItems: ExtractionLineItem[];
}

interface ExtractionReviewProps {
    initialData: Partial<ReviewedStatement> & Pick<ReviewedStatement, 'lineItems'>;
    /** The currency of the calculation that the amounts are added to. Left out where the statement keeps its own. */
    addTo?: string;
    onConfirm: (data: ReviewedStatement) => void;
    onCancel: () => void;
    isSaving?: boolean;
}

const CATEGORIES = Object.entries(getCategoriesGrouped());
/** All of the money in these accounts counts as that one kind, whatever it is invested in. */
const RETIREMENT = ['RETIREMENT_401K', 'RETIREMENT_IRA', 'ROTH_IRA', 'HSA'];
/** Such as "Pounds (£)" */
const currencyLabel = (currency: string) => `${getCurrencyName(currency).replace(/^./, first => first.toUpperCase())} (${currencySymbol(currency)})`;
const OLD_AFTER_MONTHS = 3;
const monthsAgo = (months: number) => {
    const now = new Date();
    return toDay(new Date(now.getFullYear(), now.getMonth() - months, now.getDate()));
};
const isUnsure = (item: ExtractionLineItem) => (item.confidence ?? 1) < 0.7;
const formatDay = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' });
const NEW_ITEM: ExtractionLineItem = { description: '', amount: 0, inferredCategory: 'OTHER', confidence: 1 };

/**
 * What AI read from a statement, to be checked before it is used. It reads as a short list. A line
 * opens to be corrected, and starts open when something is missing or uncertain.
 */
export function ExtractionReview({ initialData, addTo, onConfirm, onCancel, isSaving = false }: ExtractionReviewProps) {
    const id = useId();
    const chosen = useCurrency();
    const [currency, setCurrency] = useState(addTo ?? readCurrency(initialData.currency) ?? chosen);
    const isOtherCurrency = !!initialData.currency && initialData.currency !== currency;
    const [institutionName, setInstitutionName] = useState(initialData.institutionName || '');
    const [accountName, setAccountName] = useState(initialData.accountName || '');
    const [accountType, setAccountType] = useState(initialData.accountType || 'OTHER');
    const [documentDate, setDocumentDate] = useState(initialData.documentDate || '');
    const [lineItems, setLineItems] = useState(() => (initialData.lineItems || []).map(item => ({ ...item, isOpen: isUnsure(item) || isOtherCurrency })));
    // In a pension, only the type of fund matters, so that is what the person sees and corrects
    const isPension = accountType === 'PENSION';
    const categoryOf = (item: ExtractionLineItem) => isPension ? getPensionCategory(item.inferredCategory) : item.inferredCategory;
    const categories = isPension
        ? CATEGORIES.map(([group, list]) => [group, list.filter(({ id }) => id in PENSION_CATEGORIES)] as const).filter(([, list]) => list.length > 0)
        : CATEGORIES;
    const [showAccount, setShowAccount] = useState(!institutionName || !documentDate);

    const total = lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const update = (index: number, changes: Partial<ExtractionLineItem & { isOpen: boolean }>) =>
        setLineItems(items => items.map((item, i) => i === index ? { ...item, ...changes } : item));
    const typeLabels = content.assets.accountTypeLabels as Record<string, string>;
    const confirm = () => onConfirm({
        institutionName, accountName, accountType, documentDate: documentDate || undefined, currency,
        lineItems: lineItems.map(({ isOpen: _isOpen, ...item }) => ({ ...item, inferredCategory: categoryOf(item) })),
    });

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-lg font-semibold text-foreground">Check what we read</h2>
                <p className="text-muted-foreground">Compare it with your statement, and correct what is wrong.</p>
            </div>

            {!showAccount ? (
                <div className="flex items-center justify-between gap-4">
                    <p>
                        <span className="block font-semibold text-foreground">{institutionName}</span>
                        <span className="block text-sm text-muted-foreground">{[accountName, typeLabels[accountType], formatDay(documentDate)].filter(Boolean).join(' · ')}</span>
                    </p>
                    <Button variant="link" className="px-0 font-normal underline" aria-label="Change the account" onClick={() => setShowAccount(true)}>Change</Button>
                </div>
            ) : (
                <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor={`${id}-institution`}>Bank or company</Label>
                        <Input id={`${id}-institution`} value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} className="h-12" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor={`${id}-name`}>Name (optional)</Label>
                        <Input id={`${id}-name`} value={accountName} onChange={(e) => setAccountName(e.target.value)} className="h-12" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor={`${id}-type`}>Kind of account</Label>
                        <Select value={accountType} onValueChange={setAccountType}>
                            <SelectTrigger id={`${id}-type`} className="h-12"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {Object.entries(typeLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor={`${id}-date`}>Statement date</Label>
                        <Input id={`${id}-date`} type="date" max={toDay()} value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} className="h-12" />
                        {!documentDate && <p className="text-sm text-tertiary">We found no date. Enter it, or we use today's.</p>}
                    </div>
                    {!addTo && (
                        <div className="space-y-2">
                            <Label htmlFor={`${id}-currency`}>Currency</Label>
                            <Select value={currency} onValueChange={setCurrency}>
                                <SelectTrigger id={`${id}-currency`} className="h-12"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {[...new Set(COUNTRIES.map(country => country.currency.code))].map(code => <SelectItem key={code} value={code}>{currencyLabel(code)}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                </div>
            )}
            {isOtherCurrency && (
                <p role="alert" className="text-destructive">
                    This statement is in {getCurrencyName(initialData.currency!)}. We don't convert amounts, so enter each one below in {getCurrencyName(currency)}.
                </p>
            )}
            {RETIREMENT.includes(accountType) && (
                <p className="text-sm text-muted-foreground">Every amount below counts towards this account, whatever it is invested in.</p>
            )}
            {isPension && (
                <p className="text-sm text-muted-foreground">Check the type of each fund, because it decides how much counts. Leave out final salary pensions and the State Pension.</p>
            )}
            {documentDate && documentDate < monthsAgo(OLD_AFTER_MONTHS) && (
                <p className="text-sm text-tertiary">This statement is more than {OLD_AFTER_MONTHS} months old. Use one from close to your Zakat date.</p>
            )}

            <div>
                <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
                    <h3 className="font-semibold text-foreground">Amounts</h3>
                    <p className="font-semibold tabular-nums text-foreground">Total {formatCurrency(total, currency)}</p>
                </div>
                {lineItems.length === 0 && <p className="py-4 text-muted-foreground">We found no amounts. Add them yourself, or try another file.</p>}
                <ul>
                    {lineItems.map((item, index) => {
                        const name = item.description || `Amount ${index + 1}`;
                        if (!item.isOpen) return (
                            <li key={index} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
                                <span className="min-w-0">
                                    <span className="block break-words text-foreground">{name}</span>
                                    <span className="block text-sm text-muted-foreground">{getCategoryLabel(categoryOf(item))}</span>
                                </span>
                                <span className="flex items-center gap-4">
                                    <span className="tabular-nums text-foreground">{formatCurrency(item.amount, currency)}</span>
                                    <Button variant="link" className="px-0 font-normal underline" aria-label={`Change ${name}`} onClick={() => update(index, { isOpen: true })}>Change</Button>
                                </span>
                            </li>
                        );
                        return (
                            <li key={index} className="space-y-2 border-b border-border py-4">
                                <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_9rem_auto]">
                                    <Input aria-label={`Description of ${name}`} value={item.description} onChange={(e) => update(index, { description: e.target.value })} className="h-12" />
                                    <Input
                                        type="number"
                                        inputMode="decimal"
                                        aria-label={`Amount of ${name}`}
                                        value={item.amount}
                                        onChange={(e) => update(index, { amount: parseFloat(e.target.value) || 0 })}
                                        className="col-start-1 row-start-2 h-12 text-right tabular-nums sm:col-start-2 sm:row-start-1"
                                    />
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove ${name}`}
                                        className="h-12 text-muted-foreground"
                                        onClick={() => setLineItems(items => items.filter((_, i) => i !== index))}
                                    >
                                        <Trash />
                                    </Button>
                                </div>
                                <Select value={categoryOf(item)} onValueChange={(category) => update(index, { inferredCategory: category })}>
                                    <SelectTrigger aria-label={`Kind of ${name}`} className="h-12"><SelectValue>{getCategoryLabel(categoryOf(item))}</SelectValue></SelectTrigger>
                                    <SelectContent className="max-h-80">
                                        {categories.map(([group, list]) => (
                                            <SelectGroup key={group}>
                                                <SelectLabel>{group}</SelectLabel>
                                                {list.map(category => <SelectItem key={category.id} value={category.id}>{category.label}</SelectItem>)}
                                            </SelectGroup>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {isUnsure(item) && <p className="text-sm text-tertiary">We are not sure about this one. Please check it.</p>}
                            </li>
                        );
                    })}
                </ul>
                <Button variant="link" className="h-14 p-0 font-normal underline" onClick={() => setLineItems(items => [...items, { ...NEW_ITEM, isOpen: true }])}>Add an amount</Button>
            </div>

            <div className="flex flex-wrap gap-4">
                <Button onClick={confirm} disabled={isSaving || !institutionName.trim()}>
                    {isSaving && <SpinnerGap className="animate-spin" />}
                    Save these amounts
                </Button>
                <Button variant="outline" onClick={onCancel} disabled={isSaving}>Cancel</Button>
            </div>
        </div>
    );
}
