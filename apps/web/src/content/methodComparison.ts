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

import { ZAKAT_PRESETS, type Madhab, type ZakatMethodologyConfig, DEFAULT_COUNTRY, defaultFormData, getOurReadings } from '@zakatflow/core';
import { getPageRule } from '@/content/pageRules';
import { METHODS } from '@/lib/methods';

const percent = (rate: number) => `${+(rate * 100).toFixed(3)}%`;

interface ComparedRule {
    /** What the method does, in a sentence or two. Every rate and age comes from the config. */
    text: (config: ZakatMethodologyConfig, method: Madhab, subject: string) => string;
}

/** The rules that the methodology pages compare. None of them names a method, so a new one needs no text here. */
const RULES = {
    nisab: {
        text: ({ thresholds: { nisab } }) => {
            const grams = { gold: nisab.gold_grams, silver: nisab.silver_grams };
            const standard = (metal: 'gold' | 'silver') => `${grams[metal]} grams of ${metal}`;
            const goldOnly = nisab.gold_only_standard;
            return `${standard(nisab.default_standard)}.${goldOnly && goldOnly !== nisab.default_standard ? ` If you only have gold, ${standard(goldOnly)}.` : ''}`;
        },
    },
    year: {
        text: ({ thresholds: { nisab } }) => ({
            start_and_end: 'Only the start and the end of the year matter. A drop below the nisab in between is ignored, unless you were left with nothing.',
            continuous: 'A drop below the nisab ends the year. A new one starts when you reach the nisab again.',
            unknown: 'We found no published rule for a drop below the nisab during the year, so ask a scholar.',
        })[nisab.year_rule ?? 'unknown'],
    },
    'solar-rate': {
        text: ({ thresholds: { zakat_rate } }) => `${percent(zakat_rate.solar)} for a solar year.`,
    },
    jewelry: {
        text: ({ assets: { precious_metals: { jewelry } } }) => jewelry.zakatable ? 'It counts, like other gold and silver.' : "It doesn't count.",
    },
    shares: {
        text: ({ assets: { investments: { passive_investments: { rate, treatment } } } }) => {
            if (treatment === 'upon_sale') return 'They count once, when you sell them.';
            if (rate === 0) return "They don't count, but the dividends you still have do.";
            return rate === 1 ? 'They count at their full value.' : `They count at ${percent(rate)}.`;
        },
    },
    reits: {
        text: ({ assets: { investments: { reits_rate, passive_investments } } }) => {
            if (passive_investments.treatment === 'upon_sale') return 'REITs count once, when you sell them.';
            if (reits_rate === 0) return "The value of a REIT doesn't count, but the dividends you still have do.";
            return reits_rate === 1 ? 'REITs count at their full value.' : `REITs count at ${percent(reits_rate)}.`;
        },
    },
    retirement: {
        text: ({ assets: { retirement } }, madhab) => {
            const rule = (isOver59Half: boolean) => getPageRule('retirement', { ...defaultFormData, madhab, isOver59Half });
            if (retirement.zakatability === 'conditional_age') {
                const { law, accounts } = DEFAULT_COUNTRY.retirement;
                const plan = accounts.find(({ employer_plan }) => employer_plan)?.label;
                const early = law?.separation_age && plan && `If you left an employer at ${law.separation_age} or later, the ${plan} from that job counts from then.`;
                return [rule(false), early, rule(true)].filter(Boolean).join(' ');
            }
            if (retirement.zakatability === 'underlying_assets') {
                return `The part of a fund that is in Zakatable assets counts, at any age. The type of fund decides how much. If the type isn't known, ${percent(retirement.unspecified_fund_rate ?? 1)} counts.`;
            }
            return rule(false);
        },
    },
    'education-savings': {
        text: ({ assets: { education_savings } }) => {
            switch (education_savings?.zakatability) {
                case 'full': return 'The full balance counts.';
                case 'net_accessible': return 'What you could take out today counts. Tax and the penalty come off the growth only.';
                case 'deferred_upon_access': return 'Nothing counts while the money stays in the plan. What you withdraw counts.';
                default: return 'We found no ruling, so a balance is left out and the result is a subtotal.';
            }
        },
    },
    'liquidity-pools': {
        text: ({ assets: { crypto } }) => (crypto.liquidity_pool_rate ?? crypto.trading_rate) === 0
            ? "What you put in doesn't count while you hold it. What it pays out counts, and so does the price when you sell."
            : 'What you could take out today counts.',
    },
    rent: {
        text: ({ assets: { real_estate: { rental_property } } }) => rental_property.income_rate
            ? `You pay ${percent(rental_property.income_rate)} of the net rent.`
            : 'The rent you still have counts like cash.',
    },
    land: {
        text: ({ assets: { real_estate: { land_banking } } }, _, subject) =>
            `${subject} counts ${land_banking.zakatable ? 'every year, at its full value' : 'once, when you sell it'}.`,
    },
    undecided: {
        text: ({ assets: { real_estate: { undecided } } }, _, subject) => undecided?.zakatable
            ? `${subject} counts every year, unless you bought it to live in.`
            : `${subject} doesn't count until you firmly intend to sell it.`,
    },
    'service-invoices': {
        text: ({ assets: { business } }) => (business.service_receivables_rate ?? business.cash_receivables_rate) === 0
            ? 'Money that customers owe you for services counts once they pay.'
            : 'Money that customers owe you counts, for goods and for services.',
    },
    'good-debt': {
        text: ({ assets: { debts_owed_to_user } }) => debts_owed_to_user.good_debt_rate === 0
            ? 'It counts once, when it is repaid.'
            : 'It counts every year, like cash.',
    },
    'bad-debt': {
        text: ({ assets: { debts_owed_to_user } }) => debts_owed_to_user.bad_debt_past_years
            ? 'Once it is repaid, Zakat is due for every year it was owed.'
            : 'Once it is repaid, it counts once, and not for every past year.',
    },
    debts: {
        text: ({ liabilities: { method, personal_debt } }) => {
            if (method === 'no_deduction' || !personal_debt.deductible) return "Debts don't lower your Zakat.";
            const { housing, living_expenses } = personal_debt.types ?? {};
            const lowers = [
                'Bills that are due',
                'credit cards',
                housing === 'current_due' ? "this month's loan payments" : 'the next 12 months of loan payments',
                ...(living_expenses === 'current_due' ? ["this month's living costs"] : []),
            ];
            return [
                `${lowers.slice(0, -1).join(', ')} and ${lowers[lowers.length - 1]} lower your Zakat.`,
                living_expenses === 'none' && "Living costs that aren't due yet don't.",
                personal_debt.surplus_assets_first && "First set your debts against property beyond your needs. Only what it can't cover is taken off.",
                personal_debt.loans_only_in_hardship && 'Take off loan payments only if paying Zakat would make them hard to afford.',
            ].filter(Boolean).join(' ');
        },
    },
} satisfies Record<string, ComparedRule>;

