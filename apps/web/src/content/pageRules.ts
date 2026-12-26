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

import { ZAKAT_PRESETS, type ZakatFormData, getRetirementAge, DEFAULT_CONFIG } from '@zakatflow/core';
import { isUK } from '@/lib/region';
import { isFieldUsed } from '@/lib/countedAmounts';

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** What the chosen method does on each page, in a sentence or two. It follows the method's own settings, as the calculator does. */
export function getPageRule(stepId: string, data: ZakatFormData): string {
    const { assets, liabilities } = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
    switch (stepId) {
        case 'liquid-assets':
            return 'All of it counts, except interest.';
        case 'investments': {
            const { rate } = assets.investments.passive_investments;
            if (rate === 1) return 'All shares count at their full value, whether you trade them or keep them.';
            if (rate === 0) return "Shares you trade count in full. Shares you keep long term don't count, but the dividends you still have do.";
            return `Shares you trade count in full. Shares you keep long term count at ${percent(rate)}.`;
        }
        case 'retirement': {
            const { zakatability, unspecified_fund_rate, roth_contributions_rate, first_access_method, post_threshold_rate, separation_age } = assets.retirement;
            if (isUK(data)) {
                return zakatability === 'underlying_assets'
                    ? 'A pension counts at any age. How much depends on the type of fund.'
                    : 'Your method has no rule for UK pensions, so they are left out.';
            }
            if (zakatability === 'conditional_age') {
                return getRetirementAge(data) < 59.5
                    ? `Until you are 59½, a 401(k) and a traditional IRA don't count. ${percent(roth_contributions_rate ?? 1)} of what you put into a Roth IRA does.${separation_age && (data.employerSeparationAge ?? 0) >= separation_age ? ' So does the 401(k) of the employer you left.' : ''}`
                    : `Once you are 59½, your accounts count${first_access_method ? ': in full after tax the first year, and' : ''} at ${percent(post_threshold_rate ?? 1)}${first_access_method ? ' in later years' : ''}.`;
            }
            if (zakatability === 'full') return 'Your full vested balance counts, at any age.';
            if (zakatability === 'underlying_assets') return `${percent(unspecified_fund_rate ?? 1)} of the balance counts, at any age.`;
            return 'What you could take out today counts, after tax and penalties.';
        }
        case 'precious-metals':
            return assets.precious_metals.jewelry.zakatable
                ? 'All gold and silver counts, including jewelry you wear.'
                : "Gold and silver counts, but jewelry you wear doesn't.";
        case 'crypto':
            return isFieldUsed(data, 'liquidityPoolValue')
                ? "All of it counts at today's value."
                : "All of it counts at today's value, except what you hold in a liquidity pool.";
        case 'real-estate': {
            const rent = assets.real_estate.rental_property.income_rate ? `For a rental, you pay ${percent(assets.real_estate.rental_property.income_rate)} of the net rent.` : 'For a rental, only the rent you still have counts.';
            return `Property you plan to sell counts at its full value. ${rent}`;
        }
        case 'business':
            return "Cash, goods for sale and unpaid invoices count. Equipment and furniture don't.";
        case 'debt-owed-to-you':
            return isFieldUsed(data, 'goodDebtOwedToYou')
                ? 'Money you expect to get back counts now. Money you may never see counts once it is repaid.'
                : 'A loan you gave counts once, when it is repaid.';
        case 'trusts':
            return 'A trust counts if you can take the money out.';
        case 'illiquid-assets':
            return "Things you plan to sell count at today's value. Things you keep for yourself don't.";
        case 'tax':
            return isFieldUsed(data, 'propertyTax') ? 'Taxes that are due now lower your Zakat.' : "Taxes don't lower your Zakat with this method.";
        case 'liabilities':
            if (liabilities.method === 'no_deduction') return "Debts don't lower your Zakat with this method.";
            return liabilities.personal_debt.types?.housing === 'current_due'
                ? 'Only what is due now lowers your Zakat, not the full balance of a loan.'
                : 'Bills due now and the next 12 months of mortgage payments lower your Zakat, not the full balance of a loan.';
        default:
            return '';
    }
}
