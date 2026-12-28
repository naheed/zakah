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
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZAKAT_PRESETS, ZakatFormData, calculateZakat, defaultFormData, type Madhab } from '@zakatflow/core';
import { LiabilitiesStep } from './LiabilitiesStep';

vi.mock('../AssetStepWrapper', () => ({
  AssetStepWrapper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

let latest: ZakatFormData;

function Harness({ madhab }: { madhab: Madhab }) {
  const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, madhab, checkingAccounts: 100000 });
  latest = data;
  return (
    <LiabilitiesStep
      data={data}
      uploadedDocuments={[]}
      onStatementsAdded={() => 0}
      onRemoveDocument={() => undefined}
      updateData={updates => setData(prev => ({ ...prev, ...updates }))}
    />
  );
}

const enter = (testId: string, value: string) => fireEvent.change(screen.getByTestId(testId), { target: { value } });

afterEach(cleanup);

describe('LiabilitiesStep', () => {
  it.each(Object.keys(ZAKAT_PRESETS) as Madhab[])('handles living expenses and unpaid bills according to %s rules', (madhab) => {
    const { method, personal_debt } = ZAKAT_PRESETS[madhab].liabilities;
    const livingRule = personal_debt.types?.living_expenses;
    const deductsDebts = method !== 'no_deduction';
    const deductsLiving = deductsDebts && livingRule !== 'none';

    const { container } = render(<Harness madhab={madhab} />);

    if (!deductsDebts) {
      expect(screen.queryByTestId('unpaid-bills-input')).not.toBeInTheDocument();
      expect(screen.queryByTestId('monthly-living-expenses-input')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Enter anyway' }));
      enter('unpaid-bills-input', '1500');
      enter('monthly-living-expenses-input', '3000');
      expect(calculateZakat(latest).totalLiabilities).toBe(0);
      return;
    }

    expect(screen.getByTestId('unpaid-bills-input')).toBeInTheDocument();
    if (!deductsLiving) {
      expect(container.textContent).toContain("Costs still to come don't count.");
      expect(screen.queryByTestId('monthly-living-expenses-input')).not.toBeInTheDocument();
      expect(container.textContent).toMatch(/Your method doesn't count:.*Monthly living costs/);
      enter('unpaid-bills-input', '1500');
      expect(calculateZakat(latest).totalLiabilities).toBe(1500);
      fireEvent.click(screen.getByRole('button', { name: 'Enter anyway' }));
      enter('monthly-living-expenses-input', '3000');
      expect(calculateZakat(latest).totalLiabilities).toBe(1500);
    } else {
      expect(container.textContent).not.toContain("Costs still to come don't count.");
      expect(screen.getByTestId('monthly-living-expenses-input')).toBeInTheDocument();
      enter('unpaid-bills-input', '1500');
      enter('monthly-living-expenses-input', '3000');
      expect(calculateZakat(latest).totalLiabilities).toBe(4500);
    }
  });
});
