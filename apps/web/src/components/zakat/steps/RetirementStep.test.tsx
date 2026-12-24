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

import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { ZakatFormData, calculateZakat, defaultFormData } from '@zakatflow/core';
import { RetirementStep } from './RetirementStep';

vi.mock('../AssetStepWrapper', () => ({
  AssetStepWrapper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../WhyTooltip', () => ({ WhyTooltip: () => null }));
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

let latest: ZakatFormData;

function Harness({ initial }: { initial: Partial<ZakatFormData> }) {
  const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, ...initial });
  latest = data;
  return <RetirementStep data={data} uploadedDocuments={[]} onDocumentAdded={() => undefined} updateData={updates => setData(prev => ({ ...prev, ...updates }))} />;
}

const ageSwitch = () => screen.getByRole('switch', { name: /over 59/i });

describe('RetirementStep over-59½ switch', () => {
  it('changes the Zakat total and the amount shown', () => {
    render(<Harness initial={{ madhab: 'bradford', fourOhOneKVestedBalance: 100000 }} />);
    expect(calculateZakat(latest).zakatDue).toBe(0);
    fireEvent.click(ageSwitch());
    expect(calculateZakat(latest).zakatDue).toBeCloseTo(750);
    expect(screen.getByText(/\$30,000.*30% of market value/)).toBeInTheDocument();
  });

  it('is on for an age from a report link, and can be turned off', () => {
    render(<Harness initial={{ madhab: 'bradford', age: 62, fourOhOneKVestedBalance: 100000 }} />);
    expect(ageSwitch()).toBeChecked();
    fireEvent.click(ageSwitch());
    expect(ageSwitch()).not.toBeChecked();
    expect(calculateZakat(latest).zakatDue).toBe(0);
  });

  it.each([
    ['bradford', /30% of what you put in is Zakatable/],
    ['hanafi', /Always accessible, fully Zakatable/],
  ] as const)('describes Roth contributions at the rate %s uses', (madhab, text) => {
    render(<Harness initial={{ madhab }} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
