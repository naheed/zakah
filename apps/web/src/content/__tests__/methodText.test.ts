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
import { type Madhab, ZAKAT_PRESETS, defaultFormData } from '@zakatflow/core';
import { ASSET_SHARES, LIABILITY_MULTIPLIERS, MADHABS, RENTAL_RATE } from '../../../../../packages/core/src/__tests__/methodologyRulebook';
import { getFiqhExplanations } from '../fiqhExplanations';
import { getPageRule } from '../pageRules';
import { getDipRule } from '../zakatGuide';

describe.each(MADHABS)('short texts for %s match what the calculator does', (madhab) => {
    const summary = ZAKAT_PRESETS[madhab].meta.ui_summary!;
    const rule = (step: string, data = {}) => getPageRule(step, { ...defaultFormData, madhab, ...data });
    const shares = ASSET_SHARES.passiveInvestmentsValue[0][madhab];
    const jewelryCounts = ASSET_SHARES.goldJewelryValue[0][madhab] > 0;
    const takesOffDebts = LIABILITY_MULTIPLIERS.creditCardBalance[madhab] > 0;
    const months = LIABILITY_MULTIPLIERS.monthlyMortgage[madhab];

    it('the line in the list of methods', () => {
        if (/jewelry (counts|is left out)|jewelry are left out/i.test(summary)) expect(/jewelry counts/i.test(summary)).toBe(jewelryCounts);
        else expect.unreachable('says nothing about jewelry');
        expect(summary.match(/(\d+)% of long-term shares/)?.[1]).toBe(shares > 0 && shares < 1 ? String(shares * 100) : undefined);
        expect(/Long-term shares .*left out/.test(summary)).toBe(shares === 0);
        expect(summary.includes('Debts are not taken off')).toBe(!takesOffDebts);
        if (summary.includes('12 months of mortgage')) expect(months).toBe(12);
        if (summary.includes('student loan payments')) expect(LIABILITY_MULTIPLIERS.studentLoansDue[madhab]).toBe(12);
        expect(summary.includes('10% of rent')).toBe(RENTAL_RATE[madhab] === 0.1);
    });

    it('the rule on each page', () => {
        const { assets: { business, debts_owed_to_user } } = ZAKAT_PRESETS[madhab];
        expect(rule('business').includes('Invoices for services')).toBe((business.service_receivables_rate ?? business.cash_receivables_rate) === 0);
        expect(rule('debt-owed-to-you').includes('for every year it was owed')).toBe(debts_owed_to_user.bad_debt_past_years === true);
        expect(rule('investments')).toMatch(shares === 1 ? /All shares count at their full value/ : shares === 0 ? /long term don't count/ : new RegExp(`count at ${shares * 100}%`));
        expect(rule('precious-metals').includes("jewelry you wear doesn't")).toBe(!jewelryCounts);
        expect(rule('crypto').includes('except what you hold in a liquidity pool')).toBe(ASSET_SHARES.liquidityPoolValue[0][madhab] === 0);
        expect(rule('real-estate').includes('10% of the net rent')).toBe(RENTAL_RATE[madhab] === 0.1);
        expect(rule('liabilities')).toMatch(!takesOffDebts ? /Debts don't lower/ : months === 0 ? /A mortgage doesn't/ : months === 12 ? /next 12 months of mortgage/ : /Only what is due now/);
        expect(rule('debt-owed-to-you').includes('counts once, when it is repaid')).toBe(ASSET_SHARES.goodDebtOwedToYou[0][madhab] === 0);
        expect(rule('tax').includes("don't lower")).toBe(LIABILITY_MULTIPLIERS.propertyTax[madhab] === 0);
        expect(rule('retirement').includes('Until you are 59½')).toBe(ASSET_SHARES.traditionalIRABalance[0][madhab] === 0);
    });

    it('the share of Roth contributions', () => {
        const rate = ZAKAT_PRESETS[madhab].assets.retirement.roth_contributions_rate;
        expect(getFiqhExplanations(ZAKAT_PRESETS[madhab]).rothContributions.explanation).toContain(rate === 1 ? 'fully zakatable' : `${rate * 100}%`);
    });

    it('there is a rule for every page', () => {
        for (const step of ['liquid-assets', 'business', 'trusts', 'illiquid-assets']) expect(rule(step)).not.toBe('');
    });
});

it('the guidance of a new method follows from its config alone', () => {
    const { hanafi } = ZAKAT_PRESETS;
    const { real_estate, retirement } = hanafi.assets;
    ZAKAT_PRESETS.new_method = {
        ...hanafi,
        thresholds: { ...hanafi.thresholds, nisab: { ...hanafi.thresholds.nisab, year_rule: undefined } },
        assets: {
            ...hanafi.assets,
            real_estate: { ...real_estate, rental_property: { ...real_estate.rental_property, income_rate: 0.05 } },
            retirement: { ...retirement, zakatability: 'conditional_age', post_threshold_method: 'proxy_rate', post_threshold_rate: 0.4 },
        },
        liabilities: { ...hanafi.liabilities, personal_debt: { ...hanafi.liabilities.personal_debt, types: { ...hanafi.liabilities.personal_debt.types!, housing: 'none' } } },
    };
    try {
        const data = { ...defaultFormData, madhab: 'new_method' as Madhab, isOver59Half: true };
        expect(getPageRule('real-estate', data)).toContain('5% of the net rent');
        expect(getPageRule('retirement', data)).toBe('Once you are 59½, your accounts count at 40%.');
        expect(getPageRule('liabilities', data)).toContain("A mortgage doesn't");
        expect(getDipRule(hanafi)).toContain('A dip in between is ignored');
        expect(getDipRule(ZAKAT_PRESETS.new_method)).toContain('scholars differ');
    } finally {
        delete ZAKAT_PRESETS.new_method;
    }
});
