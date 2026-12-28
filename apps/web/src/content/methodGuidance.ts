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

import { ZAKAT_PRESETS, type MethodologyGuidance, type ZakatFormData, type ZakatMethodologyConfig, DEFAULT_CONFIG, getCountry } from '@zakatflow/core';
import { hasOnlyFundPensions } from '@/lib/region';

interface RuleText {
    description?: string;
    scholarly_basis?: string;
    guidance?: MethodologyGuidance;
}

/** What a method's config says about a page of the calculator: its explanation, its evidence and the reason in plain words */
export function getRuleText({ thresholds, assets, liabilities }: ZakatMethodologyConfig, stepId: string): RuleText {
    const { investments, precious_metals } = assets;
    switch (stepId) {
        case 'nisab': return thresholds.nisab;
        case 'liquid-assets': return assets.cash;
        case 'investments': return { ...investments.passive_investments, guidance: investments.guidance };
        case 'retirement': return assets.retirement;
        case 'education-savings': return assets.education_savings ?? {};
        case 'precious-metals': return { ...precious_metals.jewelry, guidance: precious_metals.guidance };
        case 'crypto': return assets.crypto;
        case 'real-estate': return assets.real_estate;
        case 'business': return assets.business;
        case 'debt-owed-to-you': return assets.debts_owed_to_user;
        case 'trusts': return assets.trusts ?? {};
        case 'illiquid-assets': return assets.illiquid_assets ?? {};
        case 'liabilities': return { ...liabilities.personal_debt, guidance: liabilities.guidance };
        default: return {};
    }
}

/** The reason for the chosen method's rule on a page, if its config gives one */
export function getMethodGuidance(stepId: string, data: ZakatFormData): MethodologyGuidance | undefined {
    const config = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
    // Any other rule is about accounts with taxes and penalties, so its reason says nothing about these pensions
    if (stepId === 'retirement' && hasOnlyFundPensions(getCountry(data)) && config.assets.retirement.zakatability !== 'underlying_assets') return undefined;
    return getRuleText(config, stepId).guidance;
}
