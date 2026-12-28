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

import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { ZAKAT_PRESETS, getOurReadings } from '@zakatflow/core';
import { METHODS } from '@/lib/methods';
import type { ComparedQuestion } from '@/content/methodComparison';
import { MethodGroups } from './MethodGroups';
import { getMethodName } from './MethodPicker';

it.each<[ComparedQuestion, string]>([
  ['retirement', 'assets.retirement'],
  ['shares', 'assets.investments'],
  ['jewelry', 'assets.precious_metals'],
  ['liquidity-pools', 'assets.crypto'],
  ['debts', 'liabilities'],
])('the comparison of %s names every method whose answer is our reading', (question, section) => {
  render(<MemoryRouter><MethodGroups title="Question" rule={question} /></MemoryRouter>);
  const ours = METHODS.flatMap((method) =>
    getOurReadings(ZAKAT_PRESETS[method]).filter(({ rule }) => rule === section).map(({ note }) => ({ method, note })));
  const shown = document.querySelector('details');
  expect(shown !== null).toBe(ours.length > 0);
  for (const { method, note } of ours) {
    expect(shown!.textContent).toContain(getMethodName(method));
    expect(shown!.textContent).toContain(note ?? 'We found no published source');
  }
});
