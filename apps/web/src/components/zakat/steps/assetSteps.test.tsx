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

import { useState, type ComponentType } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calculateZakat, defaultFormData, type FundType, type ZakatFormData } from '@zakatflow/core';
import { ALL_CATEGORIES_ON, ASSET_FIELDS, LIABILITY_FIELDS, LIABILITY_MULTIPLIERS, ASSET_SHARES, FUND_SHARES } from '../../../../../../packages/core/src/__tests__/methodologyRulebook';
import type { AssetStepProps } from '@/hooks/useDocumentExtraction';
import { getFieldsForStep } from '@/hooks/useDocumentExtraction';
import { getAmount, listAmounts, type AmountField } from '@/lib/formAmounts';
import { BusinessStep } from './BusinessStep';
import { CryptoStep } from './CryptoStep';
import { DebtOwedToYouStep } from './DebtOwedToYouStep';
import { IlliquidAssetsStep } from './IlliquidAssetsStep';
import { InvestmentsStep } from './InvestmentsStep';
import { LiabilitiesStep } from './LiabilitiesStep';
import { LiquidAssetsStep } from './LiquidAssetsStep';
import { PreciousMetalsStep } from './PreciousMetalsStep';
import { RealEstateStep } from './RealEstateStep';
import { RetirementStep } from './RetirementStep';
import { TaxStep } from './TaxStep';
import { TrustsStep } from './TrustsStep';

const { stepIds } = vi.hoisted(() => ({ stepIds: [] as string[] }));
vi.mock('../AssetStepWrapper', () => ({
    AssetStepWrapper: ({ children, stepId }: { children: React.ReactNode; stepId: string }) => { stepIds.push(stepId); return <div>{children}</div>; },
}));
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: { gold_price: 3110.35, silver_price: 31.1035 } }) }));
vi.mock('../WhyTooltip', () => ({ WhyTooltip: () => null }));
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

const STEPS: Record<string, ComponentType<AssetStepProps>> = {
    BusinessStep, CryptoStep, DebtOwedToYouStep, IlliquidAssetsStep, InvestmentsStep, LiabilitiesStep,
    LiquidAssetsStep, PreciousMetalsStep, RealEstateStep, RetirementStep, TaxStep, TrustsStep,
};

/** Boxes that are meant to leave the total alone. */
const INFORMATIONAL: AmountField[] = ['interestEarned', 'fourOhOneKUnvestedMatch', 'clatValue'];
/** Counted when sent by an AI assistant. On the website, withdrawn money is entered as cash. */
const NOT_ON_WEBSITE: AmountField[] = ['iraWithdrawals', 'esaWithdrawals', 'fiveTwentyNineWithdrawals'];
const COUNTED: AmountField[] = [...ASSET_FIELDS, ...LIABILITY_FIELDS, 'investmentFunds.fixed_income', 'investmentFunds.gold'];

const BASE: ZakatFormData = { ...defaultFormData, ...ALL_CATEGORIES_ON, madhab: 'hanafi', checkingAccounts: 100_000_000, isOver59Half: true };
let latest: ZakatFormData;

function Harness({ Step }: { Step: ComponentType<AssetStepProps> }) {
    const [data, setData] = useState(BASE);
    latest = data;
    return <Step data={data} updateData={updates => setData(prev => ({ ...prev, ...updates }))} uploadedDocuments={[]} onDocumentAdded={() => undefined} onRemoveDocument={() => undefined} />;
}

/** Types into every box of a step and returns the field each one changed. */
function fillStep(Step: ComponentType<AssetStepProps>): Partial<Record<AmountField, number>> {
    render(<Harness Step={Step} />);
    const valueTab = screen.queryByRole('tab', { name: /usd value/i });
    if (valueTab) fireEvent.mouseDown(valueTab);
    const boxes = screen.getAllByRole('textbox');
    const changed: Partial<Record<AmountField, number>> = {};
    boxes.forEach((box, i) => {
        const before = latest;
        const amount = 200_000 + i;
        fireEvent.change(box, { target: { value: String(amount) } });
        const fields = listAmounts(latest).map(([field]) => field).filter(field => getAmount(latest, field) !== getAmount(before, field));
        expect(fields, `box ${i + 1} should change one field`).toHaveLength(1);
        expect(getAmount(latest, fields[0])).toBe(amount);
        changed[fields[0]] = calculateZakat(latest).zakatDue - calculateZakat(before).zakatDue;
    });
    return changed;
}

