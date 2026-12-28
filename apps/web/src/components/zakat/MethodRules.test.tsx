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

import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ZAKAT_PRESETS } from '@zakatflow/core';
import { getRuleText } from '@/content/methodGuidance';
import { MethodRules } from './MethodRules';

const show = (props: Partial<Parameters<typeof MethodRules>[0]> = {}) => {
  const onChange = vi.fn();
  render(<MemoryRouter><MethodRules method="hanafi" onChange={onChange} {...props} /></MemoryRouter>);
  return onChange;
};

describe('MethodRules', () => {
  it('gives the reason and the source from the config of the method', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /What you owe, Hanafi/ }));
    const { guidance, personal_debt } = ZAKAT_PRESETS.hanafi.liabilities;
    for (const text of [guidance!.why, personal_debt.description!, personal_debt.scholarly_basis!])
      expect(screen.getByText((_, node) => node?.tagName === 'P' && node.textContent!.endsWith(text))).toBeTruthy();
  });

  it('shows a rule for each of two methods, under their names', () => {
    show({ other: 'shafii' });
    const row = screen.getByText('What you owe').closest('div')!;
    expect(within(row).getByText(ZAKAT_PRESETS.hanafi.meta.ui_label!)).toBeTruthy();
    expect(within(row).getByText(ZAKAT_PRESETS.shafii.meta.ui_label!)).toBeTruthy();
  });

  it.each(Object.entries(ZAKAT_PRESETS))('%s explains what counts and what is deducted', (_, config) => {
    for (const id of ['liquid-assets', 'investments', 'retirement', 'crypto', 'real-estate', 'business', 'debt-owed-to-you', 'liabilities'])
      expect(getRuleText(config, id).description, id).toBeTruthy();
  });
});
