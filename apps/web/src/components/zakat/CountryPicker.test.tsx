/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { defaultFormData, type ZakatFormData } from '@zakatflow/core';
import { CountryPicker } from './CountryPicker';

vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: React.ReactNode }) =>
    <select aria-label="Country" value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>,
  SelectTrigger: () => null, SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => <option value={value}>{children}</option>,
}));

let latest: ZakatFormData;
function Harness({ initial = {} }: { initial?: Partial<ZakatFormData> }) {
  const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, ...initial });
  latest = data;
  return <CountryPicker data={data} updateData={(u) => setData((prev) => ({ ...prev, ...u }))} />;
}
const choose = (code: string) => fireEvent.change(screen.getByRole('combobox'), { target: { value: code } });

describe('CountryPicker', () => {
  it('starts in the US with nothing extra on screen', () => {
    render(<Harness />);
    expect(screen.getByRole('combobox')).toHaveValue('US');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('changes the currency but not the method, which it only offers', () => {
    render(<Harness />);
    choose('GB');
    expect(latest).toMatchObject({ currency: 'GBP', madhab: defaultFormData.madhab });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use the UK method' }));
    expect(latest.madhab).toBe('uk_nzf');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says that amounts already entered are not converted', () => {
    render(<Harness initial={{ cashOnHand: 500 }} />);
    choose('GB');
    expect(latest.cashOnHand).toBe(500);
    expect(screen.getByRole('status')).toHaveTextContent('not converted');
  });
});
