/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** What the website makes of a country that is only a file. */
import '@/test/newCountry';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { type ZakatFormData, calculateZakat, defaultFormData, formatCurrency } from '@zakatflow/core';
import { getReportRows } from '@/lib/reportRows';
import { getMetalPrices, hasAmounts } from '@/lib/region';
import { getTopic, getTopicUpdate, isTopicOn } from '@/lib/topics';
import { RetirementStep } from './RetirementStep';
import { SetupStep } from './SetupStep';
import { SimpleModeStep } from './SimpleModeStep';

vi.mock('../FillIn', () => ({ FillIn: () => <p>Fill in from a statement</p> }));
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: undefined }) }));
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

const MOVED: Partial<ZakatFormData> = { country: 'BO', currency: 'BOB' };
let latest: ZakatFormData;
function Harness({ step: Step, initial }: { step: typeof RetirementStep | typeof SimpleModeStep; initial: Partial<ZakatFormData> }) {
    const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, ...MOVED, ...initial });
    latest = data;
    return (
        <MemoryRouter>
            <Step data={data} uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} updateData={updates => setData(prev => ({ ...prev, ...updates }))} />
        </MemoryRouter>
    );
}

describe('a new country', () => {
    it('has its accounts, its age and its law on the retirement page', () => {
        const { container } = render(<Harness step={RetirementStep} initial={{ madhab: 'bradford' }} />);
        expect(container).toHaveTextContent("Until you are 62, the state fund doesn't count.");
        expect(container).not.toHaveTextContent(/59½|401\(k\)|IRA|HSA|529|Fill in from a statement|employer/);
        fireEvent.click(screen.getByRole('button', { name: /^Why\? Pensions/ }));
        expect(container).toHaveTextContent("State pension fund before age 62:");
        expect(container).toHaveTextContent("You can't take the money out yet.");

        fireEvent.click(screen.getByRole('switch', { name: 'Are you over 62?' }));
        fireEvent.change(screen.getByTestId('state_fund-input'), { target: { value: '1000' } });
        expect(latest.countryAccounts).toEqual({ bo_state_fund: 1000 });
        expect(calculateZakat(latest).totalAssets).toBeCloseTo(300);
        expect(container).toHaveTextContent('30% of market value');
        fireEvent.click(screen.getByRole('switch', { name: 'Are you over 62?' }));
        expect(calculateZakat(latest).totalAssets).toBe(0);
    });

    it('has a box in the quick estimate', () => {
        render(<Harness step={SimpleModeStep} initial={{ madhab: 'hanafi' }} />);
        fireEvent.change(screen.getByTestId('simple-retirement-bo-input'), { target: { value: '500' } });
        expect(calculateZakat(latest).totalAssets).toBe(500);
        expect(screen.queryByTestId('simple-retirement-us-input')).not.toBeInTheDocument();
    });

    it('is on the first page and in the report, in its own words', () => {
        const data = { ...defaultFormData, ...MOVED, checkingAccounts: 5, countryAccounts: { bo_state_fund: 700 } };
        const { container } = render(<MemoryRouter><SetupStep data={data} updateData={vi.fn()} uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} /></MemoryRouter>);
        expect(container).toHaveTextContent("PensionsState fund, saver's plan");
        expect(container).toHaveTextContent('Borduria. Method:');
        const rows = JSON.stringify(getReportRows(data, calculateZakat(data), amount => formatCurrency(amount, 'BOB')));
        expect(rows).toContain('Giro accounts');
        expect(rows).toContain('State pension fund');
        expect(rows).toContain("You can't take it out until you are 62.");
    });

    it('counts as an amount, keeps its page open, and goes away with the tick', () => {
        const data = { ...defaultFormData, ...MOVED, countryAccounts: { bo_state_fund: 700 } };
        const topic = getTopic('retirement')!;
        expect(hasAmounts(data)).toBe(true);
        expect(isTopicOn(topic, data)).toBe(true);
        expect(isTopicOn(topic, { ...data, ...getTopicUpdate(topic, data, false) })).toBe(false);
    });

    it("has its own prices, or its file's when the day's can't be loaded", () => {
        const row = { gold_price: 3000, silver_price: 40, meta: { source: 'x', bob: { gold_price: 21_000, silver_price: 250 } } };
        expect(getMetalPrices(row, 'BOB')).toEqual({ gold: 21_000, silver: 250, isLive: true });
        expect(getMetalPrices({ ...row, meta: null }, 'BOB')).toEqual({ gold: 20_000, silver: 240, isLive: false });
    });
});
