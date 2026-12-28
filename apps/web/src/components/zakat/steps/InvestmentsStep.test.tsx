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
import { InvestmentsStep } from './InvestmentsStep';

vi.mock('../AssetStepWrapper', () => ({
  AssetStepWrapper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

let latest: ZakatFormData;

function Harness({ madhab }: { madhab: Madhab }) {
  const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, madhab });
  latest = data;
  return <InvestmentsStep data={data} uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} updateData={updates => setData(prev => ({ ...prev, ...updates }))} />;
}

const enter = (testId: string, value: string) => fireEvent.change(screen.getByTestId(testId), { target: { value } });

afterEach(cleanup);

describe('InvestmentsStep', () => {
  it.each([['bradford', 3000], ['amja', 0], ['qaradawi', 3000], ['hanafi', 2500], ['maliki', 0], ['uk_nzf', 2500]] as const)(
    'counts bonds and gold funds in full, unlike shares, for %s', (madhab, shares) => {
      render(<Harness madhab={madhab} />);
      // AMJA and Maliki leave out long-term shares, so they do not ask for them
      if (shares === 0) fireEvent.click(screen.getByRole('button', { name: 'Enter anyway' }));
      enter('passive-investments-value-input', '10000');
      enter('fund-fixed_income-input', '20000');
      enter('fund-gold-input', '40000');
      expect(latest.investmentFunds).toEqual({ fixed_income: 20000, gold: 40000 });
      expect(screen.getAllByText(/They count in full/)).toHaveLength(2);
      if (shares > 0 && shares < 10000) expect(screen.getByText(`$${shares.toLocaleString('en-US')} counts (${shares / 100}%)`)).toBeInTheDocument();
      expect(calculateZakat(latest).totalAssets).toBeCloseTo(shares + 60000);
    });

  it.each(Object.keys(ZAKAT_PRESETS) as Madhab[])('matches the Equity REITs rate and explanation for %s', (madhab) => {
    const rate = ZAKAT_PRESETS[madhab].assets.investments.reits_rate;
    const { container } = render(<Harness madhab={madhab} />);

    if (rate === 0) {
      expect(screen.queryByTestId('reits-value-input')).not.toBeInTheDocument();
      expect(container.textContent).toMatch(/Your method doesn't count:.*Property funds \(REITs\)/);
      fireEvent.click(screen.getByRole('button', { name: 'Enter anyway' }));
    }

    enter('reits-value-input', '10000');
    expect(calculateZakat(latest).totalAssets).toBeCloseTo(10000 * rate);

    for (const button of screen.getAllByRole('button', { name: /^Why\?/ })) fireEvent.click(button);
    if (rate === 0) {
      expect(container.textContent).toContain('exempt on their property principal');
      expect(container.textContent).not.toContain('Equity REITs are zakatable like stocks');
    } else {
      expect(container.textContent).toContain(`${Math.round(rate * 100)}% of Equity REIT market value is zakatable`);
    }
  });
});
