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

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { calculateZakat, defaultFormData, formatCurrency } from '@zakatflow/core';
import { MADHABS } from '../../../../../../packages/core/src/__tests__/methodologyRulebook';
import { WorkedOut } from './WorkedOut';

const format = (amount: number) => formatCurrency(amount, 'USD', 0);
const show = (data: Parameters<typeof calculateZakat>[0]) => {
    render(<WorkedOut data={data} result={calculateZakat(data)} format={format} />);
    return screen.getByTestId('worked-out').textContent!;
};
afterEach(cleanup);

it.each(MADHABS)('%s lists debts under what is taken off, without minus signs', (madhab) => {
    const text = show({ ...defaultFormData, madhab, checkingAccounts: 20_000, creditCardBalance: 500 });
    expect(text).toMatch(/^What counts.*Total that counts\$20,000What is taken offCredit cards.*Total taken off\$/);
    expect(text).not.toMatch(/[-−]\$/);
});

it('leaves out the second group when there are no debts', () => {
    const text = show({ ...defaultFormData, checkingAccounts: 20_000 });
    expect(text).not.toMatch(/taken off|Total/);
    expect(text).toContain('Zakatable wealth$20,000');
});
