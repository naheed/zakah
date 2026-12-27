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
import { defaultFormData, type ZakatFormData } from '@zakatflow/core';
import { getCountedAmount, isFieldUsed } from '../countedAmounts';
import { applyFormUpdates } from '../formUpdates';
import { TOPICS, getTopic, getTopicFields, getTopicUpdate, isTopicOn } from '../topics';
import { getActiveSteps, getNearestStepIndex, getStepLink } from '../wizardSteps';

const form = (data: Partial<ZakatFormData> = {}): ZakatFormData => ({ ...defaultFormData, ...data });
const pages = (data: Partial<ZakatFormData> = {}) => getActiveSteps(form(data)).map(step => step.id);

describe('the pages follow what was ticked', () => {
    it('someone with only cash gets two pages of amounts', () => {
        expect(pages()).toEqual(['welcome', 'setup', 'liquid-assets', 'liabilities', 'results']);
        expect(pages({ hasCash: false, hasCrypto: true })).toEqual(['welcome', 'setup', 'crypto', 'liabilities', 'results']);
    });

    it('an old report shows a page for every amount that counts, although nothing was ticked', () => {
        const data = { savingsAccounts: 5, investmentFunds: { gold: 5 }, pensionFunds: { equity: 5 } };
        expect(pages(data)).toEqual(['welcome', 'setup', 'liquid-assets', 'investments', 'retirement', 'liabilities', 'results']);
        expect(pages({ hasCash: false, savingsAccounts: 5 })).toContain('liquid-assets');
    });

    it('a quick estimate has one page', () => {
        expect(pages({ isSimpleMode: true, hasCrypto: true })).toEqual(['welcome', 'setup', 'simple-mode', 'results']);
    });

    it('old links to the pages that became the first page open it', () => {
        for (const id of ['categories', 'upload-first']) {
            expect(getStepLink(id, form())).toEqual({ index: 1, updates: {} });
            expect(getNearestStepIndex(id, form())).toBe(1);
        }
    });
});

describe('unticking', () => {
    it.each(TOPICS.map(topic => [topic.id, topic] as const))('%s leaves no amount in the result without a page', (_id, topic) => {
        expect(getTopicFields(topic).length).toBeGreaterThan(0);
        const amounts = Object.fromEntries(getTopicFields(topic).filter(field => !field.includes('.')).map(field => [field, 100]));
        const data = form({ ...amounts, [topic.flag]: true, irrevocableTrustAccessible: true });
        const next = applyFormUpdates(data, getTopicUpdate(topic, data, false));
        expect(isTopicOn(topic, next)).toBe(false);
        const isKept = getTopicFields(topic).some(field => next[field as 'cashOnHand'] === 100);
        const alwaysCounts = ['liquid-assets', 'investments', 'retirement'].includes(topic.id);
        expect(isKept).toBe(!alwaysCounts); // The engine skips the others, so they can come back with the tick
        expect(isTopicOn(topic, applyFormUpdates(next, getTopicUpdate(topic, next, true)))).toBe(true);
    });

    it('clears funds and pensions too', () => {
        const data = form({ investmentFunds: { fixed_income: 9 }, pensionFunds: { equity: 9 } });
        expect(getTopicUpdate(getTopic('investments')!, data, false).investmentFunds).toEqual({ fixed_income: 0 });
        expect(getTopicUpdate(getTopic('retirement')!, data, false).pensionFunds).toEqual({ equity: 0 });
    });
});

describe('what the chosen method counts', () => {
    it.each([
        ['bradford', 'passiveInvestmentsValue', 3000], ['hanafi', 'passiveInvestmentsValue', 2500], ['maliki', 'passiveInvestmentsValue', 0], ['maliki', 'landBankingValue', 0], ['uk_nzf', 'passiveInvestmentsValue', 2500],
        ['shafii', 'goldJewelryValue', 0], ['bradford', 'fourOhOneKVestedBalance', 0], ['tahir_anwar', 'fourOhOneKVestedBalance', 10000],
        ['hanafi', 'monthlyMortgage', 120000], ['bradford', 'monthlyMortgage', 10000], ['shafii', 'monthlyMortgage', 0],
    ] as const)('%s counts %s as %d', (madhab, field, counted) => {
        expect(getCountedAmount(form({ madhab }), field, 10000)).toBe(counted);
        expect(isFieldUsed(form({ madhab }), field)).toBe(counted > 0);
    });

    it('asks for the rent when the method has its own rate for it', () => {
        expect(isFieldUsed(form({ madhab: 'qaradawi' }), 'rentalPropertyIncome')).toBe(true);
    });
});
