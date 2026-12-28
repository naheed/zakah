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

import { useCallback, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { ZAKAT_PRESETS, ZakatFormData, calculateZakat, defaultFormData } from '@zakatflow/core';
import { applyFormUpdates } from '@/lib/formUpdates';
import { SimpleModeStep } from './SimpleModeStep';
vi.mock('../FillIn', () => ({ FillIn: () => null }));

let latest: ZakatFormData;

function Harness({ initial }: { initial: Partial<ZakatFormData> }) {
  const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, isSimpleMode: true, ...initial });
  const updateData = useCallback(
    (updates: Partial<ZakatFormData>) => setData(prev => applyFormUpdates(prev, updates)),
    [],
  );
  latest = data;
  return <SimpleModeStep uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} data={data} updateData={updateData} />;
}

function estimate(madhab: string, amounts: Record<string, number>, initial: Partial<ZakatFormData> = {}) {
  render(<Harness initial={{ madhab: madhab as ZakatFormData['madhab'], ...initial }} />);
  for (const [id, amount] of Object.entries(amounts)) {
    fireEvent.change(screen.getByTestId(`simple-${id}-input`), { target: { value: String(amount) } });
  }
  return calculateZakat(latest);
}

const MADHABS = Object.keys(ZAKAT_PRESETS);
const JEWELRY_EXEMPT = ['shafii', 'maliki', 'hanbali', 'amja', 'qaradawi'];

describe('SimpleModeStep totals', () => {
  it.each(MADHABS.flatMap(madhab => ['gold', 'silver'].map(metal => [metal, madhab])))('counts %s bullion under %s', (metal, madhab) => {
    expect(estimate(madhab, { cash: 20000, [`investment-${metal}`]: 10000 }).zakatDue).toBeCloseTo(750);
  });

  it('counts bullion when it is the only asset', () => {
    expect(estimate('bradford', { 'investment-gold': 20000 }).zakatDue).toBeCloseTo(500);
  });

  it.each(['investment', 'jewelry'])('uses the gold nisab only for people who own only gold: %s', (kind) => {
    const id = (metal: string) => kind === 'jewelry' ? `${metal}-jewelry` : `investment-${metal}`;
    const due = (amounts: Record<string, number>) => {
      const { zakatDue } = estimate('hanafi', amounts);
      cleanup();
      return zakatDue;
    };
    expect(due({ [id('gold')]: 3000 })).toBe(0);
    expect(due({ [id('silver')]: 3000 })).toBeCloseTo(75);
    expect(due({ [id('gold')]: 2000, [id('silver')]: 1000 })).toBeCloseTo(75);
  });

  it.each(MADHABS.flatMap(madhab => ['gold', 'silver'].map(metal => [metal, madhab])))('applies the %s jewelry rule of %s', (metal, madhab) => {
    const expected = JEWELRY_EXEMPT.includes(madhab) ? 500 : 750;
    expect(estimate(madhab, { cash: 20000, [`${metal}-jewelry`]: 10000 }).zakatDue).toBeCloseTo(expected);
  });

  it.each([
    ['bradford', 850],
    ['qaradawi', 850],
    ['amja', 550],
    ['hanafi', 800],
    ['maliki', 550],
  ])('applies the long-term investment rate of %s', (madhab, expected) => {
    expect(estimate(madhab, { cash: 25000, 'passive-investments': 40000, debts: 3000 }).zakatDue).toBeCloseTo(expected);
  });

  it('counts active trading and crypto in full', () => {
    expect(estimate('bradford', { cash: 25000, 'active-investments': 10000, crypto: 5000 }).zakatDue).toBeCloseTo(1000);
  });

  it('exempts retirement under 59½ for Bradford', () => {
    expect(estimate('bradford', { cash: 25000, 'retirement-us': 40000, debts: 3000 }).zakatDue).toBeCloseTo(550);
  });

  it('counts retirement when the over-59½ switch was turned on in detailed mode', () => {
    expect(estimate('bradford', { 'retirement-us': 100000 }, { isOver59Half: true }).zakatDue).toBeCloseTo(750);
    expect(screen.queryByText(/Assumes you are under 59½/)).not.toBeInTheDocument();
  });

  it('counts amounts that were saved without their category flag', () => {
    const result = estimate('bradford', {}, { checkingAccounts: 20000, goldInvestmentValue: 10000 });
    expect(latest.hasPreciousMetals).toBe(true);
    expect(result.zakatDue).toBeCloseTo(750);
  });

  it('replaces every field behind a box when it is edited', () => {
    estimate('bradford', { cash: 3000, 'investment-gold': 3000 }, { checkingAccounts: 1000, savingsAccounts: 500, silverInvestmentValue: 500 });
    expect(latest.checkingAccounts).toBe(3000);
    expect(latest.savingsAccounts).toBe(0);
    expect(latest.goldInvestmentValue).toBe(3000);
    expect(latest.silverInvestmentValue).toBe(500);
  });

  it('takes debts off and counts the share of the chosen method', () => {
    const result = estimate('bradford', { cash: 25000, 'passive-investments': 40000, debts: 3000 });
    expect(result.netZakatableWealth).toBe(34000);
  });
});
