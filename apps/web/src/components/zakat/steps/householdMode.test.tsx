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


import type { ComponentType, ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultFormData, type ZakatFormData } from '@zakatflow/core';
import type { AssetStepProps } from '@/hooks/useDocumentExtraction';
import { familyContent } from '@/content/steps';
import { ALL_CATEGORIES_ON } from '../../../../../../packages/core/src/__tests__/methodologyRulebook';
import { BusinessStep } from './BusinessStep';
import { CryptoStep } from './CryptoStep';
import { DebtOwedToYouStep } from './DebtOwedToYouStep';
import { FamilyStep } from './FamilyStep';
import { IlliquidAssetsStep } from './IlliquidAssetsStep';
import { InvestmentsStep } from './InvestmentsStep';
import { LiabilitiesStep } from './LiabilitiesStep';
import { LiquidAssetsStep } from './LiquidAssetsStep';
import { PreciousMetalsStep } from './PreciousMetalsStep';
import { RealEstateStep } from './RealEstateStep';
import { RetirementStep } from './RetirementStep';
import { TaxStep } from './TaxStep';
import { TrustsStep } from './TrustsStep';

vi.mock('../AssetStepWrapper', () => ({
    AssetStepWrapper: ({ children, householdReminder }: { children: ReactNode; householdReminder?: string }) => (
        <div><p data-testid="reminder">{householdReminder}</p>{children}</div>
    ),
}));
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: { gold_price: 3110.35, silver_price: 31.1035 } }) }));
vi.mock('../WhyTooltip', () => ({ WhyTooltip: () => null }));
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

const STEPS: Record<string, ComponentType<AssetStepProps>> = {
    BusinessStep, CryptoStep, DebtOwedToYouStep, IlliquidAssetsStep, InvestmentsStep, LiabilitiesStep,
    LiquidAssetsStep, PreciousMetalsStep, RealEstateStep, RetirementStep, TaxStep, TrustsStep,
};

const HOUSEHOLD: ZakatFormData = { ...defaultFormData, ...ALL_CATEGORIES_ON, isHousehold: true };

beforeAll(() => {
    // The list of relationships needs these, and jsdom lacks them.
    Element.prototype.scrollIntoView ??= () => {};
    Element.prototype.hasPointerCapture ??= () => false;
});
afterEach(cleanup);

describe('Household mode covers you and your spouse, not children', () => {
    it.each(Object.entries(STEPS))('%s asks for you and your spouse and leaves children out', (_name, Step) => {
        const { container } = render(<Step data={HOUSEHOLD} updateData={vi.fn()} uploadedDocuments={[]} onDocumentAdded={vi.fn()} onRemoveDocument={vi.fn()} />);
        expect(screen.getByTestId('reminder').textContent).toMatch(/you and your spouse.*\. Leave out .*child/);
        expect(container.textContent).not.toMatch(/family members|and children/i);
    });

    it('explains the choice without a ruling on children', () => {
        const { container } = render(<FamilyStep data={HOUSEHOLD} updateData={vi.fn()} />);
        expect(container.textContent).toContain('Leave out assets that belong to your children.');
        expect(container.textContent).toContain('Children are encouraged to work out their own Zakat separately');
        expect(familyContent.learnMore?.content).toContain("Scholars differ on Zakat on a child's wealth.");
    });

    it('does not offer a child as a new household member', () => {
        render(<FamilyStep data={HOUSEHOLD} updateData={vi.fn()} />);
        fireEvent.click(screen.getByRole('button', { name: /add household member/i }));
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Spouse', 'Other']);
    });

    it('keeps a child that was saved before', () => {
        const updateData = vi.fn();
        const householdMembers: ZakatFormData['householdMembers'] = [
            ...defaultFormData.householdMembers, { id: 'c1', name: 'Yusuf', relationship: 'child' },
        ];
        render(<FamilyStep data={{ ...HOUSEHOLD, householdMembers }} updateData={updateData} />);
        expect(screen.getByText('Yusuf')).toBeTruthy();
        expect(updateData).not.toHaveBeenCalled();
    });
});
