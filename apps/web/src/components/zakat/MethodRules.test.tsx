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

import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ZAKAT_PRESETS, getOurReadings } from '@zakatflow/core';
import { METHODS } from '@/lib/methods';
import { getRuleText } from '@/content/methodGuidance';
import * as guide from '@/content/zakatGuide';
import { MethodRules } from './MethodRules';

const show = (props: Partial<Parameters<typeof MethodRules>[0]> = {}) => {
  const onChange = vi.fn();
  render(<MemoryRouter><MethodRules method="hanafi" onChange={onChange} {...props} /></MemoryRouter>);
  return onChange;
};

describe('MethodRules', () => {
  const openAll = () => screen.getAllByRole('button', { name: /^Why\?/ }).forEach((button) => fireEvent.click(button));

  it('gives the reason and the source from the config of the method, and then the full evidence', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /What you owe, Hanafi/ }));
    const { guidance, personal_debt } = ZAKAT_PRESETS.hanafi.liabilities;
    expect(screen.getByText(guidance!.why)).toBeTruthy();
    expect(screen.getByText(personal_debt.description!).closest('details')?.open).toBe(false);
  });

  it('shows a web address in the evidence as a short link', () => {
    show();
    openAll();
    expect(document.body.textContent).not.toMatch(/https?:/);
    for (const link of document.querySelectorAll<HTMLAnchorElement>('details a')) {
      expect(link.getAttribute('href')).toMatch(/^https?:\/\/[^\s]+[^\s.:]$/);
      expect(link.getAttribute('href')!.split('(').length, link.href).toBe(link.getAttribute('href')!.split(')').length);
    }
  });

  it.each(METHODS)('%s says everything that is our reading', (method) => {
    show({ method });
    openAll();
    for (const { note, rule } of getOurReadings(ZAKAT_PRESETS[method])) expect(document.body.textContent, rule).toContain(note ?? 'This reason is our reading');
  });

  it.each(Object.entries(ZAKAT_PRESETS))('%s explains what counts and what is deducted', (_, config) => {
    for (const id of ['liquid-assets', 'investments', 'retirement', 'crypto', 'real-estate', 'business', 'debt-owed-to-you', 'liabilities'])
      expect(getRuleText(config, id).description, id).toBeTruthy();
  });

  it.each([
    [guide.nisabContent, 'Nisab and the year'],
    [guide.liquidAssetsContent, 'Cash'],
    [guide.investmentsContent, 'Investments'],
    [guide.retirementContent, 'Retirement'],
    [guide.preciousMetalsContent, 'Gold and silver'],
    [guide.cryptoContent, 'Crypto'],
    [guide.trustsContent, 'Trusts'],
    [guide.realEstateContent, 'Property to rent or sell'],
    [guide.businessContent, 'Business'],
    [guide.illiquidAssetsContent, 'Other things you plan to sell'],
    [guide.debtOwedContent, 'Money owed to you'],
    [guide.liabilitiesContent, 'What you owe'],
  ])('the link of a calculator page opens its own subject: $title', ({ deepLink }, label) => {
    show();
    expect(document.getElementById(deepLink!.split('#')[1])?.querySelector('dt')?.textContent).toContain(label);
  });
});
