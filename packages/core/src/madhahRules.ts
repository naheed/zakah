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

// =============================================================================
// Methodology names and one-line rules, for display
// =============================================================================
//
// Everything here is read from the ZMCS presets. Do not write a ruling, a rate or a
// check for one methodology here: change the preset, and this text follows.
//

import type { Madhab, ZakatFormData } from './zakatTypes';
import { calculateRetirementZakatable, getPassiveRate, getRecoveredDebtRate, getRetirementAge, isFirstAccessAssessment } from './calculators/assets';
import type { ZakatMethodologyConfig } from './config/types';
import { DEFAULT_CONFIG, RULE_DEFAULTS } from './config/defaults';
import { applyLaw } from './config/countries';
import { DEFAULT_METHOD, ZAKAT_PRESETS } from './config/presets';

export interface MadhhabRules {
    name: string;
    displayName: string;
    description: string;
    passiveInvestmentRate: number;
}

export const MADHAB_RULES = Object.fromEntries(Object.entries(ZAKAT_PRESETS).map(([id, config]) => [id, {
    name: id,
    displayName: config.meta.name,
    description: config.meta.description,
    passiveInvestmentRate: getPassiveRate(config),
}])) as Record<Madhab, MadhhabRules>;

// Legacy compatibility aliases
export const MODE_RULES = MADHAB_RULES;

export function getMethodologyDisplayName(madhab: Madhab): string {
    return (MADHAB_RULES[madhab] ?? MADHAB_RULES[DEFAULT_METHOD]).displayName;
}

export function getMethodologyDescription(madhab: Madhab): string {
    return MADHAB_RULES[madhab]?.description || '';
}

const percent = (rate: number) => `${Number((rate * 100).toFixed(1))}%`;

/** "100%", another share, or "Mixed" with the parts that don't count in full. */
function summarize(sub: string, parts: [name: string, rate: number][]) {
    const [[, first]] = parts;
    if (parts.every(([, rate]) => rate === first)) return { ruling: first === 0 ? 'Exempt' : percent(first), sub };
    const partial = parts.filter(([, rate]) => rate !== 1).map(([name, rate]) => `${name} ${rate === 0 ? 'Exempt' : percent(rate)}`);
    return { ruling: 'Mixed', sub: `${sub} (${partial.join(', ')})` };
}

/**
 * One-line summary of how each asset category is treated, for reports.
 * Pass the form data so the retirement line matches the person's age.
 */
export function getAssetRuleExplanations(madhab: Madhab, data?: ZakatFormData) {
    const config = ZAKAT_PRESETS[madhab] ?? DEFAULT_CONFIG;
    const { cash, precious_metals: metals, crypto, real_estate, business, debts_owed_to_user: debts, illiquid_assets } = config.assets;
    const trusts = { ...RULE_DEFAULTS.trusts, ...config.assets.trusts };
    const passiveRate = getPassiveRate(config);
    const jewelryRate = metals.jewelry.zakatable ? metals.jewelry.rate : 0;

    return {
        liquidAssets: summarize('Fully accessible liquidity', [['Cash', cash.zakatable ? cash.rate : 0]]),
        investments: passiveRate < 1
            ? { ruling: 'Mixed', sub: `Split Strategy (${percent(passiveRate)} Passive)` }
            : { ruling: '100%', sub: '100% Market Value' },
        retirement: getRetirementExplanation(config, data),
        preciousMetals: jewelryRate === 0
            ? { ruling: 'Mixed', sub: 'Bullion Only (Jewelry Exempt)' }
            : summarize('Gold & Silver Holdings (Zakatable)', [['Gold', metals.investment_gold_rate], ['Silver', metals.investment_silver_rate], ['Jewelry', jewelryRate]]),
        crypto: summarize('Digital Currency & Tokens', [
            ['Currency', crypto.currency_rate], ['Tokens', crypto.trading_rate], ['Staked Coins', crypto.staking.principal_rate],
            ['Staking Rewards', crypto.staking.rewards_rate], ['Liquidity Pools', crypto.liquidity_pool_rate ?? crypto.trading_rate],
        ]),
        realEstate: summarize('Trade Goods & Inventory', [
            ['Property for Sale', real_estate.for_sale.zakatable ? real_estate.for_sale.rate : 0],
            ['Undeveloped Land', real_estate.land_banking.zakatable ? real_estate.land_banking.rate : 0],
        ]),
        business: summarize('Cash, Receivables & Inventory', [
            ['Cash & Receivables', business.cash_receivables_rate],
            ['Service Receivables', business.service_receivables_rate ?? business.cash_receivables_rate], ['Inventory', business.inventory_rate],
        ]),
        debtOwedToYou: summarize('Strong/Collectible Debts', debts.good_debt_rate === 1
            ? [['Loans', debts.good_debt_rate]] : [['Loans Not Yet Repaid', debts.good_debt_rate], ['Repaid Debts', getRecoveredDebtRate(config)]]),
        trusts: summarize('Trusts You Can Access', [['Revocable', trusts.revocable_rate], ['Irrevocable', trusts.irrevocable_rate]]),
        illiquidAssets: summarize('Collectibles & Livestock', [['Collectibles', illiquid_assets?.rate ?? RULE_DEFAULTS.illiquid_assets.rate]]),
    };
}

function getRetirementExplanation(methodology: ZakatMethodologyConfig, data?: ZakatFormData) {
    const config = applyLaw(methodology);
    const rules = config.assets.retirement;
    const accessible = { ruling: 'Accessible', sub: 'Net Accessible (After Tax/Penalty)' };
    const full = { ruling: '100%', sub: 'Full Vested Balance' };
    switch (rules.zakatability) {
        case 'full': return full;
        case 'underlying_assets': return { ruling: 'Mixed', sub: 'Zakatable Share of Each Fund' };
        case 'net_accessible': return accessible;
        case 'deferred_upon_access': return { ruling: 'Exempt', sub: 'Exempt until Withdrawn' };
        case 'exempt': return { ruling: 'Exempt', sub: 'Exempt' };
        case 'conditional_age': {
            const age = rules.exemption_age ?? RULE_DEFAULTS.retirement.exemption_age;
            // An employer's plan can be open while the other accounts are not
            if (data && getRetirementAge(data) < age && calculateRetirementZakatable(1, data, config, { employerPlan: true }) > 0) {
                return { ruling: 'Mixed', sub: `Plan of the Employer You Left Counts, Others Exempt if under ${age}` };
            }
            if (!data || getRetirementAge(data) < age) return { ruling: 'Exempt', sub: `Exempt if under ${age} (Inaccessible)` };
            if (isFirstAccessAssessment(data, config)) return { ruling: 'Accessible', sub: 'First Year of Access (After Tax)' };
            const method = rules.post_threshold_method ?? RULE_DEFAULTS.retirement.post_threshold_method;
            if (method !== 'proxy_rate') return method === 'full' ? full : accessible;
            const rate = percent(rules.post_threshold_rate ?? RULE_DEFAULTS.retirement.post_threshold_rate);
            return { ruling: rate, sub: `${rate} of Balance (Over ${age})` };
        }
    }
}

// Legacy compatibility aliases - Deprecated
export const getMadhhabDisplayName = getMethodologyDisplayName;
export const getMadhahDisplayName = getMethodologyDisplayName;
export const getModeDisplayName = getMethodologyDisplayName;
export const getModeDescription = getMethodologyDescription;
export const getMethodologyLabel = getMethodologyDisplayName;

