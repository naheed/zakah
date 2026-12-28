/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/select', () => ({
    Select: ({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: React.ReactNode }) =>
        <select value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>,
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => <option value={value}>{children}</option>,
}));

import type { CalendarType } from '@/types/donations';
import { HawlDatePicker } from './HawlDatePicker';

let chosen: string;
function Picker({ start, calendar = 'gregorian' }: { start: string; calendar?: CalendarType }) {
    const [value, setValue] = useState(start);
    chosen = value;
    return <HawlDatePicker value={value} calendarType={calendar} onChange={setValue} />;
}

describe.each(['America/Los_Angeles', 'UTC', 'Pacific/Auckland'])('the hawl date in %s', (zone) => {
    beforeEach(() => {
        vi.stubEnv('TZ', zone);
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 2, 15, 21, 0));
    });
    afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

    it('is due on the same day a year later', () => {
        render(<Picker start="2026-03-01" />);
        screen.getByText('Zakat for this year is due on March 1, 2027.');
    });

    it('starts from today when nothing was chosen, also in the evening', () => {
        render(<HawlDatePicker onChange={() => undefined} />);
        screen.getByText(/due on March 15, 2027/);
    });

    it('is due a Hijri year later with the Hijri calendar, which is shorter', () => {
        render(<Picker start="2026-03-01" calendar="hijri" />);
        screen.getByText(/due on February 19, 2027 \(Ramadan \d+, 1448 AH\)/);
    });

    it('keeps each Hijri choice while the others are made', () => {
        render(<Picker start="2026-03-01" calendar="hijri" />);
        const picked = () => screen.getAllByRole('combobox').map(box => (box as HTMLSelectElement).value);
        const pick = (index: number, value: string) => fireEvent.change(screen.getAllByRole('combobox')[index], { target: { value } });
        pick(0, '5');
        expect(picked()).toEqual(['5', '8', '1447']);
        pick(1, '0');
        expect(picked()).toEqual(['5', '0', '1447']);
        pick(2, '1448');
        expect(picked()).toEqual(['5', '0', '1448']);
        expect(chosen).toBe('2026-06-20');
    });
});