afterEach(cleanup);

describe('typing in a wizard step', () => {
    it.each(Object.entries(STEPS))('%s: every box changes the Zakat total by the right amount', (_, Step) => {
        const changed = fillStep(Step);
        for (const [field, difference] of Object.entries(changed) as [AmountField, number][]) {
            const amount = getAmount(latest, field);
            const before = getAmount(BASE, field);
            const [group, fund] = field.split('.');
            const share = group === 'investmentFunds' ? FUND_SHARES[fund as FundType].hanafi : field in ASSET_SHARES
                ? ASSET_SHARES[field as keyof typeof ASSET_SHARES][1].hanafi
                : -(LIABILITY_MULTIPLIERS[field as keyof typeof LIABILITY_MULTIPLIERS]?.hanafi ?? 0);
            if (INFORMATIONAL.includes(field)) expect(difference, field).toBe(0);
            else expect(difference, field).toBeCloseTo((amount - before) * share * 0.025);
        }
    });

    it('there is a box for everything the engine counts', () => {
        const reachable = Object.values(STEPS).flatMap(Step => {
            const fields = Object.keys(fillStep(Step)) as AmountField[];
            cleanup();
            return fields;
        });
        expect(COUNTED.filter(field => !reachable.includes(field))).toEqual(NOT_ON_WEBSITE);
    });

    it.each(Object.entries(STEPS))('%s accepts uploaded amounts for each of its boxes', (_, Step) => {
        const boxes = (Object.keys(fillStep(Step)) as AmountField[]).filter(field => !INFORMATIONAL.includes(field));
        expect(getFieldsForStep(stepIds.at(-1)!)).toEqual(expect.arrayContaining(boxes));
    });
});

it('values metal entered by weight at today\'s price, the same one the nisab uses', () => {
    render(<Harness Step={PreciousMetalsStep} />);
    const [gold, goldJewelry, silver, silverJewelry] = screen.getAllByRole('spinbutton');
    fireEvent.change(gold, { target: { value: '10' } });
    fireEvent.change(goldJewelry, { target: { value: '20' } });
    fireEvent.change(silver, { target: { value: '100' } });
    fireEvent.change(silverJewelry, { target: { value: '200' } });
    expect(latest.goldInvestmentValue).toBeCloseTo(1000);
    expect(latest.goldJewelryValue).toBeCloseTo(2000);
    expect(latest.silverInvestmentValue).toBeCloseTo(100);
    expect(latest.silverJewelryValue).toBeCloseTo(200);
});

it.each([['5', 5], ['150', 100], ['-20', 0], ['', 0]])('takes a purification share of "%s" as %d%%', (typed, share) => {
    render(<Harness Step={InvestmentsStep} />);
    fireEvent.change(screen.getByLabelText(/Purification %/), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText(/Purification %/), { target: { value: typed } });
    expect(latest.dividendPurificationPercent).toBe(share);
});

it('asks how many years a repaid debt was owed only where earlier years count', () => {
    const show = (data: Partial<ZakatFormData>) => {
        const updateData = vi.fn();
        cleanup();
        render(<DebtOwedToYouStep data={{ ...defaultFormData, hasDebtOwedToYou: true, badDebtRecovered: 1000, ...data }} updateData={updateData} uploadedDocuments={[]} onDocumentAdded={vi.fn()} onRemoveDocument={vi.fn()} />);
        return { updateData, years: screen.queryByLabelText('How many years was it owed to you?') };
    };
    expect(show({ madhab: 'hanafi' }).years).toBeNull();
    expect(show({ madhab: 'shafii', badDebtRecovered: 0 }).years).toBeNull();
    const { years, updateData } = show({ madhab: 'shafii' });
    fireEvent.change(years!, { target: { value: '5' } });
    expect(updateData).toHaveBeenLastCalledWith({ badDebtYears: 5 });
});
