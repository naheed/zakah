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
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultFormData, type ZakatFormData } from '@zakatflow/core';
import type { AssetStepProps } from '@/hooks/useDocumentExtraction';
import { familyContent } from '@/content/steps';
import { ALL_CATEGORIES_ON } from '../../../../../../packages/core/src/__tests__/methodologyRulebook';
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
import { SetupStep } from './SetupStep';
import { TaxStep } from './TaxStep';
import { TrustsStep } from './TrustsStep';

vi.mock('../FillIn', () => ({ FillIn: () => null }));
vi.mock('../AssetStepWrapper', () => ({
    AssetStepWrapper: ({ children, householdReminder }: { children: ReactNode; householdReminder?: string }) => (
        <div><p data-testid="reminder">{householdReminder}</p>{children}</div>
    ),
}));
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: { gold_price: 3110.35, silver_price: 31.1035 } }) }));
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

const STEPS: Record<string, ComponentType<AssetStepProps>> = {
    BusinessStep, CryptoStep, DebtOwedToYouStep, IlliquidAssetsStep, InvestmentsStep, LiabilitiesStep,
    LiquidAssetsStep, PreciousMetalsStep, RealEstateStep, RetirementStep, TaxStep, TrustsStep,
};

const HOUSEHOLD: ZakatFormData = { ...defaultFormData, ...ALL_CATEGORIES_ON, isHousehold: true };

afterEach(cleanup);

describe('Household mode covers you and your spouse, not children', () => {
    it.each(Object.entries(STEPS))('%s asks for you and your spouse and leaves children out', (_name, Step) => {
        const { container } = render(<Step data={HOUSEHOLD} updateData={vi.fn()} uploadedDocuments={[]} onStatementsAdded={vi.fn()} onRemoveDocument={vi.fn()} />);
        expect(screen.getByTestId('reminder').textContent).toMatch(/you and your spouse.*\. Leave out .*child/);
        expect(container.textContent).not.toMatch(/family members|and children/i);
    });

    it('explains the choice without a ruling on children', () => {
        const updateData = vi.fn();
        const { container } = render(<SetupStep uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} data={HOUSEHOLD} updateData={updateData} />);
        fireEvent.click(screen.getByRole('button', { name: 'Change' }));
        expect(container.textContent).toContain('Enter the total for both of you. Leave out assets that belong to your children.');
        fireEvent.click(screen.getByRole('button', { name: 'Why? Families and Zakat' }));
        expect(container.textContent).toContain('Children are encouraged to work out their own Zakat separately');
        expect(familyContent.learnMore?.content).toContain("Scholars differ on Zakat on a child's wealth.");
        fireEvent.click(screen.getByRole('radio', { name: 'Just me' }));
        expect(updateData).toHaveBeenCalledWith({ isHousehold: false });
    });
});
