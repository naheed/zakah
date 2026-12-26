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

import type { ZakatFormData } from '@zakatflow/core';
import { getFieldsForStep } from '@/hooks/useDocumentExtraction';
import { getAmount, setAmount } from './formAmounts';
import { getUKPensionTotal, isUK } from './region';
import type { StepId } from './wizardSteps';

type TopicFlag = keyof Pick<ZakatFormData,
    'hasCash' | 'hasInvestments' | 'hasRetirement' | 'hasPreciousMetals' | 'hasCrypto' | 'hasRealEstate'
    | 'hasBusiness' | 'hasDebtOwedToYou' | 'hasTrusts' | 'hasIlliquidAssets' | 'hasTaxPayments'>;

interface TopicText {
    label: string;
    examples: string;
}

export interface Topic {
    /** The page that asks for its amounts */
    id: StepId;
    flag: TopicFlag;
    text: TopicText;
    ukText?: TopicText;
}

/** Everything a person can tick, in the order of the pages. */
export const TOPICS: Topic[] = [
    {
        id: 'liquid-assets', flag: 'hasCash',
        text: { label: 'Cash and bank accounts', examples: 'Checking, savings, cash at home, PayPal, Venmo' },
        ukText: { label: 'Cash and bank accounts', examples: 'Current accounts, savings, cash ISAs, cash at home, PayPal' },
    },
    {
        id: 'investments', flag: 'hasInvestments',
        text: { label: 'Investments', examples: 'Stocks, funds, bonds, company shares from work' },
        ukText: { label: 'Investments', examples: 'Shares, funds, bonds, stocks and shares ISAs' },
    },
    {
        id: 'retirement', flag: 'hasRetirement',
        text: { label: 'Retirement accounts', examples: '401(k), 403(b), IRA, Roth IRA, HSA' },
        ukText: { label: 'Pensions', examples: 'Workplace pensions, personal pensions, SIPPs' },
    },
    { id: 'precious-metals', flag: 'hasPreciousMetals', text: { label: 'Gold and silver', examples: 'Jewelry, coins, bars' } },
    { id: 'crypto', flag: 'hasCrypto', text: { label: 'Crypto', examples: 'Bitcoin, Ethereum, tokens, staking' } },
    { id: 'real-estate', flag: 'hasRealEstate', text: { label: 'Property to rent or sell', examples: 'Rental income, land, homes you plan to sell' } },
    { id: 'business', flag: 'hasBusiness', text: { label: 'Business', examples: 'Business cash, goods for sale, unpaid invoices' } },
    { id: 'debt-owed-to-you', flag: 'hasDebtOwedToYou', text: { label: 'Money owed to you', examples: 'Loans to family or friends' } },
    { id: 'trusts', flag: 'hasTrusts', text: { label: 'Trusts', examples: 'Living trusts, family trusts' } },
    { id: 'illiquid-assets', flag: 'hasIlliquidAssets', text: { label: 'Other things you plan to sell', examples: 'Art, antiques, collectibles, livestock' } },
    { id: 'tax', flag: 'hasTaxPayments', text: { label: 'Taxes you owe', examples: 'Property tax, late tax, fines' } },
];

export const getTopic = (id: string) => TOPICS.find(topic => topic.id === id);

export const getTopicText = (topic: Topic, data: Pick<ZakatFormData, 'currency'>) =>
    (isUK(data) && topic.ukText) || topic.text;

/** Cash, investments and retirement count whether or not they are ticked. The engine skips the others when they are not. */
const alwaysCounts = ({ flag }: Topic) => flag === 'hasCash' || flag === 'hasInvestments' || flag === 'hasRetirement';

/** The amounts asked for on a topic's page. Statement reading knows the page for loans by a shorter name. */
export const getTopicFields = ({ id }: Topic) => getFieldsForStep(id === 'debt-owed-to-you' ? 'debt-owed' : id);

const getTopicTotal = (topic: Topic, data: ZakatFormData) =>
    getTopicFields(topic).reduce((sum, field) => sum + getAmount(data, field), topic.id === 'retirement' ? getUKPensionTotal(data) : 0);

/** Whether the page for this topic is shown. An amount that counts always has its page. */
export function isTopicOn(topic: Topic, data: ZakatFormData): boolean {
    if (topic.flag === 'hasCash') return data.hasCash !== false || getTopicTotal(topic, data) > 0;
    return !!data[topic.flag] || (alwaysCounts(topic) && getTopicTotal(topic, data) > 0);
}

/**
 * The update that ticks or unticks a topic. Unticking one that always counts also clears its
 * amounts, because they would otherwise stay in the result with no page to see them on.
 */
export function getTopicUpdate(topic: Topic, data: ZakatFormData, isOn: boolean): Partial<ZakatFormData> {
    const updates: Partial<ZakatFormData> = { [topic.flag]: isOn };
    if (isOn || !alwaysCounts(topic)) return updates;
    for (const field of getTopicFields(topic)) {
        if (getAmount(data, field) !== 0) Object.assign(updates, setAmount({ ...data, ...updates }, field, 0));
    }
    if (topic.id === 'retirement' && data.pensionFunds) updates.pensionFunds = {};
    return updates;
}