export type RuleId = keyof typeof RULES;

/** The rule of a method. The sentence starts with "It", unless it stands alone and needs a subject. */
export function getMethodRule(id: RuleId, method: Madhab, subject = 'It'): string {
    const rule: ComparedRule = RULES[id];
    return rule.text(ZAKAT_PRESETS[method], method, subject);
}

interface MethodGroup { text: string; methods: Madhab[] }

/** The methods that share a text. A method without one is left out. */
function groupByText(getText: (method: Madhab) => string | undefined): MethodGroup[] {
    const groups = new Map<string, Madhab[]>();
    for (const method of METHODS) {
        const text = getText(method);
        if (text) groups.set(text, [...(groups.get(text) ?? []), method]);
    }
    return [...groups].map(([text, methods]) => ({ text, methods }));
}

/** Each rule that the methods have for one question, and the methods that share it */
export const groupMethods = (id: RuleId): MethodGroup[] => groupByText((method) => getMethodRule(id, method));

/** From how many methods an answer is shown as the one of "all other methods", after the exceptions */
const isMost = (count: number) => count > METHODS.length / 2 + 1;

/** The same groups, with the answer that most methods share at the end. Its methods needn't be listed, because every other one is named above it. */
export function groupWithMost(id: RuleId): { exceptions: MethodGroup[]; most?: MethodGroup } {
    const groups = groupMethods(id);
    const most = groups.length > 1 ? groups.find(({ methods }) => isMost(methods.length)) : undefined;
    return { exceptions: groups.filter((group) => group !== most), most };
}

/** What is our reading in one section of the configs, such as "assets.crypto", and in which methods */
export const getSectionReadings = (section: string): MethodGroup[] => groupByText((method) => {
    const reading = getOurReadings(ZAKAT_PRESETS[method]).find(({ rule }) => rule === section);
    return reading && (reading.note ?? 'The whole rule. We found no published source that settles it.');
});

/** The name of a 529 plan and the like, from the file of the default country */
export const EDUCATION_SAVINGS_LABEL = DEFAULT_COUNTRY.education_savings?.label;
