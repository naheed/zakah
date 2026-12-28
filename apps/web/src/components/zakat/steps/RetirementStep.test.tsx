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
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

let latest: ZakatFormData;

function Harness({ initial }: { initial: Partial<ZakatFormData> }) {
  const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, ...initial });
  latest = data;
  return <RetirementStep data={data} uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} updateData={updates => setData(prev => ({ ...prev, ...updates }))} />;
}

const ageSwitch = () => screen.getByRole('switch', { name: /over 59/i });

describe('RetirementStep for a method that counts the share of the fund', () => {
  it('asks nothing about age or access, and shows the share', () => {
    render(<Harness initial={{ madhab: 'uk_nzf', fourOhOneKVestedBalance: 100000 }} />);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText(/\$27,000.*27% of the balance/)).toBeInTheDocument();
    expect(calculateZakat(latest).zakatDue).toBeCloseTo(675);
  });
});

describe('RetirementStep in the UK', () => {
  const pension = () => screen.getByTestId('pension-equity');

  it('counts a pension by fund type and hides US accounts', () => {
    render(<Harness initial={{ currency: 'GBP', madhab: 'uk_nzf' }} />);
    fireEvent.change(pension(), { target: { value: '100000' } });
    expect(screen.getByText(/£27,000.*27% of the value/)).toBeInTheDocument();
    expect(screen.queryByText('Roth IRA')).not.toBeInTheDocument();
    expect(calculateZakat(latest).netZakatableWealth).toBeCloseTo(27000);
  });

  it('warns when the method leaves pensions out', () => {
    render(<Harness initial={{ currency: 'GBP', madhab: 'hanafi' }} />);
    fireEvent.change(pension(), { target: { value: '100000' } });
    expect(screen.getByText(/will be left out/)).toBeInTheDocument();
    expect(calculateZakat(latest).unassessedAssets).toHaveLength(1);
  });

  it('keeps amounts from the other country in sight, because they still count', () => {
    const { unmount } = render(<Harness initial={{ currency: 'GBP', madhab: 'uk_nzf', fourOhOneKVestedBalance: 500 }} />);
    expect(screen.getByText('US retirement accounts')).toBeInTheDocument();
    unmount();
    render(<Harness initial={{ currency: 'USD', pensionFunds: { equity: 500 } }} />);
    expect(pension()).toBeInTheDocument();
  });

  it('shows no UK questions for the US', () => {
    render(<Harness initial={{ madhab: 'bradford' }} />);
    expect(screen.queryByTestId('pension-equity')).not.toBeInTheDocument();
  });
});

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
    ['bradford', /30% of what you put in counts/],
    ['hanafi', /at any time, so it counts in full/],
  ] as const)('describes Roth contributions at the rate %s uses', (madhab, text) => {
    render(<Harness initial={{ madhab }} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('says that Roth earnings are counted without tax from 59½, and for whom', () => {
    render(<Harness initial={{ madhab: 'amja', rothIRAEarnings: 10000 }} />);
    expect(screen.queryByText(/No tax or penalty is deducted/)).not.toBeInTheDocument();
    fireEvent.click(ageSwitch());
    expect(screen.getByText(/No tax or penalty is deducted, if your first Roth IRA is at least 5 years old/)).toBeInTheDocument();
    expect(calculateZakat(latest).totalAssets).toBe(10000);
  });

  it('asks about the first year of access only for Bradford over 59½, and applies it', () => {
    render(<Harness initial={{ madhab: 'bradford', fourOhOneKVestedBalance: 100000 }} />);
    const firstYear = () => screen.queryByRole('switch', { name: /first zakat/i });
    expect(firstYear()).not.toBeInTheDocument();
    fireEvent.click(ageSwitch());
    fireEvent.click(firstYear()!);
    expect(calculateZakat(latest).zakatDue).toBeCloseTo(1875);
    expect(screen.getByText(/\$75,000.*One time, after tax/)).toBeInTheDocument();
    // Turning the age switch off must not leave the answer behind
    fireEvent.click(ageSwitch());
    expect(latest.isFirstRetirementAccessYear).toBe(false);
  });

  it('does not ask about the first year of access under AMJA', () => {
    render(<Harness initial={{ madhab: 'amja', isOver59Half: true }} />);
    expect(screen.queryByRole('switch', { name: /first zakat/i })).not.toBeInTheDocument();
  });
});

describe('RetirementStep for someone who left their job at 55 or later', () => {
  const separation = () => screen.getByRole('switch', { name: /leave an employer at 55/i });

  it('counts the 401(k) and leaves the IRA exempt for Bradford', () => {
    render(<Harness initial={{ madhab: 'bradford', fourOhOneKVestedBalance: 100000, traditionalIRABalance: 50000 }} />);
    expect(calculateZakat(latest).totalAssets).toBe(0);
    fireEvent.click(separation());
    expect(screen.getByText(/\$30,000.*30% of market value/)).toBeInTheDocument();
    expect(screen.getByText(/Your method doesn't count: Traditional IRA/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/from that employer/i), { target: { value: '40000' } });
    expect(calculateZakat(latest).totalAssets).toBeCloseTo(12000);
    expect(screen.getByText(/\$12,000.*Only the plan of the employer you left counts/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/from that employer/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('switch', { name: /first Zakat/i }));
    expect(calculateZakat(latest).totalAssets).toBeCloseTo(75000);
    fireEvent.click(separation());
    expect(latest.isFirstRetirementAccessYear).toBe(false);
    expect(calculateZakat(latest).totalAssets).toBe(0);
  });

  it.each([['uk_nzf', false], ['tahir_anwar', false], ['hanafi', false], ['maliki', true]] as const)('is asked in %s only if the config has the rule', (madhab, asked) => {
    render(<Harness initial={{ madhab }} />);
    expect(!!screen.queryByRole('switch', { name: /leave an employer/i })).toBe(asked);
  });
});

describe('a 529 plan', () => {
  const balance = () => screen.getByTestId('education-savings-input');
  const growth = () => screen.queryByTestId('education-savings-growth-input');

  it('counts in full with a method that says so, without asking about growth', () => {
    render(<Harness initial={{ madhab: 'hanafi' }} />);
    fireEvent.change(balance(), { target: { value: '40000' } });
    expect(growth()).not.toBeInTheDocument();
    expect(calculateZakat(latest).zakatDue).toBeCloseTo(1000);
  });

  it('asks for the growth where it matters, and only once there is a balance', () => {
    render(<Harness initial={{ madhab: 'amja' }} />);
    expect(growth()).not.toBeInTheDocument();
    fireEvent.change(balance(), { target: { value: '40000' } });
    expect(calculateZakat(latest).totalAssets).toBe(40000);
    fireEvent.change(growth()!, { target: { value: '10000' } });
    expect(calculateZakat(latest).totalAssets).toBeCloseTo(36500);
    expect(screen.getByText('$36,500 of $40,000 counts, after tax and the penalty on the growth')).toBeInTheDocument();
    fireEvent.change(growth()!, { target: { value: '50000' } });
    expect(screen.getByText('This is more than the balance of the plan.')).toBeInTheDocument();
  });

  it('is not asked for by a method that waits for the withdrawal', () => {
    render(<Harness initial={{ madhab: 'bradford' }} />);
    expect(screen.queryByTestId('education-savings-input')).not.toBeInTheDocument();
    expect(screen.getByText(/Your method doesn't count:.*529 college savings plan/)).toBeInTheDocument();
  });

  it('is left out by a method with no rule for it, which the page says', () => {
    render(<Harness initial={{ madhab: 'uk_nzf' }} />);
    expect(screen.queryByText(/We found no ruling/)).not.toBeInTheDocument();
    fireEvent.change(balance(), { target: { value: '40000' } });
    expect(screen.getByText(/We found no ruling on this for your method/)).toBeInTheDocument();
    expect(calculateZakat(latest)).toMatchObject({ totalAssets: 0, unassessedAssets: [{ value: 40000 }] });
  });

  it('stays in sight after a move, and is not asked for in a country without it', () => {
    const { unmount } = render(<Harness initial={{ currency: 'GBP', madhab: 'hanafi', educationSavings: 500 }} />);
    expect(balance()).toHaveValue('500');
    unmount();
    render(<Harness initial={{ currency: 'GBP', madhab: 'hanafi' }} />);
    expect(screen.queryByTestId('education-savings-input')).not.toBeInTheDocument();
  });
});
