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

import { ZAKAT_PRESETS, type ZakatFormData, getRetirementAge, DEFAULT_CONFIG, applyLaw, getAccounts, getCountry } from '@zakatflow/core';
import { getMonthlyDebtTreatment } from './fiqhExplanations';
import { formatAge, hasOnlyFundPensions } from '@/lib/region';
import { isFieldUsed } from '@/lib/countedAmounts';

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** What the chosen method does on each page, in a sentence or two. It follows the method's own settings, as the calculator does. */
export function getPageRule(stepId: string, data: ZakatFormData): string {
    const country = getCountry(data);
    const { assets, liabilities } = applyLaw(ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG, country);
    switch (stepId) {
        case 'liquid-assets':
            return 'All of it counts, except interest.';
        case 'investments': {
            const { rate, treatment } = assets.investments.passive_investments;
            if (treatment === 'upon_sale') return "Shares you trade count in full. Shares you keep long term don't count until you sell them.";
            if (rate === 1) return 'All shares count at their full value, whether you trade them or keep them.';
            if (rate === 0) return "Shares you trade count in full. Shares you keep long term don't count, but the dividends you still have do.";
            return `Shares you trade count in full. Shares you keep long term count at ${percent(rate)}.`;
        }
        case 'retirement': {
            const { zakatability, unspecified_fund_rate, roth_contributions_rate, first_access_method, post_threshold_rate, separation_age, exemption_age } = assets.retirement;
            if (hasOnlyFundPensions(country)) {
                return zakatability === 'underlying_assets'
                    ? 'A pension counts at any age. How much depends on the type of fund.'
                    : `Your method has no rule for ${country.retirement.name}, so they are left out.`;
            }
            if (zakatability === 'conditional_age') {
                const age = formatAge(exemption_age!);
                if (getRetirementAge(data) >= exemption_age!) {
                    const share = (post_threshold_rate ?? 1) === 1 ? 'in full' : `at ${percent(post_threshold_rate!)}`;
                    return `Once you are ${age}, your accounts count ${first_access_method ? `in full after tax the first year, and ${share} in later years` : share}.`;
                }
                const phrases = (kind: 'locked' | 'contributions') => getAccounts(country, kind).map(account => account.in_a_sentence).join(' and ');
                const isPlanOpen = separation_age !== undefined && (data.employerSeparationAge ?? 0) >= separation_age;
                return [
                    `Until you are ${age}, ${phrases('locked')} ${getAccounts(country, 'locked').length === 1 ? "doesn't" : "don't"} count.`,
                    phrases('contributions') && `${percent(roth_contributions_rate ?? 1)} of ${phrases('contributions')} does.`,
                    isPlanOpen && 'So does the plan of the employer you left.',
                ].filter(Boolean).join(' ');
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
        case 'business': {
            const { service_receivables_rate, cash_receivables_rate } = assets.business;
            return (service_receivables_rate ?? cash_receivables_rate) === 0
                ? "Cash, goods for sale and unpaid invoices for goods count. Invoices for services count once they are paid. Equipment and furniture don't count."
                : "Cash, goods for sale and unpaid invoices count. Equipment and furniture don't.";
        }
        case 'debt-owed-to-you':
            return isFieldUsed(data, 'goodDebtOwedToYou')
                ? `Money you expect to get back counts now. Money you may never see counts once it is repaid${assets.debts_owed_to_user.bad_debt_past_years ? ', for every year it was owed' : ''}.`
                : 'A loan you gave counts once, when it is repaid.';
        case 'trusts':
            return 'A trust counts if you can take the money out.';
        case 'illiquid-assets':
            return "Things you plan to sell count at today's value. Things you keep for yourself don't.";
        case 'tax':
            return isFieldUsed(data, 'propertyTax') ? 'Taxes that are due now lower your Zakat.' : "Taxes don't lower your Zakat with this method.";
        case 'liabilities':
            if (liabilities.method === 'no_deduction') return "Debts don't lower your Zakat with this method.";
            return {
                none: "Bills and cards that are due now lower your Zakat. A mortgage doesn't.",
                current: 'Only what is due now lowers your Zakat, not the full balance of a loan.',
                annual: 'Bills due now and the next 12 months of mortgage payments lower your Zakat, not the full balance of a loan.',
            }[getMonthlyDebtTreatment({ liabilities }, liabilities.personal_debt.types?.housing)];
        default:
            return '';
    }
}
